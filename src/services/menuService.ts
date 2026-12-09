import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_MENU_ITEMS,
  DEFAULT_SETTINGS,
} from '../data/defaultMenu';
import { db, handleFirestoreError, OperationType, storage } from '../firebase';
import {
  AdminUserRecord,
  CafeSettings,
  Category,
  CustomerProfile,
  FIELD_LIMITS,
  MenuItem,
  OrderRecord,
  OrderStatus,
  OrderType,
} from '../types';

function clampString(val: string | undefined, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

function clampNumber(val: number, min: number, max: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return min;
  return Math.min(max, Math.max(min, Math.round(num)));
}

export function sanitizeId(raw: string, fallbackPrefix = 'item'): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 80);
  if (cleaned.length >= 2 && FIELD_LIMITS.idPattern.test(cleaned)) {
    return cleaned;
  }
  return `${fallbackPrefix}_${Date.now().toString(36)}`;
}

const DEFAULT_CATEGORY_IMAGE_MAP = new Map(
  DEFAULT_CATEGORIES.map((c) => [c.id, c.imageUrl ?? ''])
);
const DEFAULT_ITEM_IMAGE_MAP = new Map(
  DEFAULT_MENU_ITEMS.map((i) => [i.id, i.imageUrl])
);
const LEGACY_MISMATCHED_CATEGORY_IMAGES: Record<string, string> = {
  iced_tea: '/src/assets/images/cat_mojito_1796653371453.jpg',
  fresh_juice: '/src/assets/images/cat_smoothie_juice_1796653378560.jpg',
  water: '/src/assets/images/cat_iced_coffee_1796652402992.jpg',
};
const LEGACY_MISMATCHED_ITEM_IMAGES: Record<string, string> = {
  tea_1: '/src/assets/images/cat_mojito_1796653371453.jpg',
  tea_2: '/src/assets/images/cat_mojito_1796653371453.jpg',
  hot_1: '/src/assets/images/cat_hot_coffee_1796652404384.jpg',
  hot_2: '/src/assets/images/cat_hot_coffee_1796652404384.jpg',
  hot_6: '/src/assets/images/cat_hot_coffee_1796652404384.jpg',
  hot_7: '/src/assets/images/cat_hot_coffee_1796652404384.jpg',
  hot_8: '/src/assets/images/cat_hot_coffee_1796652404384.jpg',
  hot_9: '/src/assets/images/cat_hot_coffee_1796652404384.jpg',
  hot_10: '/src/assets/images/cat_hot_coffee_1796652404384.jpg',
  hot_11: '/src/assets/images/cat_hot_coffee_1796652404384.jpg',
  hot_12: '/src/assets/images/cat_hot_coffee_1796652404384.jpg',
  hot_13: '/src/assets/images/cat_hot_coffee_1796652404384.jpg',
  juice_1: '/src/assets/images/cat_smoothie_juice_1796653378560.jpg',
  juice_2: '/src/assets/images/cat_smoothie_juice_1796653378560.jpg',
  juice_3: '/src/assets/images/cat_smoothie_juice_1796653378560.jpg',
  juice_4: '/src/assets/images/cat_smoothie_juice_1796653378560.jpg',
  juice_5: '/src/assets/images/cat_smoothie_juice_1796653378560.jpg',
  juice_6: '/src/assets/images/cat_smoothie_juice_1796653378560.jpg',
  juice_7: '/src/assets/images/cat_smoothie_juice_1796653378560.jpg',
  juice_8: '/src/assets/images/cat_smoothie_juice_1796653378560.jpg',
  cake_1: '/src/assets/images/cat_sweets_cake_1796652404710.jpg',
  cake_2: '/src/assets/images/cat_sweets_cake_1796652404710.jpg',
  cake_3: '/src/assets/images/cat_sweets_cake_1796652404710.jpg',
  cake_4: '/src/assets/images/cat_sweets_cake_1796652404710.jpg',
  water_1: '/src/assets/images/cat_iced_coffee_1796652402992.jpg',
};

function resolveMatchedCategoryImage(id: string, currentUrl?: string): string {
  const url = (currentUrl ?? '').trim();
  if (!url || LEGACY_MISMATCHED_CATEGORY_IMAGES[id] === url) {
    return DEFAULT_CATEGORY_IMAGE_MAP.get(id) ?? url;
  }
  return url;
}

function resolveMatchedItemImage(id: string, currentUrl?: string): string {
  const url = (currentUrl ?? '').trim();
  if (!url || LEGACY_MISMATCHED_ITEM_IMAGES[id] === url) {
    return DEFAULT_ITEM_IMAGE_MAP.get(id) ?? url;
  }
  return url;
}

export async function fetchPublicStorefront(): Promise<{
  settings: CafeSettings;
  categories: Category[];
  items: MenuItem[];
  fromDatabase: boolean;
}> {
  let settings: CafeSettings = DEFAULT_SETTINGS;
  let categories: Category[] = [];
  let items: MenuItem[] = [];
  let hasDbData = false;

  try {
    const settingsSnap = await getDoc(doc(db, 'settings', 'cafe'));
    if (settingsSnap.exists()) {
      settings = { ...DEFAULT_SETTINGS, ...(settingsSnap.data() as CafeSettings) };
      hasDbData = true;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'settings/cafe');
  }

  try {
    const catQuery = query(
      collection(db, 'categories'),
      where('isActive', '==', true),
      limit(50)
    );
    const catSnap = await getDocs(catQuery);
    categories = catSnap.docs
      .map((d) => {
        const data = d.data() as Omit<Category, 'id'>;
        return {
          ...data,
          id: d.id,
          imageUrl: resolveMatchedCategoryImage(d.id, data.imageUrl),
        };
      })
      .sort((a, b) => a.sortOrder - b.sortOrder);
    if (categories.length > 0) hasDbData = true;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'categories');
  }

  try {
    const itemsQuery = query(
      collection(db, 'menuItems'),
      where('isVisible', '==', true),
      limit(250)
    );
    const itemsSnap = await getDocs(itemsQuery);
    items = itemsSnap.docs
      .map((d) => {
        const data = d.data() as Omit<MenuItem, 'id'>;
        return {
          ...data,
          id: d.id,
          imageUrl: resolveMatchedItemImage(d.id, data.imageUrl),
        };
      })
      .sort((a, b) => a.sortOrder - b.sortOrder);
    if (items.length > 0) hasDbData = true;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'menuItems');
  }

  if (categories.length === 0 && items.length === 0) {
    return {
      settings,
      categories: DEFAULT_CATEGORIES,
      items: DEFAULT_MENU_ITEMS,
      fromDatabase: hasDbData,
    };
  }

  return {
    settings,
    categories,
    items,
    fromDatabase: true,
  };
}

export async function checkIsAdminUser(uid: string, email: string | null): Promise<boolean> {
  if (email === 'zzam8160@gmail.com') return true;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function fetchAdminData(): Promise<{
  settings: CafeSettings;
  categories: Category[];
  items: MenuItem[];
  orders: OrderRecord[];
  admins: AdminUserRecord[];
}> {
  let settings: CafeSettings = DEFAULT_SETTINGS;
  let categories: Category[] = [];
  let items: MenuItem[] = [];
  let orders: OrderRecord[] = [];
  let admins: AdminUserRecord[] = [];

  try {
    const snap = await getDoc(doc(db, 'settings', 'cafe'));
    if (snap.exists()) {
      settings = { ...DEFAULT_SETTINGS, ...(snap.data() as CafeSettings) };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'settings/cafe');
  }

  try {
    const snap = await getDocs(query(collection(db, 'categories'), limit(50)));
    categories = snap.docs
      .map((d) => {
        const data = d.data() as Omit<Category, 'id'>;
        return {
          ...data,
          id: d.id,
          imageUrl: resolveMatchedCategoryImage(d.id, data.imageUrl),
        };
      })
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'categories');
  }

  try {
    const snap = await getDocs(query(collection(db, 'menuItems'), limit(250)));
    items = snap.docs
      .map((d) => {
        const data = d.data() as Omit<MenuItem, 'id'>;
        return {
          ...data,
          id: d.id,
          imageUrl: resolveMatchedItemImage(d.id, data.imageUrl),
        };
      })
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'menuItems');
  }

  try {
    const snap = await getDocs(
      query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(50))
    );
    orders = snap.docs.map((d) => ({
      ...(d.data() as Omit<OrderRecord, 'id'>),
      id: d.id,
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }

  try {
    const snap = await getDocs(query(collection(db, 'admins'), limit(25)));
    admins = snap.docs.map((d) => ({
      ...(d.data() as Omit<AdminUserRecord, 'id'>),
      id: d.id,
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admins');
  }

  return { settings, categories, items, orders, admins };
}

const TIME_24H_REGEX = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

function normalizeTime24(val: string | undefined, fallback: string): string {
  const cleaned = (val ?? '').trim();
  return TIME_24H_REGEX.test(cleaned) ? cleaned : fallback;
}

export async function saveCafeSettings(
  settings: CafeSettings
): Promise<{ loyaltyRequiresRulesUpdate?: boolean }> {
  const digitsOnly = settings.whatsappNumber.replace(/\D/g, '');
  if (!FIELD_LIMITS.whatsappPattern.test(digitsOnly)) {
    throw new Error('رقم الواتساب يجب أن يحتوي على 8 إلى 16 رقماً دولياً بدون علامة +');
  }

  const legacyPayload = {
    cafeName: clampString(settings.cafeName, FIELD_LIMITS.cafeNameMax) || 'BIN SALEEM coffee corner',
    cafeSubtitle: clampString(settings.cafeSubtitle, FIELD_LIMITS.cafeSubtitleMax) || 'بن سليم — ركن القهوة',
    whatsappNumber: digitsOnly,
    currencyLabel: clampString(settings.currencyLabel, FIELD_LIMITS.currencyLabelMax) || 'د.ع',
    deliveryFee: clampNumber(settings.deliveryFee, 0, 1000000),
    minOrderAmount: clampNumber(settings.minOrderAmount, 0, 1000000),
    isOpen: Boolean(settings.isOpen),
    workingHours: clampString(settings.workingHours, FIELD_LIMITS.workingHoursMax),
    address: clampString(settings.address, FIELD_LIMITS.addressMax),
    announcement: clampString(settings.announcement, FIELD_LIMITS.announcementMax),
    updatedAt: serverTimestamp(),
  };

  const fullPayload = {
    ...legacyPayload,
    deliveryEnabled: settings.deliveryEnabled !== false,
    autoWorkingHours: Boolean(settings.autoWorkingHours),
    openTime: normalizeTime24(settings.openTime, '08:00'),
    closeTime: normalizeTime24(settings.closeTime, '00:00'),
    loyaltyEnabled: Boolean(settings.loyaltyEnabled),
    loyaltyOrdersRequired: clampNumber(settings.loyaltyOrdersRequired ?? 5, 1, 50),
    loyaltyDiscountIqd: clampNumber(settings.loyaltyDiscountIqd ?? 0, 0, 1000000),
  };

  try {
    await setDoc(doc(db, 'settings', 'cafe'), fullPayload, { merge: false });
    return { loyaltyRequiresRulesUpdate: false };
  } catch (error) {
    try {
      await setDoc(doc(db, 'settings', 'cafe'), legacyPayload, { merge: false });
      return { loyaltyRequiresRulesUpdate: true };
    } catch {
      handleFirestoreError(error, OperationType.WRITE, 'settings/cafe');
    }
  }
}

export async function upsertCategory(
  category: Omit<Category, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<string> {
  const id = sanitizeId(category.id || category.nameEn || 'cat', 'cat');
  const nameAr = clampString(category.nameAr, FIELD_LIMITS.categoryNameArMax);
  if (!nameAr) {
    throw new Error('يرجى إدخال اسم القسم بالعربية');
  }
  const ref = doc(db, 'categories', id);

  try {
    if (isNew) {
      await setDoc(ref, {
        nameAr,
        nameEn: clampString(category.nameEn, FIELD_LIMITS.categoryNameEnMax),
        imageUrl: clampString(category.imageUrl, FIELD_LIMITS.imageUrlMax),
        sortOrder: clampNumber(category.sortOrder, 0, 1000),
        isActive: Boolean(category.isActive),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        nameAr,
        nameEn: clampString(category.nameEn, FIELD_LIMITS.categoryNameEnMax),
        imageUrl: clampString(category.imageUrl, FIELD_LIMITS.imageUrlMax),
        sortOrder: clampNumber(category.sortOrder, 0, 1000),
        isActive: Boolean(category.isActive),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(
      error,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      `categories/${id}`
    );
  }
}

export async function deleteCategory(categoryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `categories/${categoryId}`);
  }
}

export async function upsertMenuItem(
  item: Omit<MenuItem, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<string> {
  const id = sanitizeId(item.id || item.nameEn || 'item', 'item');
  const nameAr = clampString(item.nameAr, FIELD_LIMITS.itemNameArMax);
  if (!nameAr) {
    throw new Error('يرجى إدخال اسم الصنف بالعربية');
  }

  const ref = doc(db, 'menuItems', id);
  const commonFields = {
    categoryId: sanitizeId(item.categoryId, 'cat'),
    nameAr,
    nameEn: clampString(item.nameEn, FIELD_LIMITS.itemNameEnMax),
    descriptionAr: clampString(item.descriptionAr, FIELD_LIMITS.itemDescArMax),
    priceIqd: clampNumber(item.priceIqd, 0, 10000000),
    largePriceIqd: clampNumber(item.largePriceIqd, 0, 10000000),
    imageUrl: clampString(item.imageUrl, FIELD_LIMITS.imageUrlMax),
    isAvailable: Boolean(item.isAvailable),
    isVisible: Boolean(item.isVisible),
    isFeatured: Boolean(item.isFeatured),
    sortOrder: clampNumber(item.sortOrder, 0, 10000),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNew) {
      await setDoc(ref, {
        ...commonFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, commonFields);
    }
    return id;
  } catch (error) {
    handleFirestoreError(
      error,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      `menuItems/${id}`
    );
  }
}

export async function deleteMenuItem(itemId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'menuItems', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `menuItems/${itemId}`);
  }
}

export async function importDefaultMenuBatch(): Promise<void> {
  try {
    const existingCats = await getDocs(query(collection(db, 'categories'), limit(100)));
    const existingCatIds = new Set(existingCats.docs.map((d) => d.id));
    const newCatIds = new Set(DEFAULT_CATEGORIES.map((c) => c.id));

    const buildCategoriesAndSettingsBatch = (includeLoyaltyFields: boolean) => {
      const batch = writeBatch(db);

      for (const d of existingCats.docs) {
        if (!newCatIds.has(d.id)) {
          batch.delete(d.ref);
        }
      }

      const baseSettings = {
        cafeName: DEFAULT_SETTINGS.cafeName,
        cafeSubtitle: DEFAULT_SETTINGS.cafeSubtitle,
        whatsappNumber: DEFAULT_SETTINGS.whatsappNumber,
        currencyLabel: DEFAULT_SETTINGS.currencyLabel,
        deliveryFee: DEFAULT_SETTINGS.deliveryFee,
        minOrderAmount: DEFAULT_SETTINGS.minOrderAmount,
        isOpen: DEFAULT_SETTINGS.isOpen,
        workingHours: DEFAULT_SETTINGS.workingHours,
        address: DEFAULT_SETTINGS.address,
        announcement: DEFAULT_SETTINGS.announcement ?? '',
        updatedAt: serverTimestamp(),
      };

      batch.set(
        doc(db, 'settings', 'cafe'),
        includeLoyaltyFields
          ? {
              ...baseSettings,
              deliveryEnabled: DEFAULT_SETTINGS.deliveryEnabled !== false,
              autoWorkingHours: Boolean(DEFAULT_SETTINGS.autoWorkingHours),
              openTime: DEFAULT_SETTINGS.openTime ?? '08:00',
              closeTime: DEFAULT_SETTINGS.closeTime ?? '00:00',
              loyaltyEnabled: DEFAULT_SETTINGS.loyaltyEnabled,
              loyaltyOrdersRequired: DEFAULT_SETTINGS.loyaltyOrdersRequired,
              loyaltyDiscountIqd: DEFAULT_SETTINGS.loyaltyDiscountIqd,
            }
          : baseSettings
      );

      for (const cat of DEFAULT_CATEGORIES) {
        const ref = doc(db, 'categories', cat.id);
        const commonCat = {
          nameAr: cat.nameAr,
          nameEn: cat.nameEn ?? '',
          imageUrl: cat.imageUrl ?? '',
          sortOrder: cat.sortOrder,
          isActive: cat.isActive,
          updatedAt: serverTimestamp(),
        };
        if (existingCatIds.has(cat.id)) {
          batch.update(ref, commonCat);
        } else {
          batch.set(ref, {
            ...commonCat,
            createdAt: serverTimestamp(),
          });
        }
      }

      return batch;
    };

    // Commit categories + settings first so Firestore rules `exists(/categories/...)` passes for menuItems.
    // Fallback without loyalty fields if live Firestore rules haven't added them yet.
    try {
      await buildCategoriesAndSettingsBatch(true).commit();
    } catch {
      await buildCategoriesAndSettingsBatch(false).commit();
    }

    const existingItems = await getDocs(query(collection(db, 'menuItems'), limit(250)));
    const existingItemIds = new Set(existingItems.docs.map((d) => d.id));
    const newItemIds = new Set(DEFAULT_MENU_ITEMS.map((i) => i.id));

    const batch2 = writeBatch(db);

    for (const d of existingItems.docs) {
      if (!newItemIds.has(d.id)) {
        batch2.delete(d.ref);
      }
    }

    for (const item of DEFAULT_MENU_ITEMS) {
      const ref = doc(db, 'menuItems', item.id);
      const commonItem = {
        categoryId: item.categoryId,
        nameAr: item.nameAr,
        nameEn: item.nameEn ?? '',
        descriptionAr: item.descriptionAr,
        priceIqd: item.priceIqd,
        largePriceIqd: item.largePriceIqd,
        imageUrl: item.imageUrl,
        isAvailable: item.isAvailable,
        isVisible: item.isVisible,
        isFeatured: item.isFeatured,
        sortOrder: item.sortOrder,
        updatedAt: serverTimestamp(),
      };
      if (existingItemIds.has(item.id)) {
        batch2.update(ref, commonItem);
      } else {
        batch2.set(ref, {
          ...commonItem,
          createdAt: serverTimestamp(),
        });
      }
    }

    await batch2.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_seed_menu');
  }
}

export async function submitOrderRecord(input: {
  orderNumber: string;
  customerUid?: string;
  customerName: string;
  customerPhone: string;
  orderType: OrderType;
  addressOrTable: string;
  notes?: string;
  itemsSummary: string;
  itemsCount: number;
  subtotalIqd: number;
  deliveryFeeIqd: number;
  discountIqd?: number;
  totalIqd: number;
}): Promise<string> {
  const orderId = sanitizeId(`ord_${input.orderNumber}_${Date.now().toString(36)}`, 'ord');
  const cleanUid = clampString(input.customerUid, 128);
  const cleanDiscount = clampNumber(input.discountIqd ?? 0, 0, 1000000);

  const basePayload = {
    orderNumber: sanitizeId(input.orderNumber, 'BS'),
    customerName: clampString(input.customerName, FIELD_LIMITS.customerNameMax),
    customerPhone: clampString(input.customerPhone, FIELD_LIMITS.customerPhoneMax),
    orderType: input.orderType,
    addressOrTable: clampString(input.addressOrTable, FIELD_LIMITS.addressOrTableMax),
    notes: clampString(input.notes, FIELD_LIMITS.orderNotesMax),
    itemsSummary: clampString(input.itemsSummary, FIELD_LIMITS.itemsSummaryMax),
    itemsCount: clampNumber(input.itemsCount, 1, 200),
    subtotalIqd: clampNumber(input.subtotalIqd, 0, 50000000),
    deliveryFeeIqd: clampNumber(input.deliveryFeeIqd, 0, 1000000),
    totalIqd: clampNumber(input.totalIqd, 0, 51000000),
    status: 'new' as OrderStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const payload = {
    ...basePayload,
    ...(cleanUid ? { customerUid: cleanUid } : {}),
    ...(cleanDiscount > 0 ? { discountIqd: cleanDiscount } : {}),
  };

  try {
    await setDoc(doc(db, 'orders', orderId), payload);
    return orderId;
  } catch (error) {
    // Fallback if live Firestore rules haven't added optional customerUid/discountIqd yet
    if (cleanUid || cleanDiscount > 0) {
      try {
        await setDoc(doc(db, 'orders', orderId), basePayload);
        return orderId;
      } catch (fallbackErr) {
        handleFirestoreError(fallbackErr, OperationType.CREATE, `orders/${orderId}`);
      }
    }
    handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
  }
}

export async function fetchCustomerOrders(uid: string): Promise<OrderRecord[]> {
  if (!uid) return [];
  try {
    const snap = await getDocs(
      query(collection(db, 'orders'), where('customerUid', '==', uid), limit(50))
    );
    const list = snap.docs.map((d) => ({
      ...(d.data() as Omit<OrderRecord, 'id'>),
      id: d.id,
    }));
    return list.sort((a, b) => {
      const aSec =
        typeof (a.createdAt as { seconds?: number } | undefined)?.seconds === 'number'
          ? (a.createdAt as { seconds: number }).seconds
          : 0;
      const bSec =
        typeof (b.createdAt as { seconds?: number } | undefined)?.seconds === 'number'
          ? (b.createdAt as { seconds: number }).seconds
          : 0;
      return bSec - aSec;
    });
  } catch {
    return [];
  }
}

const CUSTOMER_PROFILE_STORAGE_PREFIX = 'bin_saleem_customer_profile_';

function readLocalCustomerProfile(uid: string): CustomerProfile | null {
  if (typeof window === 'undefined' || !uid) return null;
  try {
    const raw = window.localStorage.getItem(`${CUSTOMER_PROFILE_STORAGE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CustomerProfile>;
    return {
      uid,
      fullName: clampString(parsed.fullName, FIELD_LIMITS.customerNameMax),
      phone: clampString(parsed.phone, FIELD_LIMITS.customerPhoneMax),
      deliveryAddress: clampString(parsed.deliveryAddress, FIELD_LIMITS.addressOrTableMax),
    };
  } catch {
    return null;
  }
}

function writeLocalCustomerProfile(profile: CustomerProfile): void {
  if (typeof window === 'undefined' || !profile.uid) return;
  try {
    window.localStorage.setItem(
      `${CUSTOMER_PROFILE_STORAGE_PREFIX}${profile.uid}`,
      JSON.stringify({
        uid: profile.uid,
        fullName: profile.fullName,
        phone: profile.phone,
        deliveryAddress: profile.deliveryAddress,
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchCustomerProfile(uid: string): Promise<CustomerProfile | null> {
  if (!uid) return null;
  const localFallback = readLocalCustomerProfile(uid);
  try {
    const snap = await getDoc(doc(db, 'customerProfiles', uid));
    if (snap.exists()) {
      const data = snap.data() as Partial<CustomerProfile>;
      const remote: CustomerProfile = {
        uid,
        fullName: clampString(data.fullName, FIELD_LIMITS.customerNameMax),
        phone: clampString(data.phone, FIELD_LIMITS.customerPhoneMax),
        deliveryAddress: clampString(data.deliveryAddress, FIELD_LIMITS.addressOrTableMax),
      };
      writeLocalCustomerProfile(remote);
      return remote;
    }
  } catch {
    // Fallback cleanly to local profile if live rules haven't added customerProfiles yet
  }
  return localFallback;
}

export async function saveCustomerProfile(input: {
  uid: string;
  fullName: string;
  phone: string;
  deliveryAddress: string;
}): Promise<CustomerProfile> {
  const safeUid = sanitizeId(input.uid, 'uid');
  const cleaned: CustomerProfile = {
    uid: safeUid,
    fullName: clampString(input.fullName, FIELD_LIMITS.customerNameMax),
    phone: clampString(input.phone, FIELD_LIMITS.customerPhoneMax),
    deliveryAddress: clampString(input.deliveryAddress, FIELD_LIMITS.addressOrTableMax),
  };

  writeLocalCustomerProfile(cleaned);

  try {
    const profileRef = doc(db, 'customerProfiles', safeUid);
    const snap = await getDoc(profileRef);
    if (snap.exists()) {
      await updateDoc(profileRef, {
        fullName: cleaned.fullName,
        phone: cleaned.phone,
        deliveryAddress: cleaned.deliveryAddress,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(profileRef, {
        uid: safeUid,
        fullName: cleaned.fullName,
        phone: cleaned.phone,
        deliveryAddress: cleaned.deliveryAddress,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Saved locally even if live Firestore rules haven't been published yet
  }

  return cleaned;
}

export async function updateOrderStatus(orderId: string, status: OrderStatus): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function addAdminUser(uid: string, email: string, displayName?: string): Promise<void> {
  const safeUid = sanitizeId(uid, 'uid');
  try {
    await setDoc(doc(db, 'admins', safeUid), {
      email: clampString(email, 120),
      displayName: clampString(displayName, 80),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `admins/${safeUid}`);
  }
}

export async function removeAdminUser(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admins/${uid}`);
  }
}

async function loadImageElement(file: File): Promise<HTMLImageElement> {
  const objectUrl = URL.createObjectURL(file);
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('تعذر قراءة ملف الصورة المحدد.'));
      img.src = objectUrl;
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function drawResizedCanvas(img: HTMLImageElement, maxSide: number): HTMLCanvasElement {
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const width = Math.max(1, Math.round((img.naturalWidth || maxSide) * scale));
  const height = Math.max(1, Math.round((img.naturalHeight || maxSide) * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('تعذر معالجة الصورة في المتصفح.');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  return canvas;
}

export async function prepareAndUploadImage(
  file: File,
  folder: 'items' | 'categories'
): Promise<{ url: string; mode: 'storage' | 'inline' }> {
  if (!file.type.startsWith('image/')) {
    throw new Error('يرجى اختيار ملف صورة صالح (JPG أو PNG أو WebP).');
  }

  const img = await loadImageElement(file);
  const storageCanvas = drawResizedCanvas(img, folder === 'categories' ? 512 : 800);
  const storageBlob = await new Promise<Blob | null>((resolve) =>
    storageCanvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.84)
  );

  if (storageBlob) {
    try {
      const path = `menu/${folder}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.jpg`;
      const storageRef = ref(storage, path);
      const uploadTask = uploadBytes(storageRef, storageBlob, {
        contentType: 'image/jpeg',
      }).then(() => getDownloadURL(storageRef));

      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('storage_timeout')), 5000)
      );

      const downloadUrl = await Promise.race([uploadTask, timeoutPromise]);
      return { url: downloadUrl, mode: 'storage' };
    } catch {
      // Fallback to compact inline thumbnail when Storage is not enabled or unreachable
    }
  }

  const maxSides = folder === 'categories' ? [260, 200] : [420, 340, 280];
  const qualities = [0.74, 0.62, 0.5, 0.4];

  for (const side of maxSides) {
    const canvas = drawResizedCanvas(img, side);
    for (const q of qualities) {
      const dataUrl = canvas.toDataURL('image/jpeg', q);
      if (dataUrl.length <= FIELD_LIMITS.imageUrlMax - 2000) {
        return { url: dataUrl, mode: 'inline' };
      }
    }
  }

  throw new Error('حجم الصورة كبير جداً، يرجى اختيار صورة أصغر.');
}
