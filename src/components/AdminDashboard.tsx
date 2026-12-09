import { ChangeEvent, FormEvent, useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  ArrowRight,
  Clock,
  Coffee,
  Database,
  Edit3,
  Eye,
  EyeOff,
  FolderKanban,
  ImagePlus,
  LogIn,
  LogOut,
  MessageCircle,
  PackageCheck,
  Plus,
  QrCode,
  Search,
  Settings,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { QrSharePanel } from './QrSharePanel';
import {
  BRAND_LOGO_URL,
  CURATED_IMAGES,
  DEFAULT_SETTINGS,
  formatIqd,
  getCategoryImage,
} from '../data/defaultMenu';
import { auth, googleProvider } from '../firebase';
import {
  checkIsAdminUser,
  deleteCategory,
  deleteMenuItem,
  fetchAdminData,
  importDefaultMenuBatch,
  prepareAndUploadImage,
  saveCafeSettings,
  updateOrderStatus,
  upsertCategory,
  upsertMenuItem,
} from '../services/menuService';
import {
  CafeSettings,
  Category,
  MenuItem,
  OrderRecord,
  OrderStatus,
} from '../types';
import {
  evaluateStoreWorkingStatus,
  formatWorkingHoursLabel,
  getBaghdadClockLabel,
} from '../utils/workingHours';

interface AdminDashboardProps {
  onBackToMenu: () => void;
  onDataChanged: () => void;
}

type AdminTab = 'items' | 'categories' | 'orders' | 'qrcode' | 'settings';

const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; colorClass: string }
> = {
  new: { label: 'جديد', colorClass: 'text-[#B45309] bg-amber-50 border-amber-200' },
  preparing: {
    label: 'قيد التحضير',
    colorClass: 'text-sky-800 bg-sky-50 border-sky-200',
  },
  completed: {
    label: 'مكتمل',
    colorClass: 'text-[#15803D] bg-emerald-50 border-emerald-200',
  },
  cancelled: {
    label: 'ملغي',
    colorClass: 'text-red-700 bg-red-50 border-red-200',
  },
};

export function AdminDashboard({
  onBackToMenu,
  onDataChanged,
}: AdminDashboardProps) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [checkingAdmin, setCheckingAdmin] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('items');
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [settings, setSettings] = useState<CafeSettings>(DEFAULT_SETTINGS);
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);

  const [itemSearch, setItemSearch] = useState('');
  const [itemCategoryFilter, setItemCategoryFilter] = useState('all');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');

  // Item Modal state
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [itemForm, setItemForm] = useState({
    id: '',
    categoryId: '',
    nameAr: '',
    nameEn: '',
    descriptionAr: '',
    priceIqd: 4000,
    largePriceIqd: 0,
    imageUrl: CURATED_IMAGES[0].url,
    isAvailable: true,
    isVisible: true,
    isFeatured: false,
    sortOrder: 1,
  });

  // Category Modal state
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [catForm, setCatForm] = useState({
    id: '',
    nameAr: '',
    nameEn: '',
    imageUrl: CURATED_IMAGES[0].url,
    sortOrder: 1,
    isActive: true,
  });

  const [savingAction, setSavingAction] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageUploadError, setImageUploadError] = useState<string | null>(null);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        setCheckingAdmin(true);
        const allowed = await checkIsAdminUser(currentUser.uid, currentUser.email);
        setIsAdmin(allowed);
        setCheckingAdmin(false);
      } else {
        setIsAdmin(false);
      }
    });
    return unsub;
  }, []);

  const loadAdminWorkspace = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const data = await fetchAdminData();
      setSettings(data.settings);
      setCategories(data.categories);
      setItems(data.items);
      setOrders(data.orders);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'تعذر تحميل بيانات لوحة التحكم.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authReady && user && isAdmin) {
      loadAdminWorkspace();
    }
  }, [authReady, user, isAdmin, loadAdminWorkspace]);

  function notifySuccess(msg: string) {
    setStatusMessage(msg);
    setErrorMessage(null);
    setTimeout(() => setStatusMessage(null), 4000);
  }

  async function handleGoogleLogin() {
    setErrorMessage(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'تعذر تسجيل الدخول عبر Google.'
      );
    }
  }

  async function handleLogout() {
    await signOut(auth);
    setIsAdmin(false);
    onBackToMenu();
  }

  function handleExitAdminDashboard() {
    onBackToMenu();
  }

  async function handleImportStarterMenu() {
    setSavingAction(true);
    setErrorMessage(null);
    try {
      await importDefaultMenuBatch();
      await loadAdminWorkspace();
      onDataChanged();
      notifySuccess('تم استيراد المنيو الكامل والأقسام إلى قاعدة البيانات بنجاح.');
    } catch (err) {
      setErrorMessage(formatAdminError(err, 'فشل استيراد المنيو الافتراضي.'));
    } finally {
      setSavingAction(false);
    }
  }

  function formatAdminError(err: unknown, fallback: string): string {
    const raw = err instanceof Error ? err.message : fallback;
    if (raw.includes('Missing or insufficient permissions') || raw.includes('permission-denied')) {
      return 'تعذر الحفظ بسبب صلاحيات قاعدة البيانات (Firestore Rules). تأكد من تحديث ونشر ملف firestore.rules في لوحة Firebase.';
    }
    return raw;
  }

  function openNewItemModal() {
    setEditingItem(null);
    setImageUploadError(null);
    setItemForm({
      id: '',
      categoryId: categories[0]?.id ?? '',
      nameAr: '',
      nameEn: '',
      descriptionAr: '',
      priceIqd: 4500,
      largePriceIqd: 0,
      imageUrl: CURATED_IMAGES[0].url,
      isAvailable: true,
      isVisible: true,
      isFeatured: false,
      sortOrder: items.length + 1,
    });
    setItemModalOpen(true);
  }

  function openEditItemModal(item: MenuItem) {
    setEditingItem(item);
    setImageUploadError(null);
    setItemForm({
      id: item.id,
      categoryId: item.categoryId,
      nameAr: item.nameAr,
      nameEn: item.nameEn ?? '',
      descriptionAr: item.descriptionAr,
      priceIqd: item.priceIqd,
      largePriceIqd: item.largePriceIqd,
      imageUrl: item.imageUrl || CURATED_IMAGES[0].url,
      isAvailable: item.isAvailable,
      isVisible: item.isVisible,
      isFeatured: item.isFeatured,
      sortOrder: item.sortOrder,
    });
    setItemModalOpen(true);
  }

  async function handleGalleryImageSelect(
    e: ChangeEvent<HTMLInputElement>,
    target: 'item' | 'category'
  ) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingImage(true);
    setImageUploadError(null);
    try {
      const result = await prepareAndUploadImage(
        file,
        target === 'item' ? 'items' : 'categories'
      );
      if (target === 'item') {
        setItemForm((prev) => ({ ...prev, imageUrl: result.url }));
      } else {
        setCatForm((prev) => ({ ...prev, imageUrl: result.url }));
      }
    } catch (err) {
      setImageUploadError(
        err instanceof Error ? err.message : 'تعذر تحميل الصورة من الاستديو.'
      );
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleSaveItem(e: FormEvent) {
    e.preventDefault();
    if (!itemForm.categoryId) {
      setErrorMessage('يرجى إنشاء أو اختيار قسم أولاً قبل إضافة الصنف.');
      return;
    }
    setSavingAction(true);
    setErrorMessage(null);
    try {
      await upsertMenuItem(
        {
          id: editingItem ? editingItem.id : itemForm.id,
          categoryId: itemForm.categoryId,
          nameAr: itemForm.nameAr,
          nameEn: itemForm.nameEn,
          descriptionAr: itemForm.descriptionAr,
          priceIqd: Number(itemForm.priceIqd),
          largePriceIqd: Number(itemForm.largePriceIqd),
          imageUrl: itemForm.imageUrl,
          isAvailable: itemForm.isAvailable,
          isVisible: itemForm.isVisible,
          isFeatured: itemForm.isFeatured,
          sortOrder: Number(itemForm.sortOrder),
        },
        !editingItem
      );
      setItemModalOpen(false);
      await loadAdminWorkspace();
      onDataChanged();
      notifySuccess(editingItem ? 'تم تحديث الصنف بنجاح.' : 'تمت إضافة الصنف الجديد.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'فشل حفظ الصنف.');
    } finally {
      setSavingAction(false);
    }
  }

  async function handleToggleItemFlag(
    item: MenuItem,
    field: 'isAvailable' | 'isVisible'
  ) {
    try {
      await upsertMenuItem(
        {
          ...item,
          [field]: !item[field],
        },
        false
      );
      setItems((prev) =>
        prev.map((it) => (it.id === item.id ? { ...it, [field]: !it[field] } : it))
      );
      onDataChanged();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر تحديث الحالة.');
    }
  }

  async function handleDeleteItem(item: MenuItem) {
    try {
      await deleteMenuItem(item.id);
      setItems((prev) => prev.filter((it) => it.id !== item.id));
      onDataChanged();
      notifySuccess(`تم حذف "${item.nameAr}".`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر حذف الصنف.');
    }
  }

  function openNewCategoryModal() {
    setEditingCategory(null);
    setImageUploadError(null);
    setCatForm({
      id: '',
      nameAr: '',
      nameEn: '',
      imageUrl: CURATED_IMAGES[0].url,
      sortOrder: categories.length + 1,
      isActive: true,
    });
    setCategoryModalOpen(true);
  }

  function openEditCategoryModal(cat: Category) {
    setEditingCategory(cat);
    setImageUploadError(null);
    setCatForm({
      id: cat.id,
      nameAr: cat.nameAr,
      nameEn: cat.nameEn ?? '',
      imageUrl: getCategoryImage(cat.id, cat.imageUrl),
      sortOrder: cat.sortOrder,
      isActive: cat.isActive,
    });
    setCategoryModalOpen(true);
  }

  async function handleSaveCategory(e: FormEvent) {
    e.preventDefault();
    setSavingAction(true);
    setErrorMessage(null);
    try {
      await upsertCategory(
        {
          id: editingCategory ? editingCategory.id : catForm.id,
          nameAr: catForm.nameAr,
          nameEn: catForm.nameEn,
          imageUrl: catForm.imageUrl,
          sortOrder: Number(catForm.sortOrder),
          isActive: catForm.isActive,
        },
        !editingCategory
      );
      setCategoryModalOpen(false);
      await loadAdminWorkspace();
      onDataChanged();
      notifySuccess(editingCategory ? 'تم تحديث القسم.' : 'تمت إضافة القسم.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر حفظ القسم.');
    } finally {
      setSavingAction(false);
    }
  }

  async function handleDeleteCategory(cat: Category) {
    try {
      await deleteCategory(cat.id);
      setCategories((prev) => prev.filter((c) => c.id !== cat.id));
      onDataChanged();
      notifySuccess(`تم حذف قسم "${cat.nameAr}".`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر حذف القسم.');
    }
  }

  async function handleChangeOrderStatus(orderId: string, status: OrderStatus) {
    try {
      await updateOrderStatus(orderId, status);
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status } : o))
      );
      notifySuccess('تم تحديث حالة الطلب.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر تحديث حالة الطلب.');
    }
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    setSavingAction(true);
    setErrorMessage(null);
    try {
      const result = await saveCafeSettings(settings);
      onDataChanged();
      if (result.loyaltyRequiresRulesUpdate) {
        notifySuccess(
          'تم حفظ إعدادات المقهى، لكن لتفعيل حفظ حقول فعالية التخفيض في القاعدة يرجى نشر ملف firestore.rules المحدث.'
        );
      } else {
        notifySuccess('تم حفظ إعدادات المقهى والواتساب بنجاح.');
      }
    } catch (err) {
      setErrorMessage(formatAdminError(err, 'تعذر حفظ الإعدادات.'));
    } finally {
      setSavingAction(false);
    }
  }

  // Auth Gate Screens
  if (!authReady || checkingAdmin) {
    return (
      <div className="min-h-screen bg-[#FAF9F7] flex items-center justify-center p-6">
        <div className="text-sm text-[#57534E]">جاري التحقق من صلاحيات المدير...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#FAF9F7] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E7E5E4] rounded-2xl p-8 text-center space-y-6">
          <div className="w-20 h-20 mx-auto rounded-full overflow-hidden border border-[#E7E5E4] bg-white">
            <img
              src={BRAND_LOGO_URL}
              alt="BIN SALEEM coffee corner"
              className="w-full h-full object-cover scale-[1.15]"
            />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold text-[#1C1917]">لوحة تحكم المدير</h1>
            <p className="text-sm text-[#57534E] leading-relaxed">
              سجّل الدخول بحساب المدير المصرح له لتعديل الأسعار بالدينار العراقي، إدارة الأصناف، متابعة طلبات الواتساب وتحديث رقم الاستلام.
            </p>
          </div>

          {errorMessage && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {errorMessage}
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              onClick={handleGoogleLogin}
              className="w-full min-h-[48px] px-5 py-3 bg-[#1C1917] hover:bg-[#9A5B25] text-white text-sm font-bold rounded-xl transition-colors flex items-center justify-center gap-2.5 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>تسجيل الدخول عبر Google</span>
            </button>
            <button
              type="button"
              onClick={onBackToMenu}
              className="w-full min-h-[42px] px-4 py-2 text-sm text-[#57534E] hover:text-[#1C1917] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>العودة إلى منيو الزبائن</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#FAF9F7] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E7E5E4] rounded-2xl p-8 text-center space-y-5">
          <h1 className="text-xl font-bold text-[#1C1917]">صلاحية غير متوفرة</h1>
          <p className="text-sm text-[#57534E] leading-relaxed">
            الحساب المسجل (<span className="font-mono-num">{user.email}</span>) ليس ضمن قائمة مدراء المقهى. يرجى تسجيل الدخول بحساب المدير المعتمد.
          </p>
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={handleLogout}
              className="w-full min-h-[44px] px-4 py-2.5 bg-[#1C1917] text-white text-sm font-medium rounded-xl hover:bg-[#292524] cursor-pointer"
            >
              تسجيل الخروج والتبديل
            </button>
            <button
              type="button"
              onClick={onBackToMenu}
              className="w-full min-h-[42px] px-4 py-2 text-sm text-[#57534E] hover:text-[#1C1917] cursor-pointer"
            >
              العودة إلى المنيو
            </button>
          </div>
        </div>
      </div>
    );
  }

  const categoryMap = new Map(categories.map((c) => [c.id, c.nameAr]));
  const filteredItems = items.filter((item) => {
    const matchesCat =
      itemCategoryFilter === 'all' || item.categoryId === itemCategoryFilter;
    const q = itemSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.nameAr.toLowerCase().includes(q) ||
      (item.nameEn ?? '').toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  const filteredOrders = orders.filter((ord) =>
    orderStatusFilter === 'all' ? true : ord.status === orderStatusFilter
  );

  const newOrdersCount = orders.filter((o) => o.status === 'new').length;
  const availableItemsCount = items.filter((i) => i.isAvailable).length;
  const completedRevenue = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + (o.totalIqd || 0), 0);

  return (
    <div className="min-h-screen bg-[#FAF9F7] flex flex-col lg:flex-row overflow-x-hidden">
      {/* Sidebar (260px on desktop) */}
      <aside className="lg:w-[260px] shrink-0 bg-white border-b lg:border-b-0 lg:border-l border-[#E7E5E4] flex flex-col justify-between">
        <div className="p-5 space-y-6">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#F5F5F4]">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full overflow-hidden border border-[#E7E5E4] bg-white shrink-0">
                <img
                  src={BRAND_LOGO_URL}
                  alt="BIN SALEEM"
                  className="w-full h-full object-cover scale-[1.15]"
                />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#1C1917] truncate">
                  لوحة إدارة بن سليم
                </div>
                <div className="text-xs text-[#78716C] truncate dir-ltr text-right">
                  {user.email}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setLogoutConfirmOpen(true)}
              className="px-3 py-2 text-xs font-semibold text-[#1C1917] bg-[#FAF9F7] hover:bg-[#F5F5F4] border border-[#E7E5E4] rounded-lg whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 text-[#9A5B25]" />
              <span>خروج</span>
            </button>
          </div>

          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {(
              [
                { id: 'items', label: 'أصناف المنيو', icon: Coffee },
                { id: 'categories', label: 'الأقسام', icon: FolderKanban },
                {
                  id: 'orders',
                  label: `الطلبات (${newOrdersCount} جديد)`,
                  icon: ShoppingBag,
                },
                { id: 'qrcode', label: 'باركود المنيو', icon: QrCode },
                { id: 'settings', label: 'إعدادات الواتساب والمقهى', icon: Settings },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#1C1917] text-white'
                      : 'text-[#57534E] hover:bg-[#F5F5F4] hover:text-[#1C1917]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </aside>

      {/* Main Content Viewport */}
      <main className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract for Dashboard */}
        <header className="bg-white border-b border-[#E7E5E4] px-6 py-4 flex items-center justify-between gap-4">
          <div className="text-sm text-[#57534E] flex items-center gap-2 truncate">
            <span>لوحة التحكم</span>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-[#1C1917]">
              {activeTab === 'items' && 'إدارة أصناف القهوة والمعجنات'}
              {activeTab === 'categories' && 'إدارة أقسام المنيو'}
              {activeTab === 'orders' && 'سجل طلبات الواتساب'}
              {activeTab === 'qrcode' && 'باركود المنيو الإلكتروني'}
              {activeTab === 'settings' && 'إعدادات المقهى والتوصيل'}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {activeTab === 'items' && (
              <button
                type="button"
                onClick={openNewItemModal}
                className="px-4 py-2 bg-[#1C1917] hover:bg-[#9A5B25] text-white text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة صنف جديد</span>
              </button>
            )}
            {activeTab === 'categories' && (
              <button
                type="button"
                onClick={openNewCategoryModal}
                className="px-4 py-2 bg-[#1C1917] hover:bg-[#9A5B25] text-white text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة قسم جديد</span>
              </button>
            )}
          </div>
        </header>

        <div className="p-6 max-w-6xl w-full mx-auto space-y-6">
          {statusMessage && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-sm text-emerald-800 break-words">
              {statusMessage}
            </div>
          )}
          {errorMessage && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700 break-words overflow-hidden">
              {errorMessage}
            </div>
          )}

          {/* TAB 1: MENU ITEMS */}
          {activeTab === 'items' && (
            <section className="space-y-4">
              {/* Items KPI Summary */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white border border-[#E7E5E4] rounded-xl p-4">
                  <div className="text-xs text-[#78716C] mb-1">إجمالي الأصناف</div>
                  <div className="font-mono-num text-xl font-bold text-[#1C1917]">
                    {items.length}
                  </div>
                </div>
                <div className="bg-white border border-[#E7E5E4] rounded-xl p-4">
                  <div className="text-xs text-[#78716C] mb-1">الأصناف المتوفرة</div>
                  <div className="font-mono-num text-xl font-bold text-[#15803D]">
                    {availableItemsCount}
                  </div>
                </div>
              </div>

              {/* Seed Starter Menu Prompt if DB is empty */}
              {!loading && categories.length === 0 && items.length === 0 && (
                <div className="bg-white border border-[#E7E5E4] rounded-xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h2 className="text-base font-bold text-[#1C1917]">
                      قاعدة البيانات فارغة حالياً
                    </h2>
                    <p className="text-sm text-[#57534E]">
                      يمكنك استيراد منيو بن سليم الكامل (13 قسم و 113 صنف بالأسعار العراقية) بنقرة واحدة لتبدأ التعديل عليه مباشرة.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={savingAction}
                    onClick={handleImportStarterMenu}
                    className="px-5 py-2.5 bg-[#9A5B25] hover:bg-[#7C471B] text-white text-sm font-bold rounded-xl transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Database className="w-4 h-4" />
                    <span>
                      {savingAction
                        ? 'جاري الاستيراد...'
                        : 'استيراد المنيو الكامل (113 صنف)'}
                    </span>
                  </button>
                </div>
              )}
              <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-[#78716C] absolute right-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={itemSearch}
                    onChange={(e) => setItemSearch(e.target.value)}
                    placeholder="ابحث عن مشروب أو معجنات..."
                    className="w-full pr-10 pl-4 py-2.5 text-sm bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:border-[#9A5B25]"
                  />
                </div>
                <select
                  value={itemCategoryFilter}
                  onChange={(e) => setItemCategoryFilter(e.target.value)}
                  className="px-3.5 py-2.5 text-sm bg-white border border-[#E7E5E4] rounded-lg focus:outline-none focus:border-[#9A5B25]"
                >
                  <option value="all">جميع الأقسام ({items.length})</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameAr}
                    </option>
                  ))}
                </select>
                {items.length > 0 && (
                  <button
                    type="button"
                    disabled={savingAction}
                    onClick={handleImportStarterMenu}
                    className="px-3.5 py-2.5 text-xs font-semibold bg-white border border-[#E7E5E4] hover:border-[#9A5B25] text-[#1C1917] rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Database className="w-3.5 h-3.5 text-[#9A5B25]" />
                    <span>
                      {savingAction ? 'جاري المزامنة...' : 'مزامنة المنيو الكامل'}
                    </span>
                  </button>
                )}
              </div>

              {loading ? (
                <div className="bg-white border border-[#E7E5E4] rounded-xl p-8 text-center text-sm text-[#78716C]">
                  جاري تحميل الأصناف...
                </div>
              ) : filteredItems.length === 0 ? (
                <div className="bg-white border border-[#E7E5E4] rounded-xl p-8 text-center space-y-3">
                  <p className="text-sm text-[#57534E]">
                    لا توجد أصناف مطابقة في قاعدة البيانات.
                  </p>
                  <button
                    type="button"
                    onClick={openNewItemModal}
                    className="px-4 py-2 bg-[#1C1917] text-white text-xs font-medium rounded-lg cursor-pointer"
                  >
                    إضافة صنف جديد
                  </button>
                </div>
              ) : (
                <div className="bg-white border border-[#E7E5E4] rounded-xl overflow-x-auto">
                  <table className="w-full text-right text-sm">
                    <thead className="bg-[#FAF9F7] border-b border-[#E7E5E4] text-xs text-[#57534E]">
                      <tr>
                        <th className="py-3 px-4 font-semibold">الصنف</th>
                        <th className="py-3 px-4 font-semibold">القسم</th>
                        <th className="py-3 px-4 font-semibold">السعر (وسط / كبير)</th>
                        <th className="py-3 px-4 font-semibold">التوفر</th>
                        <th className="py-3 px-4 font-semibold">الظهور</th>
                        <th className="py-3 px-4 font-semibold">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F5F5F4]">
                      {filteredItems.map((item) => (
                        <tr key={item.id} className="hover:bg-[#FAF9F7]/70">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <img
                                src={item.imageUrl}
                                alt={item.nameAr}
                                referrerPolicy="no-referrer"
                                className="w-11 h-11 rounded-lg object-cover bg-[#F5F5F4] border border-[#E7E5E4] shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="font-bold text-[#1C1917] truncate">
                                  {item.nameAr}
                                </div>
                                {item.nameEn && (
                                  <div className="text-xs text-[#78716C] truncate">
                                    {item.nameEn}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-[#57534E] whitespace-nowrap">
                            {categoryMap.get(item.categoryId) ?? item.categoryId}
                          </td>
                          <td className="py-3 px-4 font-mono-num whitespace-nowrap">
                            <span className="font-semibold text-[#1C1917]">
                              {formatIqd(item.priceIqd, settings.currencyLabel)}
                            </span>
                            {item.largePriceIqd > 0 && (
                              <span className="text-xs text-[#78716C] mr-1.5">
                                / {formatIqd(item.largePriceIqd, settings.currencyLabel)}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleToggleItemFlag(item, 'isAvailable')}
                              className={`px-2.5 py-1 text-xs font-medium rounded-md border cursor-pointer ${
                                item.isAvailable
                                  ? 'text-[#15803D] bg-emerald-50 border-emerald-200'
                                  : 'text-red-700 bg-red-50 border-red-200'
                              }`}
                            >
                              {item.isAvailable ? 'متوفر' : 'نفدت الكمية'}
                            </button>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleToggleItemFlag(item, 'isVisible')}
                              className="p-1.5 rounded-md text-[#57534E] hover:bg-[#F5F5F4] cursor-pointer"
                              title={item.isVisible ? 'ظاهر للزبائن' : 'مخفي'}
                            >
                              {item.isVisible ? (
                                <Eye className="w-4 h-4 text-[#1C1917]" />
                              ) : (
                                <EyeOff className="w-4 h-4 text-[#A8A29E]" />
                              )}
                            </button>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditItemModal(item)}
                                aria-label="تعديل"
                                className="p-2 rounded-lg text-[#57534E] hover:bg-[#F5F5F4] hover:text-[#1C1917] cursor-pointer"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteItem(item)}
                                aria-label="حذف"
                                className="p-2 rounded-lg text-[#78716C] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* TAB 2: CATEGORIES */}
          {activeTab === 'categories' && (
            <section className="bg-white border border-[#E7E5E4] rounded-xl overflow-hidden">
              {categories.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#57534E]">
                  لا توجد أقسام مضافة بعد. أضف قسماً جديداً أو استورد المنيو الافتراضي.
                </div>
              ) : (
                <table className="w-full text-right text-sm">
                  <thead className="bg-[#FAF9F7] border-b border-[#E7E5E4] text-xs text-[#57534E]">
                    <tr>
                      <th className="py-3 px-4 font-semibold">الترتيب</th>
                      <th className="py-3 px-4 font-semibold">اسم القسم بالعربية</th>
                      <th className="py-3 px-4 font-semibold">الاسم بالإنجليزية</th>
                      <th className="py-3 px-4 font-semibold">الحالة</th>
                      <th className="py-3 px-4 font-semibold">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F5F5F4]">
                    {categories.map((cat) => (
                      <tr key={cat.id} className="hover:bg-[#FAF9F7]/70">
                        <td className="py-3 px-4 font-mono-num text-[#57534E]">
                          {cat.sortOrder}
                        </td>
                        <td className="py-3 px-4 font-bold text-[#1C1917]">
                          <div className="flex items-center gap-3">
                            <img
                              src={getCategoryImage(cat.id, cat.imageUrl)}
                              alt={cat.nameAr}
                              referrerPolicy="no-referrer"
                              className="w-9 h-9 rounded-full object-cover border border-[#E7E5E4] shrink-0"
                            />
                            <span>{cat.nameAr}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-[#78716C]">{cat.nameEn || '—'}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`text-xs font-medium px-2.5 py-1 rounded-md border ${
                              cat.isActive
                                ? 'text-[#15803D] bg-emerald-50 border-emerald-200'
                                : 'text-[#78716C] bg-[#F5F5F4] border-[#E7E5E4]'
                            }`}
                          >
                            {cat.isActive ? 'مفعل' : 'مخفي'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditCategoryModal(cat)}
                              className="p-2 rounded-lg text-[#57534E] hover:bg-[#F5F5F4] hover:text-[#1C1917] cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCategory(cat)}
                              className="p-2 rounded-lg text-[#78716C] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          )}

          {/* TAB 3: ORDERS */}
          {activeTab === 'orders' && (
            <section className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white border border-[#E7E5E4] rounded-xl p-4">
                  <div className="text-xs text-[#78716C] mb-1">طلبات جديدة</div>
                  <div className="font-mono-num text-xl font-bold text-[#9A5B25]">
                    {newOrdersCount}
                  </div>
                </div>
                <div className="bg-white border border-[#E7E5E4] rounded-xl p-4">
                  <div className="text-xs text-[#78716C] mb-1">مجموع الطلبات المسجلة</div>
                  <div className="font-mono-num text-xl font-bold text-[#1C1917]">
                    {formatIqd(completedRevenue, settings.currencyLabel)}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 p-1 bg-white border border-[#E7E5E4] rounded-lg w-fit overflow-x-auto">
                {(
                  [
                    { id: 'all', label: 'الكل' },
                    { id: 'new', label: 'جديد' },
                    { id: 'preparing', label: 'قيد التحضير' },
                    { id: 'completed', label: 'مكتمل' },
                    { id: 'cancelled', label: 'ملغي' },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setOrderStatusFilter(st.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                      orderStatusFilter === st.id
                        ? 'bg-[#1C1917] text-white'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              {filteredOrders.length === 0 ? (
                <div className="bg-white border border-[#E7E5E4] rounded-xl p-10 text-center space-y-2">
                  <PackageCheck className="w-10 h-10 text-[#D6D3D1] mx-auto" />
                  <p className="text-sm text-[#57534E]">
                    لا توجد طلبات مسجلة في هذا التصنيف حتى الآن.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredOrders.map((ord) => {
                    const meta = ORDER_STATUS_META[ord.status] ?? ORDER_STATUS_META.new;
                    const customerCleanPhone = ord.customerPhone.replace(/\D/g, '');
                    return (
                      <div
                        key={ord.id}
                        className="bg-white border border-[#E7E5E4] rounded-xl p-5 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#F5F5F4]">
                          <div className="flex items-center gap-3">
                            <span className="font-mono-num text-sm font-bold text-[#1C1917]">
                              #{ord.orderNumber}
                            </span>
                            <span
                              className={`text-xs font-medium px-2.5 py-0.5 rounded-md border ${meta.colorClass}`}
                            >
                              {meta.label}
                            </span>
                            <span className="text-xs text-[#78716C]">
                              {ord.orderType === 'delivery'
                                ? 'توصيل'
                                : ord.orderType === 'dine_in'
                                  ? 'طاولة داخل المقهى'
                                  : 'استلام من الفرع'}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <select
                              value={ord.status}
                              onChange={(e) =>
                                handleChangeOrderStatus(
                                  ord.id,
                                  e.target.value as OrderStatus
                                )
                              }
                              className="px-2.5 py-1.5 text-xs bg-[#FAF9F7] border border-[#E7E5E4] rounded-lg"
                            >
                              <option value="new">جديد</option>
                              <option value="preparing">قيد التحضير</option>
                              <option value="completed">مكتمل</option>
                              <option value="cancelled">ملغي</option>
                            </select>

                            {customerCleanPhone && (
                              <a
                                href={`https://wa.me/${customerCleanPhone}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-3 py-1.5 bg-[#15803D] text-white text-xs font-medium rounded-lg flex items-center gap-1 hover:bg-[#166534]"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>مراسلة الزبون</span>
                              </a>
                            )}
                          </div>
                        </div>

                        <div className="grid sm:grid-cols-2 gap-4 text-sm">
                          <div className="space-y-1">
                            <div className="font-bold text-[#1C1917]">
                              {ord.customerName}
                              {ord.customerPhone ? (
                                <>
                                  {' — '}
                                  <span className="font-mono-num dir-ltr">
                                    {ord.customerPhone}
                                  </span>
                                </>
                              ) : null}
                            </div>
                            <div className="text-xs text-[#57534E]">
                              الموقع: {ord.addressOrTable}
                            </div>
                            {ord.notes && (
                              <div className="text-xs text-[#9A5B25]">
                                ملاحظات: {ord.notes}
                              </div>
                            )}
                          </div>

                          <div className="space-y-1">
                            <pre className="text-xs text-[#1C1917] whitespace-pre-wrap font-sans bg-[#FAF9F7] p-3 rounded-lg border border-[#F5F5F4]">
                              {ord.itemsSummary}
                            </pre>
                            {(ord.discountIqd ?? 0) > 0 && (
                              <div className="flex items-center justify-between text-xs font-medium text-[#15803D]">
                                <span>خصم فعالية الولاء:</span>
                                <span className="font-mono-num">
                                  -{formatIqd(ord.discountIqd ?? 0, settings.currencyLabel)}
                                </span>
                              </div>
                            )}
                            <div className="flex items-center justify-between pt-1 text-xs font-bold text-[#1C1917]">
                              <span>الإجمالي النهائي:</span>
                              <span className="font-mono-num text-sm text-[#9A5B25]">
                                {formatIqd(ord.totalIqd, settings.currencyLabel)}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* TAB 4: QR CODE & LINKS */}
          {activeTab === 'qrcode' && (
            <QrSharePanel cafeName={settings.cafeName} />
          )}

          {/* TAB 5: SETTINGS */}
          {activeTab === 'settings' && (
            <form
              onSubmit={handleSaveSettings}
              className="bg-white border border-[#E7E5E4] rounded-xl p-6 space-y-5 max-w-2xl"
            >
              <h2 className="text-base font-bold text-[#1C1917] pb-3 border-b border-[#F5F5F4]">
                إعدادات المقهى واستلام طلبات الواتساب
              </h2>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#57534E] mb-1">
                    اسم المقهى
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={settings.cafeName}
                    onChange={(e) =>
                      setSettings({ ...settings, cafeName: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F7] border border-[#E7E5E4] rounded-lg focus:outline-none focus:border-[#9A5B25]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#57534E] mb-1">
                    رقم واتساب استلام الطلبات (بدون +)
                  </label>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    maxLength={16}
                    value={settings.whatsappNumber}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        whatsappNumber: e.target.value.replace(/\D/g, ''),
                      })
                    }
                    placeholder="9647700000000"
                    className="w-full px-3.5 py-2.5 text-sm font-mono-num text-right bg-[#FAF9F7] border border-[#E7E5E4] rounded-lg focus:outline-none focus:border-[#9A5B25]"
                  />
                  <span className="text-[11px] text-[#78716C] mt-1 block">
                    مثال للعراق: 9647701234567
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#57534E] mb-1">
                  الوصف التعريفي المختصر
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={settings.cafeSubtitle}
                  onChange={(e) =>
                    setSettings({ ...settings, cafeSubtitle: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F7] border border-[#E7E5E4] rounded-lg focus:outline-none focus:border-[#9A5B25]"
                />
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#57534E] mb-1">
                    أجرة التوصيل (د.ع)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1000000}
                    value={settings.deliveryFee}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        deliveryFee: Number(e.target.value),
                      })
                    }
                    className="w-full px-3.5 py-2.5 text-sm font-mono-num bg-[#FAF9F7] border border-[#E7E5E4] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#57534E] mb-1">
                    الحد الأدنى للتوصيل (د.ع)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1000000}
                    value={settings.minOrderAmount}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        minOrderAmount: Number(e.target.value),
                      })
                    }
                    className="w-full px-3.5 py-2.5 text-sm font-mono-num bg-[#FAF9F7] border border-[#E7E5E4] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#57534E] mb-1">
                    رمز العملة
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={20}
                    value={settings.currencyLabel}
                    onChange={(e) =>
                      setSettings({ ...settings, currencyLabel: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F7] border border-[#E7E5E4] rounded-lg"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#57534E] mb-1">
                    عنوان الفرع
                  </label>
                  <input
                    type="text"
                    maxLength={160}
                    value={settings.address}
                    onChange={(e) =>
                      setSettings({ ...settings, address: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F7] border border-[#E7E5E4] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#57534E] mb-1">
                    ملاحظة أو إعلان علوي (اختياري)
                  </label>
                  <input
                    type="text"
                    maxLength={160}
                    value={settings.announcement ?? ''}
                    onChange={(e) =>
                      setSettings({ ...settings, announcement: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F7] border border-[#E7E5E4] rounded-lg"
                  />
                </div>
              </div>

              {/* Automatic Working Hours Schedule */}
              <div className="p-4 bg-[#FAF9F7] border border-[#E7E5E4] rounded-xl space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#1C1917] flex items-center gap-2">
                      <Clock className="w-4 h-4 text-[#9A5B25]" aria-hidden="true" />
                      <span>أوقات العمل والفتح والإغلاق التلقائي</span>
                    </h3>
                    <p className="text-xs text-[#78716C] mt-0.5">
                      حدد وقت الفتح والإغلاق يومياً ليتم فتح وإغلاق استقبال الطلبات تلقائياً بتوقيت العراق.
                    </p>
                  </div>
                  <label className="flex items-center gap-2 text-xs font-bold text-[#1C1917] cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.autoWorkingHours)}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          autoWorkingHours: e.target.checked,
                          openTime: settings.openTime || '08:00',
                          closeTime: settings.closeTime || '00:00',
                        })
                      }
                      className="w-4 h-4 accent-[#9A5B25]"
                    />
                    <span>فتح وإغلاق تلقائي</span>
                  </label>
                </div>

                {settings.autoWorkingHours && (
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#57534E] mb-1">
                        وقت الفتح يومياً
                      </label>
                      <input
                        type="time"
                        value={settings.openTime || '08:00'}
                        onChange={(e) => {
                          const nextOpen = e.target.value;
                          const nextClose = settings.closeTime || '00:00';
                          setSettings({
                            ...settings,
                            openTime: nextOpen,
                            workingHours: formatWorkingHoursLabel(nextOpen, nextClose),
                          });
                        }}
                        className="w-full px-3.5 py-2.5 text-sm font-mono-num bg-white border border-[#E7E5E4] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#57534E] mb-1">
                        وقت الإغلاق يومياً
                      </label>
                      <input
                        type="time"
                        value={settings.closeTime || '00:00'}
                        onChange={(e) => {
                          const nextClose = e.target.value;
                          const nextOpen = settings.openTime || '08:00';
                          setSettings({
                            ...settings,
                            closeTime: nextClose,
                            workingHours: formatWorkingHoursLabel(nextOpen, nextClose),
                          });
                        }}
                        className="w-full px-3.5 py-2.5 text-sm font-mono-num bg-white border border-[#E7E5E4] rounded-lg"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#57534E] mb-1">
                    نص أوقات العمل المعروض للزبائن
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={settings.workingHours}
                    onChange={(e) =>
                      setSettings({ ...settings, workingHours: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E7E5E4] rounded-lg"
                  />
                </div>

                {(() => {
                  const preview = evaluateStoreWorkingStatus(settings);
                  return (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1 border-t border-[#E7E5E4]">
                      <span className="text-[#57534E]">
                        الوقت الحالي (بغداد):{' '}
                        <strong className="text-[#1C1917]">{getBaghdadClockLabel()}</strong>
                      </span>
                      <span
                        className={`font-bold ${
                          preview.isAcceptingOrders ? 'text-[#15803D]' : 'text-[#B45309]'
                        }`}
                      >
                        الحالة الفعلية الآن: {preview.statusLabel}
                      </span>
                    </div>
                  );
                })()}
              </div>

              {/* Loyalty Discount Promotion Settings */}
              <div className="p-4 bg-[#FAF9F7] border border-[#E7E5E4] rounded-xl space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#1C1917]">
                      فعالية التخفيض للزبائن (مكافأة الطلبات المتكررة)
                    </h3>
                    <p className="text-xs text-[#78716C] mt-0.5">
                      حدد عدد الطلبات ومبلغ الخصم الذي يحصل عليه الزبون تلقائياً في الطلب التالي.
                    </p>
                  </div>
                  <label className="flex items-center gap-2 text-xs font-bold text-[#1C1917] cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.loyaltyEnabled)}
                      onChange={(e) =>
                        setSettings({ ...settings, loyaltyEnabled: e.target.checked })
                      }
                      className="w-4 h-4 accent-[#9A5B25]"
                    />
                    <span>تفعيل</span>
                  </label>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#57534E] mb-1">
                      عدد الطلبات قبل الخصم (مثال: 5 للطلب السادس)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={settings.loyaltyOrdersRequired ?? 5}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          loyaltyOrdersRequired: Math.max(1, Math.min(50, Number(e.target.value) || 1)),
                        })
                      }
                      className="w-full px-3.5 py-2.5 text-sm font-mono-num bg-white border border-[#E7E5E4] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#57534E] mb-1">
                      مبلغ التخفيض ({settings.currencyLabel || 'د.ع'})
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={1000000}
                      step={250}
                      value={settings.loyaltyDiscountIqd ?? 2000}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          loyaltyDiscountIqd: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full px-3.5 py-2.5 text-sm font-mono-num bg-white border border-[#E7E5E4] rounded-lg"
                    />
                  </div>
                </div>

                {settings.loyaltyEnabled && (settings.loyaltyDiscountIqd ?? 0) > 0 && (
                  <p className="text-xs font-medium text-[#9A5B25]">
                    عند إتمام واكتمال {settings.loyaltyOrdersRequired ?? 5} طلبات (بحالة «مكتمل»)، يحصل الزبون تلقائياً على خصم{' '}
                    {formatIqd(settings.loyaltyDiscountIqd ?? 0, settings.currencyLabel)} على الطلب رقم{' '}
                    {(settings.loyaltyOrdersRequired ?? 5) + 1} (على قيمة الأصناف دون أجرة التوصيل).
                  </p>
                )}
              </div>

              <div className="space-y-3 pt-1">
                <label className="flex items-center gap-2.5 text-sm font-medium text-[#1C1917] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.deliveryEnabled === false}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        deliveryEnabled: !e.target.checked,
                      })
                    }
                    className="w-4 h-4 accent-[#9A5B25]"
                  />
                  <span>منع قسم التوصيل مؤقتاً (الطلب داخل الصالة فقط)</span>
                </label>

                <label className="flex items-center gap-2.5 text-sm font-medium text-[#1C1917] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.isOpen}
                    onChange={(e) =>
                      setSettings({ ...settings, isOpen: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#9A5B25]"
                  />
                  <span>المقهى مفتوح ويستقبل الطلبات حالياً</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={savingAction}
                className="px-6 py-2.5 bg-[#1C1917] hover:bg-[#9A5B25] text-white text-sm font-bold rounded-xl transition-colors cursor-pointer"
              >
                {savingAction ? 'جاري الحفظ...' : 'حفظ الإعدادات'}
              </button>
            </form>
          )}
        </div>
      </main>

      {/* ADD / EDIT ITEM MODAL */}
      {itemModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E7E5E4] rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#F5F5F4]">
              <h3 className="text-base font-bold text-[#1C1917]">
                {editingItem ? 'تعديل الصنف' : 'إضافة صنف جديد'}
              </h3>
              <button
                type="button"
                onClick={() => setItemModalOpen(false)}
                className="p-1.5 rounded-lg text-[#78716C] hover:bg-[#F5F5F4] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveItem} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#57534E] mb-1">
                    اسم الصنف بالعربية
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={itemForm.nameAr}
                    onChange={(e) =>
                      setItemForm({ ...itemForm, nameAr: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm bg-[#FAF9F7] border border-[#E7E5E4] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#57534E] mb-1">
                    الاسم بالإنجليزية (اختياري)
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={itemForm.nameEn}
                    onChange={(e) =>
                      setItemForm({ ...itemForm, nameEn: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm bg-[#FAF9F7] border border-[#E7E5E4] rounded-lg"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#57534E] mb-1">
                    القسم
                  </label>
                  <select
                    required
                    value={itemForm.categoryId}
                    onChange={(e) =>
                      setItemForm({ ...itemForm, categoryId: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm bg-[#FAF9F7] border border-[#E7E5E4] rounded-lg"
                  >
                    <option value="">اختر القسم</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameAr}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#57534E] mb-1">
                    ترتيب العرض
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={10000}
                    value={itemForm.sortOrder}
                    onChange={(e) =>
                      setItemForm({
                        ...itemForm,
                        sortOrder: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 text-sm font-mono-num bg-[#FAF9F7] border border-[#E7E5E4] rounded-lg"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#57534E] mb-1">
                    السعر الأساسي / وسط (د.ع)
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={10000000}
                    value={itemForm.priceIqd}
                    onChange={(e) =>
                      setItemForm({
                        ...itemForm,
                        priceIqd: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 text-sm font-mono-num bg-[#FAF9F7] border border-[#E7E5E4] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#57534E] mb-1">
                    سعر الحجم الكبير (0 إذا حجم واحد)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={10000000}
                    value={itemForm.largePriceIqd}
                    onChange={(e) =>
                      setItemForm({
                        ...itemForm,
                        largePriceIqd: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 text-sm font-mono-num bg-[#FAF9F7] border border-[#E7E5E4] rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#57534E] mb-1">
                  وصف الصنف بالعربية
                </label>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={itemForm.descriptionAr}
                  onChange={(e) =>
                    setItemForm({ ...itemForm, descriptionAr: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm bg-[#FAF9F7] border border-[#E7E5E4] rounded-lg resize-none"
                />
              </div>

              <div className="space-y-2.5">
                <label className="block text-xs font-semibold text-[#57534E]">
                  صورة الصنف (من الاستديو، صور المقهى، أو رابط)
                </label>

                <div className="flex items-center gap-3 p-2.5 bg-[#FAF9F7] border border-[#E7E5E4] rounded-xl">
                  <div className="w-16 h-12 rounded-lg overflow-hidden bg-[#EDE5DA] border border-[#E7E5E4] shrink-0">
                    {itemForm.imageUrl ? (
                      <img
                        src={itemForm.imageUrl}
                        alt="معاينة الصنف"
                        className="w-full h-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="flex-1 min-w-0 flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#1C1917] hover:bg-[#9A5B25] text-white text-xs font-bold rounded-lg transition-colors cursor-pointer">
                      <ImagePlus className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {uploadingImage ? 'جاري تجهيز الصورة...' : 'اختيار من الاستديو'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingImage}
                        onChange={(e) => void handleGalleryImageSelect(e, 'item')}
                        className="sr-only"
                      />
                    </label>
                    {itemForm.imageUrl.startsWith('data:') && (
                      <span className="text-[11px] font-medium text-[#15803D]">
                        تم اختيار صورة من الجهاز
                      </span>
                    )}
                  </div>
                </div>

                {imageUploadError && (
                  <p className="text-xs text-red-700">{imageUploadError}</p>
                )}

                <div className="grid grid-cols-5 gap-2">
                  {CURATED_IMAGES.map((img) => (
                    <button
                      key={img.url}
                      type="button"
                      onClick={() => setItemForm({ ...itemForm, imageUrl: img.url })}
                      className={`rounded-lg overflow-hidden border-2 aspect-[4/3] cursor-pointer ${
                        itemForm.imageUrl === img.url
                          ? 'border-[#9A5B25]'
                          : 'border-transparent'
                      }`}
                      title={img.label}
                    >
                      <img
                        src={img.url}
                        alt={img.label}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  maxLength={80000}
                  dir="ltr"
                  value={itemForm.imageUrl.startsWith('data:') ? '' : itemForm.imageUrl}
                  placeholder={
                    itemForm.imageUrl.startsWith('data:')
                      ? 'صورة مختارة من الاستديو (أو الصق رابطاً بديلاً)'
                      : 'أو أدخل رابط الصورة هنا...'
                  }
                  onChange={(e) =>
                    setItemForm({ ...itemForm, imageUrl: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs text-right bg-[#FAF9F7] border border-[#E7E5E4] rounded-lg"
                />
              </div>

              <div className="flex flex-wrap gap-4 pt-1">
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={itemForm.isAvailable}
                    onChange={(e) =>
                      setItemForm({ ...itemForm, isAvailable: e.target.checked })
                    }
                    className="accent-[#9A5B25]"
                  />
                  <span>متوفر حالياً</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={itemForm.isVisible}
                    onChange={(e) =>
                      setItemForm({ ...itemForm, isVisible: e.target.checked })
                    }
                    className="accent-[#9A5B25]"
                  />
                  <span>ظاهر في المنيو</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={itemForm.isFeatured}
                    onChange={(e) =>
                      setItemForm({ ...itemForm, isFeatured: e.target.checked })
                    }
                    className="accent-[#9A5B25]"
                  />
                  <span>الأكثر شراءً (تصنيف #1 · #2 · #3)</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#F5F5F4]">
                <button
                  type="button"
                  onClick={() => setItemModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={savingAction}
                  className="px-5 py-2 bg-[#1C1917] hover:bg-[#9A5B25] text-white text-xs font-bold rounded-lg cursor-pointer"
                >
                  {savingAction ? 'جاري الحفظ...' : 'حفظ الصنف'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD / EDIT CATEGORY MODAL */}
      {categoryModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E7E5E4] rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#F5F5F4]">
              <h3 className="text-base font-bold text-[#1C1917]">
                {editingCategory ? 'تعديل القسم' : 'إضافة قسم جديد'}
              </h3>
              <button
                type="button"
                onClick={() => setCategoryModalOpen(false)}
                className="p-1.5 rounded-lg text-[#78716C] hover:bg-[#F5F5F4] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#57534E] mb-1">
                  اسم القسم بالعربية
                </label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={catForm.nameAr}
                  onChange={(e) =>
                    setCatForm({ ...catForm, nameAr: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm bg-[#FAF9F7] border border-[#E7E5E4] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#57534E] mb-1">
                  الاسم بالإنجليزية (اختياري)
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={catForm.nameEn}
                  onChange={(e) =>
                    setCatForm({ ...catForm, nameEn: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm bg-[#FAF9F7] border border-[#E7E5E4] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#57534E] mb-1">
                  ترتيب العرض
                </label>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={catForm.sortOrder}
                  onChange={(e) =>
                    setCatForm({ ...catForm, sortOrder: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-sm font-mono-num bg-[#FAF9F7] border border-[#E7E5E4] rounded-lg"
                />
              </div>
              <div className="space-y-2.5">
                <label className="block text-xs font-semibold text-[#57534E]">
                  أيقونة القسم الدائرية (من الاستديو أو صور المقهى)
                </label>

                <div className="flex items-center gap-3 p-2.5 bg-[#FAF9F7] border border-[#E7E5E4] rounded-xl">
                  <div className="w-12 h-12 rounded-full overflow-hidden bg-[#EDE5DA] border border-[#E7E5E4] shrink-0">
                    {catForm.imageUrl ? (
                      <img
                        src={catForm.imageUrl}
                        alt="معاينة القسم"
                        className="w-full h-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="flex-1 min-w-0 flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#1C1917] hover:bg-[#9A5B25] text-white text-xs font-bold rounded-lg transition-colors cursor-pointer">
                      <ImagePlus className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {uploadingImage ? 'جاري تجهيز الصورة...' : 'اختيار من الاستديو'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingImage}
                        onChange={(e) => void handleGalleryImageSelect(e, 'category')}
                        className="sr-only"
                      />
                    </label>
                    {catForm.imageUrl.startsWith('data:') && (
                      <span className="text-[11px] font-medium text-[#15803D]">
                        تم اختيار صورة من الجهاز
                      </span>
                    )}
                  </div>
                </div>

                {imageUploadError && (
                  <p className="text-xs text-red-700">{imageUploadError}</p>
                )}

                <div className="grid grid-cols-5 gap-2">
                  {CURATED_IMAGES.map((img) => (
                    <button
                      key={img.url}
                      type="button"
                      onClick={() => setCatForm({ ...catForm, imageUrl: img.url })}
                      className={`rounded-full overflow-hidden border-2 aspect-square cursor-pointer ${
                        catForm.imageUrl === img.url
                          ? 'border-[#9A5B25]'
                          : 'border-[#E7E5E4]'
                      }`}
                      title={img.label}
                    >
                      <img
                        src={img.url}
                        alt={img.label}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  maxLength={80000}
                  dir="ltr"
                  value={catForm.imageUrl.startsWith('data:') ? '' : catForm.imageUrl}
                  placeholder={
                    catForm.imageUrl.startsWith('data:')
                      ? 'صورة مختارة من الاستديو (أو الصق رابطاً بديلاً)'
                      : 'أو أدخل رابط الصورة هنا...'
                  }
                  onChange={(e) =>
                    setCatForm({ ...catForm, imageUrl: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs text-right bg-[#FAF9F7] border border-[#E7E5E4] rounded-lg"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={catForm.isActive}
                  onChange={(e) =>
                    setCatForm({ ...catForm, isActive: e.target.checked })
                  }
                  className="accent-[#9A5B25]"
                />
                <span>تفعيل القسم وظهوره في المنيو</span>
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#F5F5F4]">
                <button
                  type="button"
                  onClick={() => setCategoryModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-[#57534E] cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={savingAction}
                  className="px-5 py-2 bg-[#1C1917] hover:bg-[#9A5B25] text-white text-xs font-bold rounded-lg cursor-pointer"
                >
                  {savingAction ? 'جاري الحفظ...' : 'حفظ القسم'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Confirmed Logout Modal */}
      {logoutConfirmOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="تأكيد الخروج من لوحة التحكم"
        >
          <div className="bg-white border border-[#E7E5E4] rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#F5F5F4] pb-3">
              <h3 className="text-base font-bold text-[#1C1917]">
                تأكيد الخروج من لوحة التحكم
              </h3>
              <button
                type="button"
                onClick={() => setLogoutConfirmOpen(false)}
                aria-label="إغلاق"
                className="p-1 text-[#78716C] hover:text-[#1C1917] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-[#57534E] leading-relaxed">
              هل أنت متأكد من الخروج من لوحة التحكم؟ ستعود إلى واجهة الزبون مع بقاء حساب المدير مسجلاً دون تسجيل خروج.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setLogoutConfirmOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-[#57534E] bg-[#FAF9F7] border border-[#E7E5E4] hover:bg-[#F5F5F4] rounded-lg cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  setLogoutConfirmOpen(false);
                  handleExitAdminDashboard();
                }}
                className="px-4 py-2 bg-[#1C1917] hover:bg-[#9A5B25] text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
              >
                موافق — خروج من لوحة التحكم
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
