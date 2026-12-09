export interface CafeSettings {
  cafeName: string;
  cafeSubtitle: string;
  whatsappNumber: string;
  currencyLabel: string;
  deliveryFee: number;
  minOrderAmount: number;
  deliveryEnabled?: boolean;
  isOpen: boolean;
  autoWorkingHours?: boolean;
  openTime?: string;
  closeTime?: string;
  workingHours: string;
  address: string;
  announcement?: string;
  loyaltyEnabled?: boolean;
  loyaltyOrdersRequired?: number;
  loyaltyDiscountIqd?: number;
  updatedAt?: unknown;
}

export interface Category {
  id: string;
  nameAr: string;
  nameEn?: string;
  imageUrl?: string;
  sortOrder: number;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MenuItem {
  id: string;
  categoryId: string;
  nameAr: string;
  nameEn?: string;
  descriptionAr: string;
  priceIqd: number;
  largePriceIqd: number;
  imageUrl: string;
  isAvailable: boolean;
  isVisible: boolean;
  isFeatured: boolean;
  sortOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ItemSize = 'medium' | 'large';

export interface CartItem {
  cartKey: string;
  item: MenuItem;
  size: ItemSize;
  unitPriceIqd: number;
  quantity: number;
  note?: string;
}

export type OrderType = 'delivery' | 'pickup' | 'dine_in';
export type OrderStatus = 'new' | 'preparing' | 'completed' | 'cancelled';

export interface OrderRecord {
  id: string;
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
  status: OrderStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminUserRecord {
  id: string;
  email: string;
  displayName?: string;
  createdAt?: unknown;
}

export interface CustomerSavedOrder {
  orderNumber: string;
  totalIqd: number;
  discountIqd?: number;
  orderType: OrderType;
  addressOrTable: string;
  itemsSummary?: string;
  itemsCount: number;
  status?: OrderStatus;
  createdAtIso: string;
  whatsappUrl: string;
}

export interface CustomerProfile {
  uid: string;
  fullName: string;
  phone: string;
  deliveryAddress: string;
  updatedAt?: unknown;
}

export const FIELD_LIMITS = {
  cafeNameMax: 100,
  cafeSubtitleMax: 120,
  whatsappPattern: /^[0-9]{8,16}$/,
  currencyLabelMax: 20,
  workingHoursMax: 100,
  addressMax: 160,
  announcementMax: 160,
  categoryNameArMax: 60,
  categoryNameEnMax: 60,
  itemNameArMax: 100,
  itemNameEnMax: 100,
  itemDescArMax: 300,
  imageUrlMax: 80000,
  customerNameMax: 80,
  customerPhoneMax: 25,
  addressOrTableMax: 200,
  orderNotesMax: 250,
  itemsSummaryMax: 1500,
  idPattern: /^[a-zA-Z0-9_\-]+$/,
} as const;
