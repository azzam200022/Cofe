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
import {
  DEFAULT_CATEGORIES,
  DEFAULT_MENU_ITEMS,
  DEFAULT_SETTINGS,
} from '../data/defaultMenu';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AdminUserRecord,
  CafeSettings,
  Category,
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
      .map((d) => ({ ...(d.data() as Omit<Category, 'id'>), id: d.id }))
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
      .map((d) => ({ ...(d.data() as Omit<MenuItem, 'id'>), id: d.id }))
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
      .map((d) => ({ ...(d.data() as Omit<Category, 'id'>), id: d.id }))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'categories');
  }

  try {
    const snap = await getDocs(query(collection(db, 'menuItems'), limit(250)));
    items = snap.docs
      .map((d) => ({ ...(d.data() as Omit<MenuItem, 'id'>), id: d.id }))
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

export async function saveCafeSettings(settings: CafeSettings): Promise<void> {
  const digitsOnly = settings.whatsappNumber.replace(/\D/g, '');
  if (!FIELD_LIMITS.whatsappPattern.test(digitsOnly)) {
    throw new Error('رقم الواتساب يجب أن يحتوي على 8 إلى 16 رقماً دولياً بدون علامة +');
  }

  const payload = {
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

  try {
    await setDoc(doc(db, 'settings', 'cafe'), payload, { merge: false });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/cafe');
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
    const batch = writeBatch(db);

    const existingCats = await getDocs(query(collection(db, 'categories'), limit(100)));
    const newCatIds = new Set(DEFAULT_CATEGORIES.map((c) => c.id));
    for (const d of existingCats.docs) {
      if (!newCatIds.has(d.id)) {
        batch.delete(d.ref);
      }
    }

    const existingItems = await getDocs(query(collection(db, 'menuItems'), limit(250)));
    const newItemIds = new Set(DEFAULT_MENU_ITEMS.map((i) => i.id));
    for (const d of existingItems.docs) {
      if (!newItemIds.has(d.id)) {
        batch.delete(d.ref);
      }
    }

    batch.set(doc(db, 'settings', 'cafe'), {
      ...DEFAULT_SETTINGS,
      updatedAt: serverTimestamp(),
    });

    for (const cat of DEFAULT_CATEGORIES) {
      batch.set(doc(db, 'categories', cat.id), {
        nameAr: cat.nameAr,
        nameEn: cat.nameEn ?? '',
        imageUrl: cat.imageUrl ?? '',
        sortOrder: cat.sortOrder,
        isActive: cat.isActive,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const item of DEFAULT_MENU_ITEMS) {
      batch.set(doc(db, 'menuItems', item.id), {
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
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_seed_menu');
  }
}

export async function submitOrderRecord(input: {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  orderType: OrderType;
  addressOrTable: string;
  notes?: string;
  itemsSummary: string;
  itemsCount: number;
  subtotalIqd: number;
  deliveryFeeIqd: number;
  totalIqd: number;
}): Promise<string> {
  const orderId = sanitizeId(`ord_${input.orderNumber}_${Date.now().toString(36)}`, 'ord');
  const payload = {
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

  try {
    await setDoc(doc(db, 'orders', orderId), payload);
    return orderId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
  }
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
