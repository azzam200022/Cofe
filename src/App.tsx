import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  Bike,
  Check,
  ChevronLeft,
  ClipboardList,
  Clock,
  Coffee,
  Copy,
  Download,
  Gift,
  LogIn,
  LogOut,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  QrCode,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  ShoppingBag,
  User as UserIcon,
  X,
} from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import {
  generateBrandedQrDataUrl,
  generateBrandedQrPosterBlob,
} from './utils/brandedQr';
import { CartDrawer } from './components/CartDrawer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MenuItemCard } from './components/MenuItemCard';
import {
  BRAND_LOGO_URL,
  DEFAULT_CATEGORIES,
  DEFAULT_MENU_ITEMS,
  DEFAULT_SETTINGS,
  formatIqd,
  getCategoryImage,
} from './data/defaultMenu';
import { auth, googleProvider } from './firebase';
import {
  checkIsAdminUser,
  fetchCustomerOrders,
  fetchCustomerProfile,
  fetchPublicStorefront,
  saveCustomerProfile,
} from './services/menuService';
import {
  CafeSettings,
  CartItem,
  Category,
  CustomerProfile,
  CustomerSavedOrder,
  ItemSize,
  MenuItem,
  OrderRecord,
  OrderStatus,
} from './types';
import { evaluateStoreWorkingStatus } from './utils/workingHours';

const CUSTOMER_ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  new: 'جديد',
  preparing: 'قيد التحضير',
  completed: 'مكتمل',
  cancelled: 'ملغي',
};

const ADMIN_SESSION_KEY = 'bin_saleem_admin_session';

function StorefrontApp() {
  const [viewMode, setViewMode] = useState<'menu' | 'admin'>(() => {
    if (typeof window === 'undefined') return 'menu';
    return window.localStorage.getItem(ADMIN_SESSION_KEY) === '1'
      ? 'admin'
      : 'menu';
  });
  const [loading, setLoading] = useState(true);

  const [settings, setSettings] = useState<CafeSettings>(DEFAULT_SETTINGS);
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [items, setItems] = useState<MenuItem[]>(DEFAULT_MENU_ITEMS);

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);

  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [qrCopied, setQrCopied] = useState(false);

  const [customerUser, setCustomerUser] = useState<User | null>(null);
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(null);
  const [profileForm, setProfileForm] = useState({
    fullName: '',
    phone: '',
    deliveryAddress: '',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSavedMsg, setProfileSavedMsg] = useState<string | null>(null);
  const [nowDate, setNowDate] = useState<Date>(() => new Date());

  const [isAdminAccount, setIsAdminAccount] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [savedOrders, setSavedOrders] = useState<CustomerSavedOrder[]>([]);
  const [remoteOrders, setRemoteOrders] = useState<OrderRecord[]>([]);
  const [myOrdersOpen, setMyOrdersOpen] = useState(false);
  const [loadingOrders, setLoadingOrders] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setNowDate(new Date());
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  const storeStatus = useMemo(
    () => evaluateStoreWorkingStatus(settings, nowDate),
    [settings, nowDate]
  );

  const loadCustomerRemoteOrders = useCallback(async (uid: string | undefined) => {
    if (!uid) {
      setRemoteOrders([]);
      return;
    }
    setLoadingOrders(true);
    try {
      const list = await fetchCustomerOrders(uid);
      setRemoteOrders(list);
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setCustomerUser(currentUser);
      if (currentUser) {
        const [adminAccess, , loadedProfile] = await Promise.all([
          checkIsAdminUser(currentUser.uid, currentUser.email),
          loadCustomerRemoteOrders(currentUser.uid),
          fetchCustomerProfile(currentUser.uid),
        ]);
        setCustomerProfile(loadedProfile);
        setProfileForm({
          fullName: loadedProfile?.fullName || currentUser.displayName || '',
          phone: loadedProfile?.phone || '',
          deliveryAddress: loadedProfile?.deliveryAddress || '',
        });
        setIsAdminAccount(adminAccess);
        if (!adminAccess) {
          if (typeof window !== 'undefined') {
            window.localStorage.removeItem(ADMIN_SESSION_KEY);
          }
          setViewMode('menu');
        } else if (
          typeof window !== 'undefined' &&
          window.localStorage.getItem(ADMIN_SESSION_KEY) === '1'
        ) {
          setViewMode('admin');
        }
      } else {
        setCustomerProfile(null);
        setProfileForm({ fullName: '', phone: '', deliveryAddress: '' });
        setIsAdminAccount(false);
        setRemoteOrders([]);
        if (typeof window !== 'undefined') {
          window.localStorage.removeItem(ADMIN_SESSION_KEY);
        }
        setViewMode('menu');
      }
    });
    return unsub;
  }, [loadCustomerRemoteOrders]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const storageKey = customerUser
      ? `bin_saleem_orders_${customerUser.uid}`
      : 'bin_saleem_orders_guest';
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as CustomerSavedOrder[];
        setSavedOrders(Array.isArray(parsed) ? parsed.slice(0, 20) : []);
      } else {
        setSavedOrders([]);
      }
    } catch {
      setSavedOrders([]);
    }
  }, [customerUser]);

  async function handleCustomerSignIn() {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const adminAccess = await checkIsAdminUser(cred.user.uid, cred.user.email);
      setIsAdminAccount(adminAccess);
      setAccountModalOpen(false);
      if (adminAccess) {
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(ADMIN_SESSION_KEY, '1');
        }
        setViewMode('admin');
      } else {
        if (typeof window !== 'undefined') {
          window.localStorage.removeItem(ADMIN_SESSION_KEY);
        }
        setViewMode('menu');
      }
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      if (code === 'auth/unauthorized-domain') {
        setAuthError(
          'يرجى إضافة رابط التطبيق إلى Authorized domains في إعدادات Firebase Authentication.'
        );
      } else if (code === 'auth/operation-not-allowed') {
        setAuthError('يرجى تفعيل تسجيل الدخول عبر Google في Firebase Authentication.');
      } else {
        setAuthError('تعذر تسجيل الدخول عبر Google، يرجى المحاولة مرة أخرى.');
      }
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleCustomerSignOut() {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signOut(auth);
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(ADMIN_SESSION_KEY);
      }
      setViewMode('menu');
      setAccountModalOpen(false);
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSaveAccountProfile(e: FormEvent) {
    e.preventDefault();
    if (!customerUser?.uid) return;
    setSavingProfile(true);
    setProfileSavedMsg(null);
    try {
      const saved = await saveCustomerProfile({
        uid: customerUser.uid,
        fullName: profileForm.fullName || customerUser.displayName || '',
        phone: profileForm.phone,
        deliveryAddress: profileForm.deliveryAddress,
      });
      setCustomerProfile(saved);
      setProfileSavedMsg('تم حفظ بياناتك وعنوان التوصيل بنجاح.');
      setTimeout(() => setProfileSavedMsg(null), 3500);
    } finally {
      setSavingProfile(false);
    }
  }

  function handleOrderRecorded(order: CustomerSavedOrder) {
    setSavedOrders((prev) => {
      const next = [order, ...prev.filter((o) => o.orderNumber !== order.orderNumber)].slice(0, 20);
      if (typeof window !== 'undefined') {
        const storageKey = customerUser
          ? `bin_saleem_orders_${customerUser.uid}`
          : 'bin_saleem_orders_guest';
        try {
          window.localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
      }
      return next;
    });
    if (customerUser?.uid) {
      void loadCustomerRemoteOrders(customerUser.uid);
    }
  }

  const mergedCustomerOrders = useMemo<CustomerSavedOrder[]>(() => {
    const localByNumber = new Map(savedOrders.map((o) => [o.orderNumber, o]));
    const combined: CustomerSavedOrder[] = [];
    const seen = new Set<string>();

    for (const remote of remoteOrders) {
      seen.add(remote.orderNumber);
      const localMatch = localByNumber.get(remote.orderNumber);
      const createdSeconds =
        typeof (remote.createdAt as { seconds?: number } | undefined)?.seconds === 'number'
          ? (remote.createdAt as { seconds: number }).seconds * 1000
          : Date.now();
      combined.push({
        orderNumber: remote.orderNumber,
        totalIqd: remote.totalIqd,
        discountIqd: remote.discountIqd ?? localMatch?.discountIqd ?? 0,
        orderType: remote.orderType,
        addressOrTable: remote.addressOrTable,
        itemsSummary: remote.itemsSummary,
        itemsCount: remote.itemsCount,
        status: remote.status,
        createdAtIso: localMatch?.createdAtIso ?? new Date(createdSeconds).toISOString(),
        whatsappUrl: localMatch?.whatsappUrl ?? '',
      });
    }

    for (const local of savedOrders) {
      if (!seen.has(local.orderNumber)) {
        combined.push(local);
      }
    }

    return combined;
  }, [remoteOrders, savedOrders]);

  const loyaltyProgressCount = useMemo(() => {
    let count = 0;
    for (const ord of mergedCustomerOrders) {
      if (ord.status === 'cancelled') continue;
      if ((ord.discountIqd ?? 0) > 0) break;
      if (ord.status === 'completed') {
        count += 1;
      }
    }
    return count;
  }, [mergedCustomerOrders]);

  const shareMenuUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}/`;
  }, []);

  useEffect(() => {
    if (!qrModalOpen || !shareMenuUrl) return;
    let cancelled = false;
    generateBrandedQrDataUrl(shareMenuUrl, { size: 540 })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [qrModalOpen, shareMenuUrl]);

  async function buildBrandedQrBlob(): Promise<Blob | null> {
    return generateBrandedQrPosterBlob({
      qrDataUrl,
      cafeName: settings.cafeName || 'BIN SALEEM coffee corner',
      targetUrl: shareMenuUrl,
      subtitle: 'امسح الباركود لعرض المنيو',
    });
  }

  async function handleDownloadCustomerQr() {
    const blob = await buildBrandedQrBlob();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'bin-saleem-menu-qr.png';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function handleCopyCustomerLink() {
    if (!shareMenuUrl) return;
    try {
      await navigator.clipboard.writeText(shareMenuUrl);
      setQrCopied(true);
      setTimeout(() => setQrCopied(false), 2500);
    } catch {
      setQrCopied(false);
    }
  }

  async function handleShareCustomerQr() {
    if (!shareMenuUrl) return;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        const blob = await buildBrandedQrBlob();
        if (blob) {
          const file = new File([blob], 'bin-saleem-menu-qr.png', {
            type: 'image/png',
          });
          if (
            typeof navigator.canShare === 'function' &&
            navigator.canShare({ files: [file] })
          ) {
            await navigator.share({
              title: settings.cafeName,
              text: `منيو ${settings.cafeName} الإلكتروني`,
              url: shareMenuUrl,
              files: [file],
            });
            return;
          }
        }
        await navigator.share({
          title: settings.cafeName,
          text: `منيو ${settings.cafeName} الإلكتروني`,
          url: shareMenuUrl,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }
    await handleCopyCustomerLink();
  }

  const loadStorefront = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchPublicStorefront();
      setSettings(data.settings);
      setCategories(data.categories);
      setItems(data.items);
    } catch (error) {
      console.error('Failed to load storefront data:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStorefront();
  }, [loadStorefront]);

  const categoryNameMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.nameAr])),
    [categories]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (!item.isVisible) return false;
      if (selectedCategory !== 'all' && item.categoryId !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        item.nameAr.toLowerCase().includes(q) ||
        (item.nameEn ?? '').toLowerCase().includes(q) ||
        item.descriptionAr.toLowerCase().includes(q)
      );
    });
  }, [items, selectedCategory, searchQuery]);

  const groupedByCategory = useMemo(() => {
    const groups: { category: Category; items: MenuItem[] }[] = [];
    for (const cat of categories) {
      if (!cat.isActive) continue;
      const catItems = filteredItems.filter((i) => i.categoryId === cat.id);
      if (catItems.length > 0) {
        groups.push({ category: cat, items: catItems });
      }
    }
    return groups;
  }, [categories, filteredItems]);

  const totalCartCount = useMemo(
    () => cartItems.reduce((sum, entry) => sum + entry.quantity, 0),
    [cartItems]
  );

  const topSellingItems = useMemo(() => {
    const visibleAvailable = items.filter((i) => i.isVisible && i.isAvailable);
    const featured = visibleAvailable.filter((i) => i.isFeatured);
    if (featured.length >= 3) return featured.slice(0, 3);
    const seen = new Set(featured.map((i) => i.id));
    const rest = visibleAvailable.filter((i) => !seen.has(i.id));
    return [...featured, ...rest].slice(0, 3);
  }, [items]);

  function handleAddToCart(item: MenuItem, size: ItemSize) {
    const unitPriceIqd =
      size === 'large' && item.largePriceIqd > 0
        ? item.largePriceIqd
        : item.priceIqd;
    const cartKey = `${item.id}__${size}`;

    setCartItems((prev) => {
      const existing = prev.find((c) => c.cartKey === cartKey);
      if (existing) {
        return prev.map((c) =>
          c.cartKey === cartKey ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [...prev, { cartKey, item, size, unitPriceIqd, quantity: 1 }];
    });
  }

  function handleUpdateQuantity(cartKey: string, delta: number) {
    setCartItems((prev) =>
      prev
        .map((c) =>
          c.cartKey === cartKey ? { ...c, quantity: c.quantity + delta } : c
        )
        .filter((c) => c.quantity > 0)
    );
  }

  function handleRemoveItem(cartKey: string) {
    setCartItems((prev) => prev.filter((c) => c.cartKey !== cartKey));
  }

  if (viewMode === 'admin') {
    return (
      <AdminDashboard
        onBackToMenu={() => {
          if (typeof window !== 'undefined') {
            window.localStorage.removeItem(ADMIN_SESSION_KEY);
          }
          setViewMode('menu');
        }}
        onDataChanged={loadStorefront}
      />
    );
  }

  const activeCategories = categories.filter((c) => c.isActive);
  const cleanWhatsappDigits = settings.whatsappNumber.replace(/\D/g, '');
  const whatsappContactUrl = cleanWhatsappDigits
    ? `https://wa.me/${cleanWhatsappDigits}?text=${encodeURIComponent(
        `مرحباً، أود التواصل معكم بخصوص منيو ${settings.cafeName}`
      )}`
    : '#menu';

  return (
    <div className="min-h-screen bg-[#F6F1EA] text-[#231712] flex flex-col">
      {/* Top Bar Contract: 3 Clean Zones */}
      <header className="sticky top-0 z-30 bg-[#F6F1EA]/95 backdrop-blur-md border-b border-[#EAE1D6]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <a
            href="#top"
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#231712] whitespace-nowrap shrink-0"
          >
            BIN SALEEM
          </a>

          {/* Zone 2: Clean Single-Line Links */}
          <nav
            aria-label="التنقل الرئيسي"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#5C493E]"
          >
            <a
              href="#menu"
              className="hover:text-[#231712] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              منيو المقهى
            </a>
            <a
              href="#categories"
              className="hover:text-[#231712] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              الأقسام
            </a>
            <button
              type="button"
              onClick={() => {
                setMyOrdersOpen(true);
                if (customerUser?.uid) {
                  void loadCustomerRemoteOrders(customerUser.uid);
                }
              }}
              className="hover:text-[#231712] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              طلباتي
            </button>
            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              className="hover:text-[#231712] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              باركود المنيو
            </button>
          </nav>

          {/* Zone 3: Unified Sign-in + Primary Cart Action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setAuthError(null);
                setAccountModalOpen(true);
              }}
              aria-label={customerUser ? 'حسابي' : 'تسجيل دخول'}
              className="min-h-[42px] px-3 sm:px-3.5 py-2 bg-[#FAF6F0] hover:bg-[#EAE1D6] border border-[#E2D6C8] text-[#231712] text-xs font-semibold rounded-full transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer"
            >
              {customerUser?.photoURL ? (
                <img
                  src={customerUser.photoURL}
                  alt={customerUser.displayName ?? 'حسابي'}
                  referrerPolicy="no-referrer"
                  className="w-5 h-5 rounded-full object-cover"
                />
              ) : customerUser ? (
                <UserIcon className="w-4 h-4 text-[#9A6B3B]" aria-hidden="true" />
              ) : (
                <LogIn className="w-4 h-4 text-[#9A6B3B]" aria-hidden="true" />
              )}
              <span className="max-w-[92px] truncate">
                {customerUser
                  ? customerUser.displayName?.split(' ')[0] || 'حسابي'
                  : 'تسجيل دخول'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="relative min-h-[42px] px-4 py-2 bg-[#231712] hover:bg-[#9A6B3B] text-white text-xs sm:text-sm font-semibold rounded-full transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
              <span>السلة</span>
              {totalCartCount > 0 && (
                <span className="font-mono-num text-xs bg-[#D6BE9B] text-[#231712] font-bold px-1.5 py-0.5 rounded-full">
                  {totalCartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Brand Crest + Curved Dark Espresso Hero Banner */}
      <section id="top" className="relative pt-4 pb-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          {/* Centered Luxury Circular Crest Overlapping Hero Top Edge */}
          <div className="relative z-20 flex justify-center -mb-11 sm:-mb-12">
            <div className="w-22 h-22 sm:w-26 sm:h-26 rounded-full bg-white p-1 border-2 border-[#D6BE9B] shadow-lg overflow-hidden">
              <div className="w-full h-full rounded-full overflow-hidden bg-white">
                <img
                  src={BRAND_LOGO_URL}
                  alt="BIN SALEEM coffee corner"
                  className="w-full h-full object-cover scale-[1.16] select-none"
                />
              </div>
            </div>
          </div>

          {/* Rich Curved Dark Espresso Hero Card */}
          <div className="relative rounded-[28px] overflow-hidden bg-gradient-to-l from-[#2A1911] via-[#1E120C] to-[#130B07] text-white shadow-xl">
            <div className="grid md:grid-cols-12 items-center">
              {/* Right Editorial Copy (RTL) */}
              <div className="md:col-span-7 px-7 pt-14 pb-8 sm:px-10 sm:pt-16 sm:pb-10 lg:p-12 space-y-5 relative z-10">
                <div className="space-y-1.5">
                  <h1
                    className="font-display font-bold text-white leading-[1.2] text-balance"
                    style={{ fontSize: 'clamp(1.85rem, 3.6vw, 3rem)' }}
                  >
                    قهوة استثنائية
                  </h1>
                  <div className="text-xl sm:text-2xl lg:text-3xl font-bold text-[#D6BE9B]">
                    في كل لحظة
                  </div>
                  <svg
                    viewBox="0 0 180 12"
                    className="w-36 h-3 text-[#C7A67B]"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M4 9C55 2 125 2 176 9"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setMyOrdersOpen(true);
                      if (customerUser?.uid) {
                        void loadCustomerRemoteOrders(customerUser.uid);
                      }
                    }}
                    className="min-h-[46px] px-6 py-2.5 bg-[#D6BE9B] hover:bg-[#E3CEAE] text-[#1D130E] text-sm font-bold rounded-full shadow-md transition-all inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                  >
                    <ClipboardList className="w-4 h-4 text-[#1D130E]" aria-hidden="true" />
                    <span>طلباتي</span>
                    {mergedCustomerOrders.length > 0 && (
                      <span className="font-mono-num text-xs bg-[#1D130E]/15 text-[#1D130E] font-bold px-2 py-0.5 rounded-full">
                        {mergedCustomerOrders.length}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrModalOpen(true)}
                    className="min-h-[46px] px-5 py-2.5 bg-white/12 hover:bg-white/20 border border-[#D6BE9B]/45 text-[#FAF6F0] text-sm font-semibold rounded-full shadow-sm transition-all inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                  >
                    <QrCode className="w-4 h-4 text-[#D6BE9B]" aria-hidden="true" />
                    <span>باركود المنيو</span>
                  </button>
                  <a
                    href={whatsappContactUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[46px] px-5 py-2.5 bg-[#15803D] hover:bg-[#166534] text-white text-sm font-bold rounded-full shadow-md transition-all inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <MessageCircle className="w-4 h-4" aria-hidden="true" />
                    <span>مراسلة عبر واتساب</span>
                  </a>
                </div>
              </div>

              {/* Left Iced Coffee Showcase Photo */}
              <div className="md:col-span-5 relative h-56 sm:h-72 md:h-80">
                <img
                  src="/src/assets/images/cat_iced_coffee_1796652402992.jpg"
                  alt="ايس لاتيه بن سليم"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-t md:bg-gradient-to-l from-[#1E120C] via-[#1E120C]/25 to-transparent pointer-events-none"
                  aria-hidden="true"
                />
              </div>
            </div>
          </div>

          {/* 4-Feature Trust Strip Overlapping Elegantly Below Hero (Matching Reference) */}
          <div className="relative z-20 -mt-5 mx-2 sm:mx-6 bg-[#FAF6F0] border border-[#EAE1D6] rounded-2xl shadow-sm px-3 py-3.5 sm:py-4">
            <div className="grid grid-cols-4 divide-x divide-x-reverse divide-[#E2D6C8] text-center">
              <div className="flex flex-col items-center gap-1.5 px-1">
                <Coffee className="w-5 h-5 text-[#231712] stroke-[1.75]" aria-hidden="true" />
                <span className="text-[11px] sm:text-xs font-bold text-[#231712] whitespace-nowrap">
                  جودة مضمونة
                </span>
              </div>
              <div className="flex flex-col items-center gap-1.5 px-1">
                <ShieldCheck className="w-5 h-5 text-[#231712] stroke-[1.75]" aria-hidden="true" />
                <span className="text-[11px] sm:text-xs font-bold text-[#231712] whitespace-nowrap">
                  دفع آمن
                </span>
              </div>
              <div className="flex flex-col items-center gap-1.5 px-1">
                <Bike className="w-5 h-5 text-[#231712] stroke-[1.75]" aria-hidden="true" />
                <span className="text-[11px] sm:text-xs font-bold text-[#231712] whitespace-nowrap">
                  صالة وتوصيل
                </span>
              </div>
              <a
                href={whatsappContactUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col items-center gap-1.5 px-1 hover:text-[#15803D] transition-colors"
              >
                <MessageCircle className="w-5 h-5 text-[#15803D] stroke-[1.75]" aria-hidden="true" />
                <span className="text-[11px] sm:text-xs font-bold text-[#231712] whitespace-nowrap">
                  طلب واتساب
                </span>
              </a>
            </div>
          </div>

          {/* Working Hours & Live Open/Closed Strip */}
          <div className="mt-3 mx-2 sm:mx-6 px-4 py-2.5 rounded-xl bg-[#FAF6F0] border border-[#EAE1D6] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-[#5C493E] min-w-0">
              <Clock className="w-4 h-4 text-[#9A6B3B] shrink-0" aria-hidden="true" />
              <span className="truncate">{storeStatus.scheduleLabel}</span>
            </div>
            <span
              className={`font-bold whitespace-nowrap ${
                storeStatus.isAcceptingOrders ? 'text-[#15803D]' : 'text-[#B45309]'
              }`}
            >
              {storeStatus.statusLabel}
            </span>
          </div>

          {!storeStatus.isAcceptingOrders && (
            <div className="mt-2.5 mx-2 sm:mx-6 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-[#92400E] text-center">
              {storeStatus.closedMessage}
            </div>
          )}

          {settings.announcement?.trim() && (
            <div className="mt-2.5 mx-2 sm:mx-6 px-4 py-2.5 rounded-xl bg-white border border-[#EAE1D6] text-xs font-medium text-[#5C493E] text-center">
              {settings.announcement.trim()}
            </div>
          )}
        </div>
      </section>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pb-12 space-y-10">
        {/* Optional Expandable Mobile/Desktop Search Bar */}
        {(searchOpen || searchQuery.trim().length > 0) && (
          <div className="relative max-w-md mx-auto">
            <Search className="w-4 h-4 text-[#786557] absolute right-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث عن مشروب أو معجنات..."
              className="w-full pr-10 pl-10 py-2.5 text-sm bg-white border border-[#EAE1D6] rounded-full focus:outline-none focus:border-[#9A6B3B]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#786557] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* Luxury Circular Photo Categories Strip */}
        <section id="categories" aria-label="أقسام المنيو" className="space-y-4">
          <div
            className="flex items-start gap-4 sm:gap-6 overflow-x-auto py-2 px-1"
            role="tablist"
            aria-label="تصفية حسب القسم"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'all'}
              onClick={() => setSelectedCategory('all')}
              className="group flex flex-col items-center gap-2 shrink-0 cursor-pointer focus-visible:outline-none"
            >
              <div
                className={`w-[68px] h-[68px] sm:w-[78px] sm:h-[78px] rounded-full p-[3px] transition-all duration-200 ${
                  selectedCategory === 'all'
                    ? 'ring-2 ring-[#9A6B3B] ring-offset-2 ring-offset-[#F6F1EA] bg-white shadow-md scale-[1.03]'
                    : 'border border-[#E2D6C8] bg-white group-hover:border-[#9A6B3B]/60'
                }`}
              >
                <div className="w-full h-full rounded-full overflow-hidden bg-white">
                  <img
                    src={BRAND_LOGO_URL}
                    alt="الكل"
                    className="w-full h-full object-cover scale-[1.15]"
                  />
                </div>
              </div>
              <span
                className={`text-xs sm:text-sm whitespace-nowrap ${
                  selectedCategory === 'all'
                    ? 'font-bold text-[#231712]'
                    : 'font-medium text-[#6B5A4E]'
                }`}
              >
                الكل
              </span>
            </button>

            {activeCategories.map((cat) => {
              const isSelected = selectedCategory === cat.id;
              const imgSrc = getCategoryImage(cat.id, cat.imageUrl);
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedCategory(cat.id)}
                  className="group flex flex-col items-center gap-2 shrink-0 cursor-pointer focus-visible:outline-none"
                >
                  <div
                    className={`w-[68px] h-[68px] sm:w-[78px] sm:h-[78px] rounded-full p-[3px] transition-all duration-200 ${
                      isSelected
                        ? 'ring-2 ring-[#9A6B3B] ring-offset-2 ring-offset-[#F6F1EA] bg-white shadow-md scale-[1.03]'
                        : 'border border-[#E2D6C8] bg-white group-hover:border-[#9A6B3B]/60'
                    }`}
                  >
                    <div className="w-full h-full rounded-full overflow-hidden bg-[#EDE5DA]">
                      <img
                        src={imgSrc}
                        alt={cat.nameAr}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                  </div>
                  <span
                    className={`text-xs sm:text-sm whitespace-nowrap ${
                      isSelected
                        ? 'font-bold text-[#231712]'
                        : 'font-medium text-[#6B5A4E]'
                    }`}
                  >
                    {cat.nameAr}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Top 3 Best Sellers Ranked Section (الأكثر شراءً: 1 · 2 · 3) */}
        {!loading &&
          selectedCategory === 'all' &&
          !searchQuery.trim() &&
          topSellingItems.length > 0 && (
            <section aria-label="الأكثر شراءً" className="space-y-4">
              <div className="flex items-center gap-3">
                <h2 className="text-xl sm:text-2xl font-bold text-[#231712] whitespace-nowrap">
                  الأكثر شراءً
                </h2>
                <div className="hidden sm:block h-px w-16 bg-[#D6BE9B]" />
              </div>

              <div className="flex flex-nowrap overflow-x-auto snap-x snap-mandatory gap-3.5 pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {topSellingItems.map((item, index) => {
                  const rank = index + 1;
                  const cartKey = `${item.id}__medium`;
                  const inCart = cartItems.find((c) => c.cartKey === cartKey);
                  const canOrder = item.isAvailable && storeStatus.isAcceptingOrders;

                  return (
                    <article
                      key={item.id}
                      className="w-[66vw] max-w-[250px] shrink-0 snap-start sm:w-auto sm:max-w-none bg-[#FAF6F0] border border-[#EAE1D6] rounded-2xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <div className="relative w-full aspect-[4/3] bg-[#EDE5DA] shrink-0 overflow-hidden">
                        <img
                          src={item.imageUrl}
                          alt={item.nameAr}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <div
                          dir="ltr"
                          className={`absolute top-2.5 right-2.5 px-2.5 h-7 rounded-lg font-mono-num text-xs font-bold flex items-center justify-center shadow-sm ${
                            rank === 1
                              ? 'bg-[#16A34A] text-white ring-2 ring-white/80'
                              : 'bg-[#15803D] text-white'
                          }`}
                        >
                          #{rank}
                        </div>
                      </div>

                      <div className="flex-1 p-3.5 sm:p-4 flex items-center justify-between gap-3 min-w-0">
                        <div className="min-w-0 space-y-1">
                          <div className="text-[11px] text-[#786557] truncate">
                            {categoryNameMap.get(item.categoryId) ?? 'بن سليم'}
                          </div>
                          <h3 className="text-sm sm:text-base font-bold text-[#231712] truncate">
                            {item.nameAr}
                          </h3>
                          <div className="font-mono-num text-xs sm:text-sm font-bold text-[#9A6B3B]">
                            {formatIqd(item.priceIqd, settings.currencyLabel)}
                          </div>
                        </div>

                        <div className="shrink-0">
                          {!canOrder ? (
                            <span className="text-[11px] text-[#8C7A6B]">
                              {!item.isAvailable ? 'غير متوفر' : 'مغلق حالياً'}
                            </span>
                          ) : inCart ? (
                            <div className="flex items-center gap-1 bg-[#231712] text-white rounded-full p-0.5">
                              <button
                                type="button"
                                onClick={() => handleUpdateQuantity(cartKey, 1)}
                                aria-label="زيادة الكمية"
                                className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-white/15 cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                              <span className="font-mono-num text-xs font-bold min-w-[1.1rem] text-center">
                                {inCart.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleUpdateQuantity(cartKey, -1)}
                                aria-label="إنقاص الكمية"
                                className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-white/15 cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleAddToCart(item, 'medium')}
                              aria-label={`إضافة ${item.nameAr} إلى السلة`}
                              className="w-9 h-9 rounded-full bg-[#231712] hover:bg-[#9A6B3B] text-white flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Plus className="w-4 h-4" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

        {/* Menu Header Bar: منيو المقهى + عرض الكل / بحث */}
        <section id="menu" className="space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <h2 className="text-xl sm:text-2xl font-bold text-[#231712] whitespace-nowrap">
                {selectedCategory === 'all'
                  ? 'منيو المقهى'
                  : categoryNameMap.get(selectedCategory) ?? 'منيو المقهى'}
              </h2>
              <div className="hidden sm:block h-px w-20 bg-[#D6BE9B]" />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setMyOrdersOpen(true);
                  if (customerUser?.uid) {
                    void loadCustomerRemoteOrders(customerUser.uid);
                  }
                }}
                className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-[#FAF6F0] border border-[#EAE1D6] hover:border-[#9A6B3B] text-[#231712] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <ClipboardList className="w-3.5 h-3.5 text-[#9A6B3B]" aria-hidden="true" />
                <span>طلباتي</span>
                {mergedCustomerOrders.length > 0 && (
                  <span className="font-mono-num text-[11px] text-[#9A6B3B]">
                    ({mergedCustomerOrders.length})
                  </span>
                )}
              </button>

              <a
                href={whatsappContactUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="مراسلة عبر واتساب"
                title="مراسلة عبر واتساب"
                className="flex w-9 h-9 rounded-full bg-[#15803D] hover:bg-[#166534] text-white items-center justify-center transition-colors"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
              </a>

              <button
                type="button"
                onClick={() => setQrModalOpen(true)}
                aria-label="مشاركة أو تحميل باركود المنيو"
                className="flex w-9 h-9 rounded-full bg-[#FAF6F0] border border-[#EAE1D6] hover:border-[#9A6B3B] items-center justify-center text-[#231712] cursor-pointer"
              >
                <QrCode className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setSearchOpen((v) => !v)}
                aria-label="بحث في القائمة"
                className="flex w-9 h-9 rounded-full bg-[#FAF6F0] border border-[#EAE1D6] hover:border-[#9A6B3B] items-center justify-center text-[#231712] cursor-pointer"
              >
                <Search className="w-4 h-4" />
              </button>

              {selectedCategory !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className="px-4 py-2 bg-[#231712] hover:bg-[#9A6B3B] text-white text-xs font-bold rounded-full transition-colors flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <span>عرض الكل</span>
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Menu Grid: 2 Products per Row */}
          {loading ? (
            <div className="grid grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="bg-[#FAF6F0] border border-[#EAE1D6] rounded-2xl h-64 animate-pulse"
                />
              ))}
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="bg-[#FAF6F0] border border-[#EAE1D6] rounded-2xl p-10 text-center space-y-3">
              <h3 className="text-base font-bold text-[#231712]">
                لا توجد أصناف مطابقة
              </h3>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('all');
                }}
                className="px-5 py-2 bg-[#231712] text-white text-xs font-bold rounded-full cursor-pointer"
              >
                عرض الكل
              </button>
            </div>
          ) : selectedCategory === 'all' && !searchQuery.trim() ? (
            <div className="space-y-10">
              {groupedByCategory.map(({ category, items: catItems }) => (
                <div key={category.id} className="space-y-4">
                  <div className="flex items-center justify-between border-b border-[#E2D6C8] pb-2.5">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={getCategoryImage(category.id, category.imageUrl)}
                        alt={category.nameAr}
                        referrerPolicy="no-referrer"
                        className="w-7 h-7 rounded-full object-cover border border-[#E2D6C8]"
                      />
                      <h3 className="text-base sm:text-lg font-bold text-[#231712]">
                        {category.nameAr}
                      </h3>
                    </div>
                    <span className="font-mono-num text-xs text-[#786557]">
                      {catItems.length}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
                    {catItems.map((item) => (
                      <MenuItemCard
                        key={item.id}
                        item={item}
                        categoryName={category.nameAr}
                        currencyLabel={settings.currencyLabel}
                        cartItems={cartItems}
                        onAddToCart={handleAddToCart}
                        onUpdateQuantity={handleUpdateQuantity}
                        cafeIsOpen={storeStatus.isAcceptingOrders}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
              {filteredItems.map((item) => (
                <MenuItemCard
                  key={item.id}
                  item={item}
                  categoryName={
                    categoryNameMap.get(item.categoryId) ?? 'بن سليم'
                  }
                  currencyLabel={settings.currencyLabel}
                  cartItems={cartItems}
                  onAddToCart={handleAddToCart}
                  onUpdateQuantity={handleUpdateQuantity}
                  cafeIsOpen={storeStatus.isAcceptingOrders}
                />
              ))}
            </div>
          )}
        </section>

        {/* Secondary Luxury Espresso Banner (Matching Bottom Promo Banner in Reference) */}
        <section
          aria-label="قهوة بن سليم المميزة"
          className="rounded-[24px] overflow-hidden bg-gradient-to-l from-[#2A1911] via-[#1E120C] to-[#130B07] text-white shadow-md"
        >
          <div className="grid sm:grid-cols-12 items-center">
            <div className="sm:col-span-7 p-6 sm:p-8 space-y-3">
              <div className="text-xl sm:text-2xl font-bold text-white">
                لحظات أجمل
              </div>
              <div className="text-base sm:text-lg font-semibold text-[#D6BE9B]">
                مع قهوتنا المميزة
              </div>
              <svg
                viewBox="0 0 180 12"
                className="w-32 h-2.5 text-[#C7A67B]"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M4 9C55 2 125 2 176 9"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </svg>
              <div className="pt-2 flex flex-wrap items-center gap-3">
                <a
                  href={whatsappContactUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2 bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold rounded-full transition-colors"
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  <span>مراسلة عبر واتساب</span>
                </a>
                <button
                  type="button"
                  onClick={() => setQrModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-white/10 hover:bg-white/15 text-white text-xs font-medium rounded-full transition-colors cursor-pointer"
                >
                  <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>باركود المنيو</span>
                </button>
              </div>
            </div>

            <div className="sm:col-span-5 h-44 sm:h-52 relative">
              <img
                src="/src/assets/images/cat_hot_coffee_1796652404384.jpg"
                alt="قهوة بن سليم المختصة"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t sm:bg-gradient-to-l from-[#1E120C] via-[#1E120C]/20 to-transparent pointer-events-none"
                aria-hidden="true"
              />
            </div>
          </div>
        </section>
      </main>

      {/* Clean Quiet Footer (NO Bottom Navigation Bar) */}
      <footer className="border-t border-[#E2D6C8] bg-[#FAF6F0]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6B5A4E]">
          <div>
            © {new Date().getFullYear()} {settings.cafeName} · {settings.address} · {storeStatus.scheduleLabel}
          </div>
          <div className="flex items-center flex-wrap gap-5">
            <a href="#menu" className="hover:text-[#231712]">
              القائمة
            </a>
            <button
              type="button"
              onClick={() => {
                setMyOrdersOpen(true);
                if (customerUser?.uid) {
                  void loadCustomerRemoteOrders(customerUser.uid);
                }
              }}
              className="hover:text-[#231712] cursor-pointer"
            >
              طلباتي
            </button>
            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              className="hover:text-[#231712] cursor-pointer"
            >
              باركود المنيو
            </button>
            <a
              href={whatsappContactUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#15803D] font-semibold hover:underline inline-flex items-center gap-1"
            >
              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>مراسلة عبر واتساب</span>
            </a>
          </div>
        </div>
      </footer>

      {/* Cart & WhatsApp Order Drawer */}
      <CartDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        cartItems={cartItems}
        settings={settings}
        isAcceptingOrders={storeStatus.isAcceptingOrders}
        closedMessage={storeStatus.closedMessage}
        customerUser={customerUser}
        customerProfile={customerProfile}
        onProfileSaved={(saved) => {
          setCustomerProfile(saved);
          setProfileForm({
            fullName: saved.fullName,
            phone: saved.phone,
            deliveryAddress: saved.deliveryAddress,
          });
        }}
        loyaltyProgressCount={loyaltyProgressCount}
        onCustomerSignIn={handleCustomerSignIn}
        authLoading={authLoading}
        onOrderRecorded={handleOrderRecorded}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onClearCart={() => setCartItems([])}
      />

      {/* Quick Storefront QR Code Modal (Share & Download for Customers) */}
      {qrModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="باركود المنيو الإلكتروني"
        >
          <div className="bg-[#FAF6F0] border border-[#EAE1D6] rounded-2xl max-w-sm w-full p-6 text-center space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#231712]">
                مشاركة وتحميل الباركود
              </h3>
              <button
                type="button"
                onClick={() => setQrModalOpen(false)}
                aria-label="إغلاق"
                className="p-1.5 rounded-lg text-[#6B5A4E] hover:bg-[#EAE1D6] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {qrDataUrl && (
              <div className="p-3 bg-white border border-[#EAE1D6] rounded-xl inline-block">
                <img src={qrDataUrl} alt="باركود المنيو" className="w-48 h-48" />
              </div>
            )}

            <p className="text-xs text-[#5C493E]">
              {`امسح الباركود أو نزّله وشاركه لفتح منيو ${settings.cafeName}.`}
            </p>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={handleShareCustomerQr}
                disabled={!qrDataUrl}
                className="w-full min-h-[44px] px-4 py-2.5 bg-[#231712] hover:bg-[#9A6B3B] text-white text-xs sm:text-sm font-bold rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Share2 className="w-4 h-4" aria-hidden="true" />
                <span>مشاركة الباركود والرابط</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleDownloadCustomerQr}
                  disabled={!qrDataUrl}
                  className="min-h-[42px] px-3 py-2 bg-white border border-[#EAE1D6] hover:border-[#9A6B3B] text-[#231712] text-xs font-semibold rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>تنزيل PNG</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyCustomerLink}
                  className="min-h-[42px] px-3 py-2 bg-white border border-[#EAE1D6] hover:border-[#9A6B3B] text-[#231712] text-xs font-semibold rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {qrCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                      <span>تم النسخ</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>نسخ الرابط</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Customer Sign-in & Account Modal */}
      {accountModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="حساب الزبون"
        >
          <div className="bg-[#FAF6F0] border border-[#EAE1D6] rounded-2xl max-w-sm w-full p-6 space-y-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#231712]">
                {customerUser ? 'حسابي في بن سليم' : 'تسجيل الدخول'}
              </h3>
              <button
                type="button"
                onClick={() => setAccountModalOpen(false)}
                aria-label="إغلاق"
                className="p-1.5 rounded-lg text-[#6B5A4E] hover:bg-[#EAE1D6] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {customerUser ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3 p-3.5 bg-white border border-[#EAE1D6] rounded-xl">
                  {customerUser.photoURL ? (
                    <img
                      src={customerUser.photoURL}
                      alt={customerUser.displayName ?? 'الزبون'}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-full object-cover border border-[#D6BE9B]"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-[#F6F1EA] border border-[#D6BE9B] flex items-center justify-center text-[#9A6B3B]">
                      <UserIcon className="w-5 h-5" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-[#231712] truncate">
                      {customerUser.displayName || 'زبون بن سليم'}
                    </div>
                    {customerUser.email && (
                      <div className="text-xs text-[#6B5A4E] truncate" dir="ltr">
                        {customerUser.email}
                      </div>
                    )}
                  </div>
                </div>

                {isAdminAccount && (
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof window !== 'undefined') {
                        window.localStorage.setItem(ADMIN_SESSION_KEY, '1');
                      }
                      setAccountModalOpen(false);
                      setViewMode('admin');
                    }}
                    className="w-full min-h-[44px] px-4 py-2.5 bg-[#231712] hover:bg-[#9A6B3B] text-white text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Settings className="w-4 h-4" aria-hidden="true" />
                    <span>فتح لوحة تحكم المدير</span>
                  </button>
                )}

                {/* Saved Customer Address & Contact Form */}
                <form
                  onSubmit={handleSaveAccountProfile}
                  className="p-3.5 bg-white border border-[#EAE1D6] rounded-xl space-y-2.5"
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#231712]">
                    <MapPin className="w-3.5 h-3.5 text-[#9A6B3B]" aria-hidden="true" />
                    <span>عنوان التوصيل والهاتف المحفوظ</span>
                  </div>
                  <input
                    type="text"
                    maxLength={80}
                    value={profileForm.fullName}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, fullName: e.target.value })
                    }
                    placeholder="الاسم الكامل"
                    className="w-full px-3 py-2 text-xs bg-[#FAF6F0] border border-[#EAE1D6] rounded-lg focus:outline-none focus:border-[#9A6B3B]"
                  />
                  <input
                    type="tel"
                    dir="ltr"
                    maxLength={25}
                    value={profileForm.phone}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, phone: e.target.value })
                    }
                    placeholder="رقم الهاتف (0770...)"
                    className="w-full px-3 py-2 text-xs text-right bg-[#FAF6F0] border border-[#EAE1D6] rounded-lg focus:outline-none focus:border-[#9A6B3B]"
                  />
                  <input
                    type="text"
                    maxLength={200}
                    value={profileForm.deliveryAddress}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        deliveryAddress: e.target.value,
                      })
                    }
                    placeholder="عنوان التوصيل وأقرب نقطة دالة"
                    className="w-full px-3 py-2 text-xs bg-[#FAF6F0] border border-[#EAE1D6] rounded-lg focus:outline-none focus:border-[#9A6B3B]"
                  />
                  {profileSavedMsg && (
                    <p className="text-[11px] font-semibold text-[#15803D]">
                      {profileSavedMsg}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="w-full py-2 bg-[#FAF6F0] hover:bg-[#EAE1D6] border border-[#E2D6C8] text-[#231712] text-xs font-bold rounded-lg transition-colors cursor-pointer"
                  >
                    {savingProfile ? 'جاري الحفظ...' : 'حفظ بيانات التوصيل'}
                  </button>
                </form>

                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => void handleCustomerSignOut()}
                  className="w-full min-h-[42px] px-4 py-2 bg-white border border-[#EAE1D6] hover:border-red-300 text-red-700 text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  <span>تسجيل الخروج</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4 text-center">
                <p className="text-xs text-[#5C493E] leading-relaxed">
                  سجّل دخولك عبر حساب Google لحفظ اسمك تلقائياً عند الطلب ومتابعة طلباتك الأخيرة بسهولة.
                </p>

                {authError && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 text-right">
                    {authError}
                  </div>
                )}

                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => void handleCustomerSignIn()}
                  className="w-full min-h-[46px] px-4 py-2.5 bg-[#231712] hover:bg-[#9A6B3B] disabled:opacity-60 text-white text-sm font-bold rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {authLoading ? 'جاري تسجيل الدخول...' : 'الدخول عبر Google'}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* My Orders & Loyalty Modal */}
      {myOrdersOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="طلباتي"
        >
          <div className="bg-[#FAF6F0] border border-[#EAE1D6] rounded-2xl max-w-md w-full max-h-[88vh] flex flex-col shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EAE1D6] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ClipboardList className="w-5 h-5 text-[#9A6B3B]" aria-hidden="true" />
                <h3 className="text-base font-bold text-[#231712]">طلباتي</h3>
              </div>
              <button
                type="button"
                onClick={() => setMyOrdersOpen(false)}
                aria-label="إغلاق"
                className="p-1.5 rounded-lg text-[#6B5A4E] hover:bg-[#EAE1D6] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {settings.loyaltyEnabled && (settings.loyaltyDiscountIqd ?? 0) > 0 && (() => {
                const required = Math.max(1, settings.loyaltyOrdersRequired ?? 5);
                const discount = settings.loyaltyDiscountIqd ?? 0;
                const progress = Math.min(required, loyaltyProgressCount);
                const unlocked = loyaltyProgressCount >= required;
                const pct = Math.round((progress / required) * 100);
                return (
                  <div
                    className={`p-4 rounded-xl border space-y-2.5 ${
                      unlocked
                        ? 'bg-emerald-50 border-emerald-200'
                        : 'bg-white border-[#EAE1D6]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#231712]">
                        <Gift
                          className={`w-4 h-4 ${unlocked ? 'text-[#15803D]' : 'text-[#9A6B3B]'}`}
                          aria-hidden="true"
                        />
                        <span>
                          فعالية الولاء · كل {required} طلبات خصم{' '}
                          {formatIqd(discount, settings.currencyLabel)}
                        </span>
                      </div>
                      <span className="font-mono-num text-xs font-bold text-[#9A6B3B]">
                        {progress}/{required}
                      </span>
                    </div>

                    <div className="h-2 w-full bg-[#EDE5DA] rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          unlocked ? 'bg-[#15803D]' : 'bg-[#9A6B3B]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <p className="text-xs text-[#5C493E]">
                      {unlocked ? (
                        <span className="font-bold text-[#15803D]">
                          مبروك! خصم {formatIqd(discount, settings.currencyLabel)} جاهز وسيُطبّق تلقائياً في طلبك القادم.
                        </span>
                      ) : (
                        <span>
                          متبقي <strong className="font-mono-num">{required - progress}</strong> طلبات مكتملة للحصول على خصم{' '}
                          <strong className="font-mono-num">
                            {formatIqd(discount, settings.currencyLabel)}
                          </strong>{' '}
                          على الطلب رقم {required + 1}.
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-[#786557]">
                      تُحتسب الطلبات المكتملة فقط ضمن نقاط الولاء بعد تأكيدها من الإدارة.
                    </p>
                  </div>
                );
              })()}

              {loadingOrders ? (
                <div className="py-8 text-center text-xs text-[#786557]">
                  جاري تحميل سجل طلباتك...
                </div>
              ) : mergedCustomerOrders.length === 0 ? (
                <div className="bg-white border border-[#EAE1D6] rounded-xl p-8 text-center space-y-3">
                  <ClipboardList className="w-10 h-10 text-[#D6BE9B] mx-auto stroke-[1.5]" />
                  <p className="text-sm font-bold text-[#231712]">
                    لم تقم بأي طلبات بعد
                  </p>
                  <p className="text-xs text-[#6B5A4E]">
                    اختر مشروباتك ومعجناتك من المنيو وستظهر جميع طلباتك هنا تلقائياً.
                  </p>
                  <button
                    type="button"
                    onClick={() => setMyOrdersOpen(false)}
                    className="px-5 py-2 bg-[#231712] hover:bg-[#9A6B3B] text-white text-xs font-bold rounded-full cursor-pointer"
                  >
                    تصفح المنيو
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {mergedCustomerOrders.map((ord) => (
                    <div
                      key={ord.orderNumber}
                      className="p-4 bg-white border border-[#EAE1D6] rounded-xl space-y-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#F3ECE2]">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-num font-bold text-[#231712]">
                            #{ord.orderNumber}
                          </span>
                          <span className="text-[#786557]">·</span>
                          <span className="text-[#5C493E]">
                            {ord.orderType === 'dine_in' ? 'صالة' : 'توصيل'}
                          </span>
                        </div>
                        <span className="font-semibold text-[#9A6B3B]">
                          {CUSTOMER_ORDER_STATUS_LABEL[ord.status ?? 'new']}
                        </span>
                      </div>

                      {ord.itemsSummary && (
                        <pre className="text-[11px] text-[#5C493E] whitespace-pre-wrap font-sans leading-relaxed">
                          {ord.itemsSummary}
                        </pre>
                      )}

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <div className="space-y-0.5">
                          <div className="font-mono-num text-sm font-bold text-[#231712]">
                            {formatIqd(ord.totalIqd, settings.currencyLabel)}
                          </div>
                          {(ord.discountIqd ?? 0) > 0 && (
                            <div className="text-[11px] font-medium text-[#15803D]">
                              شمل خصم {formatIqd(ord.discountIqd ?? 0, settings.currencyLabel)}
                            </div>
                          )}
                        </div>

                        {ord.whatsappUrl && (
                          <a
                            href={ord.whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 bg-[#15803D] hover:bg-[#166534] text-white text-[11px] font-bold rounded-lg inline-flex items-center gap-1"
                          >
                            <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>واتساب</span>
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StorefrontApp />
    </ErrorBoundary>
  );
}
