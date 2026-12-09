import { FormEvent, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Check,
  Clock,
  Copy,
  LogIn,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { formatIqd } from '../data/defaultMenu';
import { saveCustomerProfile, submitOrderRecord } from '../services/menuService';
import {
  CafeSettings,
  CartItem,
  CustomerProfile,
  CustomerSavedOrder,
  OrderType,
} from '../types';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cartItems: CartItem[];
  settings: CafeSettings;
  isAcceptingOrders?: boolean;
  closedMessage?: string;
  customerUser?: User | null;
  customerProfile?: CustomerProfile | null;
  onProfileSaved?: (profile: CustomerProfile) => void;
  loyaltyProgressCount?: number;
  onCustomerSignIn?: () => Promise<void>;
  authLoading?: boolean;
  onOrderRecorded?: (order: CustomerSavedOrder) => void;
  onUpdateQuantity: (cartKey: string, delta: number) => void;
  onRemoveItem: (cartKey: string) => void;
  onClearCart: () => void;
}

interface ConfirmedReceipt {
  orderNumber: string;
  whatsappUrl: string;
  formattedMessage: string;
  totalIqd: number;
}

export function CartDrawer({
  isOpen,
  onClose,
  cartItems,
  settings,
  isAcceptingOrders,
  closedMessage,
  customerUser,
  customerProfile,
  onProfileSaved,
  loyaltyProgressCount = 0,
  onCustomerSignIn,
  authLoading = false,
  onOrderRecorded,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
}: CartDrawerProps) {
  const [customerName, setCustomerName] = useState(
    () => customerProfile?.fullName || customerUser?.displayName?.trim() || ''
  );
  const [customerPhone, setCustomerPhone] = useState(
    () => customerProfile?.phone || ''
  );
  const [orderType, setOrderType] = useState<OrderType>('dine_in');
  const [deliveryAddress, setDeliveryAddress] = useState(
    () => customerProfile?.deliveryAddress || ''
  );
  const [tableNumber, setTableNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ConfirmedReceipt | null>(null);
  const [copied, setCopied] = useState(false);

  const deliveryEnabled = settings.deliveryEnabled !== false;
  const storeOpen = isAcceptingOrders ?? settings.isOpen;
  const effectiveClosedMsg =
    closedMessage || 'المقهى مغلق حالياً ولا يستقبل طلبات جديدة.';

  useEffect(() => {
    const preferredName =
      customerProfile?.fullName?.trim() || customerUser?.displayName?.trim() || '';
    if (preferredName && !customerName.trim()) {
      setCustomerName(preferredName);
    }
    if (customerProfile?.phone?.trim() && !customerPhone.trim()) {
      setCustomerPhone(customerProfile.phone.trim());
    }
    if (customerProfile?.deliveryAddress?.trim() && !deliveryAddress.trim()) {
      setDeliveryAddress(customerProfile.deliveryAddress.trim());
    }
  }, [
    customerUser?.displayName,
    customerProfile?.fullName,
    customerProfile?.phone,
    customerProfile?.deliveryAddress,
    customerName,
    customerPhone,
    deliveryAddress,
  ]);

  useEffect(() => {
    if (!deliveryEnabled && orderType === 'delivery') {
      setOrderType('dine_in');
    }
  }, [deliveryEnabled, orderType]);

  if (!isOpen) return null;

  const subtotalIqd = cartItems.reduce(
    (sum, entry) => sum + entry.unitPriceIqd * entry.quantity,
    0
  );
  const itemsCount = cartItems.reduce((sum, entry) => sum + entry.quantity, 0);
  const deliveryFeeIqd =
    orderType === 'delivery' && deliveryEnabled && cartItems.length > 0
      ? settings.deliveryFee
      : 0;

  const loyaltyRequired = Math.max(1, settings.loyaltyOrdersRequired ?? 5);
  const maxLoyaltyDiscount = Math.max(0, settings.loyaltyDiscountIqd ?? 0);
  const loyaltyActive = Boolean(settings.loyaltyEnabled) && maxLoyaltyDiscount > 0;
  const loyaltyEligible = loyaltyActive && loyaltyProgressCount >= loyaltyRequired;
  const discountIqd =
    loyaltyEligible && cartItems.length > 0
      ? Math.min(maxLoyaltyDiscount, subtotalIqd)
      : 0;

  const totalIqd = Math.max(0, subtotalIqd - discountIqd) + deliveryFeeIqd;

  const belowMinimum =
    orderType === 'delivery' &&
    deliveryEnabled &&
    settings.minOrderAmount > 0 &&
    subtotalIqd < settings.minOrderAmount;

  const orderTypeLabel: Record<OrderType, string> = {
    delivery: 'توصيل',
    pickup: 'استلام من المقهى',
    dine_in: 'صالة (داخل المقهى)',
  };

  async function handleCheckout(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (cartItems.length === 0) return;
    if (!customerUser) {
      setErrorMsg('يرجى تسجيل الدخول بحساب Google أولاً لحفظ بياناتك وإتمام الطلب.');
      return;
    }
    if (!storeOpen) {
      setErrorMsg(effectiveClosedMsg);
      return;
    }
    if (orderType === 'delivery' && !deliveryEnabled) {
      setErrorMsg('خدمة التوصيل متوقفة حالياً، يرجى اختيار صالة داخل المقهى.');
      return;
    }
    if (!customerName.trim()) {
      setErrorMsg('يرجى كتابة الاسم.');
      return;
    }
    if (orderType === 'delivery' && customerPhone.trim().length < 6) {
      setErrorMsg('يرجى إدخال رقم هاتف صحيح للتواصل مع التوصيل.');
      return;
    }
    if (orderType === 'delivery' && !deliveryAddress.trim()) {
      setErrorMsg('يرجى كتابة عنوان التوصيل أو أقرب نقطة دالة.');
      return;
    }
    if (orderType === 'dine_in' && !tableNumber.trim()) {
      setErrorMsg('يرجى إدخال رقم الطاولة.');
      return;
    }
    if (belowMinimum) {
      setErrorMsg(
        `الحد الأدنى لطلبات التوصيل هو ${formatIqd(
          settings.minOrderAmount,
          settings.currencyLabel
        )}.`
      );
      return;
    }

    setSubmitting(true);

    const randomCode = Math.floor(1000 + Math.random() * 9000);
    const orderNumber = `BS_${randomCode}`;

    const itemsLines = cartItems.map((entry, idx) => {
      const sizeText =
        entry.item.largePriceIqd > 0
          ? entry.size === 'large'
            ? ' (كبير)'
            : ' (وسط)'
          : '';
      const lineTotal = formatIqd(
        entry.unitPriceIqd * entry.quantity,
        settings.currencyLabel
      );
      return `${idx + 1}. ${entry.item.nameAr}${sizeText} × ${entry.quantity} — ${lineTotal}`;
    });

    const itemsSummary = itemsLines.join('\n').slice(0, 1450);

    const activeAddressOrTable =
      orderType === 'delivery'
        ? deliveryAddress.trim()
        : orderType === 'dine_in'
          ? tableNumber.trim()
          : 'استلام من الفرع';

    const locationLabel =
      orderType === 'delivery'
        ? `العنوان: ${activeAddressOrTable}`
        : orderType === 'dine_in'
          ? `رقم الطاولة: ${activeAddressOrTable}`
          : 'استلام مباشر من الفرع';

    const messageParts = [
      `طلب جديد من منيو *${settings.cafeName}*`,
      `رقم الطلب: #${orderNumber}`,
      `----------------`,
      `*الطلبات:*`,
      ...itemsLines,
      `----------------`,
      `المجموع الفرعي: ${formatIqd(subtotalIqd, settings.currencyLabel)}`,
      ...(orderType === 'delivery'
        ? [`أجرة التوصيل: ${formatIqd(deliveryFeeIqd, settings.currencyLabel)}`]
        : []),
      ...(discountIqd > 0
        ? [
            `خصم فعالية الولاء (مكافأة الطلب رقم ${loyaltyRequired + 1}): -${formatIqd(
              discountIqd,
              settings.currencyLabel
            )}`,
          ]
        : []),
      `*الإجمالي النهائي: ${formatIqd(totalIqd, settings.currencyLabel)}*`,
      `----------------`,
      `الاسم: ${customerName.trim()}`,
      ...(orderType === 'delivery' && customerPhone.trim()
        ? [`الهاتف: ${customerPhone.trim()}`]
        : []),
      `نوع الطلب: ${orderTypeLabel[orderType]}`,
      locationLabel,
      ...(notes.trim() ? [`ملاحظات: ${notes.trim()}`] : []),
    ];

    const formattedMessage = messageParts.join('\n');
    const cleanPhone = settings.whatsappNumber.replace(/\D/g, '');
    const whatsappUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(
      formattedMessage
    )}`;

    try {
      await submitOrderRecord({
        orderNumber,
        customerUid: customerUser?.uid ?? '',
        customerName: customerName.trim(),
        customerPhone: orderType === 'delivery' ? customerPhone.trim() : '',
        orderType,
        addressOrTable: activeAddressOrTable,
        notes: notes.trim(),
        itemsSummary,
        itemsCount,
        subtotalIqd,
        deliveryFeeIqd,
        discountIqd,
        totalIqd,
      });

      if (customerUser?.uid) {
        const nextFullName = customerName.trim() || customerProfile?.fullName || '';
        const nextPhone =
          orderType === 'delivery' && customerPhone.trim()
            ? customerPhone.trim()
            : customerProfile?.phone || '';
        const nextAddress =
          orderType === 'delivery' && deliveryAddress.trim()
            ? deliveryAddress.trim()
            : customerProfile?.deliveryAddress || '';

        try {
          const saved = await saveCustomerProfile({
            uid: customerUser.uid,
            fullName: nextFullName,
            phone: nextPhone,
            deliveryAddress: nextAddress,
          });
          onProfileSaved?.(saved);
        } catch {
          // Profile saving should never block confirmed checkout
        }
      }

      setReceipt({
        orderNumber,
        whatsappUrl,
        formattedMessage,
        totalIqd,
      });
      onOrderRecorded?.({
        orderNumber,
        totalIqd,
        discountIqd,
        orderType,
        addressOrTable: activeAddressOrTable,
        itemsSummary,
        itemsCount,
        status: 'new',
        createdAtIso: new Date().toISOString(),
        whatsappUrl,
      });
      onClearCart();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? 'تعذر حفظ الطلب في السجل، يرجى المحاولة مرة أخرى.'
          : 'حدث خطأ أثناء تأكيد الطلب.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopyText() {
    if (!receipt) return;
    try {
      await navigator.clipboard.writeText(receipt.formattedMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  function handleStartNewOrder() {
    setReceipt(null);
    setErrorMsg(null);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="سلة الطلبات"
    >
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside className="relative z-10 w-full max-w-md bg-white h-full flex flex-col border-r border-[#E7E5E4] shadow-2xl">
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-[#E7E5E4] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#9A5B25]" aria-hidden="true" />
            <h2 className="text-lg font-bold text-[#1C1917]">
              {receipt ? 'تم تجهيز طلبك' : 'سلة الطلبات'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق السلة"
            className="w-10 h-10 flex items-center justify-center rounded-lg text-[#57534E] hover:bg-[#F5F5F4] hover:text-[#1C1917] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Receipt View */}
        {receipt ? (
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            <div className="p-5 bg-[#FAF9F7] border border-[#E7E5E4] rounded-xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#78716C]">رقم الطلب المرجعي</span>
                <span className="font-mono-num text-sm font-semibold text-[#1C1917]">
                  #{receipt.orderNumber}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#78716C]">المبلغ الإجمالي</span>
                <span className="font-mono-num text-base font-bold text-[#9A5B25]">
                  {formatIqd(receipt.totalIqd, settings.currencyLabel)}
                </span>
              </div>
              <p className="text-xs text-[#57534E] leading-relaxed pt-2 border-t border-[#E7E5E4]">
                تم تسجيل طلبك بنجاح. اضغط على الزر أدناه لإرسال تفاصيل الطلب مباشرة إلى واتساب مقهى {settings.cafeName}.
              </p>
            </div>

            <div className="space-y-3">
              <a
                href={receipt.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[48px] px-5 py-3 bg-[#15803D] hover:bg-[#166534] text-white text-sm font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-5 h-5" aria-hidden="true" />
                <span>فتح واتساب وإرسال الطلب الآن</span>
              </a>

              <button
                type="button"
                onClick={handleCopyText}
                className="w-full min-h-[44px] px-4 py-2.5 bg-white border border-[#E7E5E4] hover:bg-[#FAF9F7] text-[#1C1917] text-sm font-medium rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-[#15803D]" />
                    <span>تم نسخ تفاصيل الطلب</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-[#57534E]" />
                    <span>نسخ نص الطلب</span>
                  </>
                )}
              </button>
            </div>

            <div className="bg-[#FAF9F7] border border-[#E7E5E4] rounded-xl p-4">
              <p className="text-xs font-semibold text-[#57534E] mb-2">
                معاينة رسالة الواتساب:
              </p>
              <pre className="text-xs text-[#1C1917] whitespace-pre-wrap font-sans leading-relaxed">
                {receipt.formattedMessage}
              </pre>
            </div>

            <button
              type="button"
              onClick={handleStartNewOrder}
              className="w-full py-2.5 text-sm font-medium text-[#57534E] hover:text-[#1C1917] cursor-pointer"
            >
              العودة إلى المنيو
            </button>
          </div>
        ) : cartItems.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <ShoppingBag className="w-12 h-12 text-[#D6D3D1] mb-4 stroke-[1.25]" />
            <h3 className="text-base font-bold text-[#1C1917] mb-1">
              سلة الطلبات فارغة
            </h3>
            <p className="text-sm text-[#78716C] mb-6">
              اختر مشروباتك ومعجناتك المفضلة من المنيو لإضافتها هنا.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 bg-[#1C1917] text-white text-sm font-medium rounded-lg hover:bg-[#9A5B25] transition-colors cursor-pointer"
            >
              تصفح المنيو
            </button>
          </div>
        ) : (
          <form onSubmit={handleCheckout} className="flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Items List */}
              <div className="divide-y divide-[#F5F5F4]">
                {cartItems.map((entry) => (
                  <div
                    key={entry.cartKey}
                    className="py-3.5 first:pt-0 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-bold text-[#1C1917] truncate">
                          {entry.item.nameAr}
                        </h4>
                        {entry.item.largePriceIqd > 0 && (
                          <span className="text-xs text-[#78716C] shrink-0">
                            · {entry.size === 'large' ? 'كبير' : 'وسط'}
                          </span>
                        )}
                      </div>
                      <div className="font-mono-num text-xs text-[#57534E]">
                        {formatIqd(
                          entry.unitPriceIqd * entry.quantity,
                          settings.currencyLabel
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(entry.cartKey, 1)}
                        aria-label="زيادة الكمية"
                        className="w-8 h-8 flex items-center justify-center rounded-md border border-[#E7E5E4] text-[#1C1917] hover:bg-[#F5F5F4] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-mono-num text-xs font-semibold w-6 text-center">
                        {entry.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(entry.cartKey, -1)}
                        aria-label="إنقاص الكمية"
                        className="w-8 h-8 flex items-center justify-center rounded-md border border-[#E7E5E4] text-[#1C1917] hover:bg-[#F5F5F4] cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(entry.cartKey)}
                        aria-label="حذف الصنف"
                        className="w-8 h-8 flex items-center justify-center rounded-md text-[#78716C] hover:text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Order Type Segmented Control: صالة أو توصيل */}
              <div className="space-y-2 pt-2 border-t border-[#E7E5E4]">
                <label className="block text-xs font-semibold text-[#57534E]">
                  نوع الطلب
                </label>
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#F5F5F4] rounded-lg border border-[#E7E5E4]">
                  {(
                    [
                      { id: 'dine_in', label: 'صالة (داخل المقهى)' },
                      {
                        id: 'delivery',
                        label: deliveryEnabled ? 'توصيل' : 'توصيل (متوقف)',
                      },
                    ] as const
                  ).map((opt) => {
                    const isDisabled = opt.id === 'delivery' && !deliveryEnabled;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={isDisabled}
                        onClick={() => {
                          if (!isDisabled) setOrderType(opt.id);
                        }}
                        className={`py-2.5 text-xs font-bold rounded-md transition-colors whitespace-nowrap ${
                          isDisabled
                            ? 'text-[#A8A29E] cursor-not-allowed opacity-70'
                            : orderType === opt.id
                              ? 'bg-[#1C1917] text-white shadow-xs cursor-pointer'
                              : 'text-[#57534E] hover:text-[#1C1917] cursor-pointer'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                {!deliveryEnabled && (
                  <p className="text-[11px] font-medium text-[#B45309]">
                    خدمة التوصيل متوقفة حالياً من الإدارة، الطلب متاح داخل الصالة فقط.
                  </p>
                )}
              </div>

              {/* Mandatory Customer Sign-in / Identity Strip */}
              {customerUser ? (
                <div className="flex items-center justify-between gap-2 px-3 py-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-[#15803D]">
                  <span className="flex items-center gap-1.5 font-semibold truncate">
                    <UserCheck className="w-4 h-4 text-[#15803D] shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      مسجّل باسم: {customerUser.displayName || customerUser.email}
                    </span>
                  </span>
                </div>
              ) : (
                <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl space-y-2.5">
                  <p className="text-xs font-bold text-[#92400E] leading-relaxed">
                    يجب تسجيل الدخول بحساب Google عند الطلب لحفظ بياناتك وسجل طلباتك ونقاط الولاء.
                  </p>
                  {onCustomerSignIn && (
                    <button
                      type="button"
                      disabled={authLoading}
                      onClick={() => void onCustomerSignIn()}
                      className="w-full px-3.5 py-2.5 bg-[#1C1917] hover:bg-[#9A5B25] text-white rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <LogIn className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {authLoading
                          ? 'جاري تسجيل الدخول...'
                          : 'تسجيل الدخول عبر Google للمتابعة'}
                      </span>
                    </button>
                  )}
                </div>
              )}

              {/* Customer Details */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#57534E] mb-1">
                    {orderType === 'dine_in' ? 'الاسم' : 'الاسم الكامل'}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="مثال: علي حسين"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F7] border border-[#E7E5E4] rounded-lg focus:outline-none focus:border-[#9A5B25]"
                  />
                </div>

                {!storeOpen && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs font-semibold text-[#92400E] flex items-center gap-2">
                    <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{effectiveClosedMsg}</span>
                  </div>
                )}

                {orderType === 'delivery' && (
                  <div>
                    <label className="block text-xs font-semibold text-[#57534E] mb-1">
                      رقم الهاتف (واتساب)
                    </label>
                    <input
                      type="tel"
                      required
                      dir="ltr"
                      maxLength={25}
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="0770 000 0000"
                      className="w-full px-3.5 py-2.5 text-sm text-right bg-[#FAF9F7] border border-[#E7E5E4] rounded-lg focus:outline-none focus:border-[#9A5B25]"
                    />
                  </div>
                )}

                {orderType === 'delivery' && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="block text-xs font-semibold text-[#57534E]">
                        العنوان الكامل وأقرب نقطة دالة
                      </label>
                      {customerProfile?.deliveryAddress &&
                        deliveryAddress.trim() === customerProfile.deliveryAddress.trim() && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#15803D]">
                            <MapPin className="w-3 h-3" aria-hidden="true" />
                            <span>عنوانك المحفوظ</span>
                          </span>
                        )}
                    </div>
                    <input
                      type="text"
                      required
                      maxLength={200}
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="المنصور، شارع الأميرات، قرب..."
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F7] border border-[#E7E5E4] rounded-lg focus:outline-none focus:border-[#9A5B25]"
                    />
                    <p className="text-[11px] text-[#78716C]">
                      يتم حفظ رقم الهاتف والعنوان تلقائياً لتسهيل طلباتك القادمة.
                    </p>
                  </div>
                )}

                {orderType === 'dine_in' && (
                  <div>
                    <label className="block text-xs font-semibold text-[#57534E] mb-1">
                      رقم الطاولة
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={200}
                      value={tableNumber}
                      onChange={(e) => setTableNumber(e.target.value)}
                      placeholder="مثال: طاولة رقم 4"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FAF9F7] border border-[#E7E5E4] rounded-lg focus:outline-none focus:border-[#9A5B25]"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#57534E] mb-1">
                    ملاحظات إضافية (اختياري)
                  </label>
                  <textarea
                    rows={2}
                    maxLength={250}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="سكر قليل، حليب شوفان، تسخين الكرواسون..."
                    className="w-full px-3.5 py-2 text-sm bg-[#FAF9F7] border border-[#E7E5E4] rounded-lg focus:outline-none focus:border-[#9A5B25] resize-none"
                  />
                </div>
              </div>

              {errorMsg && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                  {errorMsg}
                </div>
              )}
            </div>

            {/* Footer Totals + Submit */}
            <div className="p-6 border-t border-[#E7E5E4] bg-[#FAF9F7] space-y-3">
              {loyaltyActive && (
                <div
                  className={`px-3.5 py-2.5 rounded-xl border text-xs font-medium ${
                    loyaltyEligible
                      ? 'bg-emerald-50 border-emerald-200 text-[#15803D]'
                      : 'bg-white border-[#E7E5E4] text-[#57534E]'
                  }`}
                >
                  {loyaltyEligible ? (
                    <span>
                      مبروك! تم تفعيل خصم الطلب رقم {loyaltyRequired + 1} بقيمة{' '}
                      <strong className="font-mono-num">
                        {formatIqd(discountIqd, settings.currencyLabel)}
                      </strong>
                    </span>
                  ) : (
                    <span>
                      فعالية الولاء: <strong className="font-mono-num">{loyaltyProgressCount}/{loyaltyRequired}</strong> — متبقي{' '}
                      <strong className="font-mono-num">{loyaltyRequired - loyaltyProgressCount}</strong> للحصول على خصم{' '}
                      <strong className="font-mono-num">
                        {formatIqd(maxLoyaltyDiscount, settings.currencyLabel)}
                      </strong>
                    </span>
                  )}
                </div>
              )}

              <div className="space-y-1.5 text-sm">
                <div className="flex items-center justify-between text-[#57534E]">
                  <span>المجموع الفرعي ({itemsCount})</span>
                  <span className="font-mono-num">
                    {formatIqd(subtotalIqd, settings.currencyLabel)}
                  </span>
                </div>
                {orderType === 'delivery' && (
                  <div className="flex items-center justify-between text-[#57534E]">
                    <span>أجرة التوصيل</span>
                    <span className="font-mono-num">
                      {formatIqd(deliveryFeeIqd, settings.currencyLabel)}
                    </span>
                  </div>
                )}
                {discountIqd > 0 && (
                  <div className="space-y-0.5">
                    <div className="flex items-center justify-between text-[#15803D] font-semibold">
                      <span>خصم فعالية الولاء</span>
                      <span className="font-mono-num">
                        -{formatIqd(discountIqd, settings.currencyLabel)}
                      </span>
                    </div>
                    {orderType === 'delivery' && (
                      <p className="text-[11px] text-[#78716C]">
                        يُطبّق الخصم على قيمة الأصناف فقط ولا يشمل أجرة التوصيل.
                      </p>
                    )}
                  </div>
                )}
                <div className="flex items-center justify-between text-base font-bold text-[#1C1917] pt-2 border-t border-[#E7E5E4]">
                  <span>الإجمالي</span>
                  <span className="font-mono-num text-[#9A5B25]">
                    {formatIqd(totalIqd, settings.currencyLabel)}
                  </span>
                </div>
              </div>

              {belowMinimum && (
                <p className="text-xs text-[#B45309]">
                  الحد الأدنى للتوصيل:{' '}
                  {formatIqd(settings.minOrderAmount, settings.currencyLabel)}
                </p>
              )}

              {!customerUser && onCustomerSignIn ? (
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => void onCustomerSignIn()}
                  className="w-full min-h-[48px] px-5 py-3 bg-[#9A5B25] hover:bg-[#7C471B] text-white text-sm font-bold rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {authLoading
                      ? 'جاري تسجيل الدخول...'
                      : 'سجّل الدخول عبر Google لإتمام الطلب'}
                  </span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={submitting || !storeOpen || belowMinimum || !customerUser}
                  className="w-full min-h-[48px] px-5 py-3 bg-[#1C1917] hover:bg-[#9A5B25] disabled:bg-[#D6D3D1] disabled:text-[#78716C] text-white text-sm font-bold rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {submitting
                      ? 'جاري تجهيز الطلب...'
                      : !storeOpen
                        ? 'المقهى مغلق حالياً'
                        : 'تأكيد وإرسال الطلب عبر واتساب'}
                  </span>
                </button>
              )}
            </div>
          </form>
        )}
      </aside>
    </div>
  );
}
