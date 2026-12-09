import { CafeSettings, Category, MenuItem } from '../types';

export const BRAND_LOGO_URL =
  '/assets/aistudio/Screenshot_________________Instagram_5f7e0c00.jpg';

export const HERO_BANNER_URL =
  '/src/assets/images/hero_coffee_corner_1796652403076.jpg';

const IMG = {
  hotCoffee: '/src/assets/images/cat_hot_coffee_1796652404384.jpg',
  icedCoffee: '/src/assets/images/cat_iced_coffee_1796652402992.jpg',
  specialtyBrew: '/src/assets/images/cat_specialty_brew_1796652403673.jpg',
  pastries: '/src/assets/images/cat_pastries_croissant_1796652404200.jpg',
  sweets: '/src/assets/images/cat_sweets_cake_1796652404710.jpg',
  frappe: '/src/assets/images/cat_frappe_1796653373051.jpg',
  mojito: '/src/assets/images/cat_mojito_1796653371453.jpg',
  milkshake: '/src/assets/images/cat_milkshake_1796653371686.jpg',
  smoothieJuice: '/src/assets/images/cat_smoothie_juice_1796653378560.jpg',
  sandwiches: '/src/assets/images/cat_sandwiches_1796653371740.jpg',
  iceCream: '/src/assets/images/cat_ice_cream_1796653373055.jpg',
  icedTea: '/src/assets/images/cat_iced_tea_1796681119143.jpg',
  water: '/src/assets/images/cat_water_1796681111198.jpg',
  teaKarak: '/src/assets/images/cat_tea_karak_1796681111786.jpg',
  turkishCoffee: '/src/assets/images/cat_turkish_coffee_1796681111905.jpg',
  cookies: '/src/assets/images/cat_cookies_1796681112446.jpg',
  freshJuice: '/src/assets/images/cat_fresh_juice_1796681112416.jpg',
};

export const CURATED_IMAGES = [
  { label: 'قهوة باردة / لاتيه', url: IMG.icedCoffee },
  { label: 'ايس تي (خوخ / ليمون)', url: IMG.icedTea },
  { label: 'فراب', url: IMG.frappe },
  { label: 'قهوة ساخنة / كابتشينو', url: IMG.hotCoffee },
  { label: 'قهوة تركية', url: IMG.turkishCoffee },
  { label: 'شاي / شاي كرك', url: IMG.teaKarak },
  { label: 'اسبريسو / قهوة مختصة', url: IMG.specialtyBrew },
  { label: 'موهيتو منعش', url: IMG.mojito },
  { label: 'ميلك شيك', url: IMG.milkshake },
  { label: 'سموذي', url: IMG.smoothieJuice },
  { label: 'عصائر طبيعية', url: IMG.freshJuice },
  { label: 'ساندوچ', url: IMG.sandwiches },
  { label: 'كوكيز محشي', url: IMG.cookies },
  { label: 'كيك وحلويات', url: IMG.sweets },
  { label: 'كرواسون ومعجنات', url: IMG.pastries },
  { label: 'ماء', url: IMG.water },
  { label: 'ايس كريم', url: IMG.iceCream },
];

export const DEFAULT_SETTINGS: CafeSettings = {
  cafeName: 'BIN SALEEM coffee corner',
  cafeSubtitle: 'بن سليم — ركن القهوة والمعجنات',
  whatsappNumber: '9647700000000',
  currencyLabel: 'د.ع',
  deliveryFee: 3000,
  minOrderAmount: 5000,
  deliveryEnabled: true,
  isOpen: true,
  autoWorkingHours: false,
  openTime: '08:00',
  closeTime: '00:00',
  workingHours: 'يومياً 8:00 صباحاً – 12:00 منتصف الليل',
  address: 'بغداد، العراق',
  announcement: '',
  loyaltyEnabled: true,
  loyaltyOrdersRequired: 5,
  loyaltyDiscountIqd: 2000,
};

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cold_drinks', nameAr: 'المشروبات الباردة', nameEn: 'Cold Drinks', imageUrl: IMG.icedCoffee, sortOrder: 1, isActive: true },
  { id: 'iced_tea', nameAr: 'ايس تي', nameEn: 'Iced Tea', imageUrl: IMG.icedTea, sortOrder: 2, isActive: true },
  { id: 'frappe', nameAr: 'الفراب', nameEn: 'Frappe', imageUrl: IMG.frappe, sortOrder: 3, isActive: true },
  { id: 'hot_drinks', nameAr: 'المشروبات الساخنة', nameEn: 'Hot Drinks', imageUrl: IMG.hotCoffee, sortOrder: 4, isActive: true },
  { id: 'espresso', nameAr: 'اسبريسو', nameEn: 'Espresso', imageUrl: IMG.specialtyBrew, sortOrder: 5, isActive: true },
  { id: 'mojito', nameAr: 'موهيتو', nameEn: 'Mojito', imageUrl: IMG.mojito, sortOrder: 6, isActive: true },
  { id: 'milkshake', nameAr: 'ميلك شيك', nameEn: 'Milkshake', imageUrl: IMG.milkshake, sortOrder: 7, isActive: true },
  { id: 'smoothie', nameAr: 'السموذي', nameEn: 'Smoothie', imageUrl: IMG.smoothieJuice, sortOrder: 8, isActive: true },
  { id: 'fresh_juice', nameAr: 'العصائر الطبيعي', nameEn: 'Fresh Juice', imageUrl: IMG.freshJuice, sortOrder: 9, isActive: true },
  { id: 'sandwiches', nameAr: 'الساندوچ', nameEn: 'Sandwiches', imageUrl: IMG.sandwiches, sortOrder: 10, isActive: true },
  { id: 'cakes', nameAr: 'كيك', nameEn: 'Cakes & Bakery', imageUrl: IMG.sweets, sortOrder: 11, isActive: true },
  { id: 'water', nameAr: 'ماء', nameEn: 'Water', imageUrl: IMG.water, sortOrder: 12, isActive: true },
  { id: 'ice_cream', nameAr: 'ايس كريم', nameEn: 'Ice Cream', imageUrl: IMG.iceCream, sortOrder: 13, isActive: true },
];

export function getCategoryImage(catId: string, customUrl?: string): string {
  if (customUrl && customUrl.trim().length > 0) return customUrl;
  const matched = DEFAULT_CATEGORIES.find((c) => c.id === catId);
  return matched?.imageUrl ?? IMG.icedCoffee;
}

function item(
  id: string,
  categoryId: string,
  nameAr: string,
  priceIqd: number,
  imageUrl: string,
  sortOrder: number,
  options?: { descriptionAr?: string; isFeatured?: boolean; nameEn?: string }
): MenuItem {
  return {
    id,
    categoryId,
    nameAr,
    nameEn: options?.nameEn ?? '',
    descriptionAr: options?.descriptionAr ?? '',
    priceIqd,
    largePriceIqd: 0,
    imageUrl,
    isAvailable: true,
    isVisible: true,
    isFeatured: options?.isFeatured ?? false,
    sortOrder,
  };
}

export const DEFAULT_MENU_ITEMS: MenuItem[] = [
  // 1. المشروبات الباردة (12)
  item('cold_1', 'cold_drinks', 'ايس فانيلا لاتيه', 4000, IMG.icedCoffee, 1),
  item('cold_2', 'cold_drinks', 'ايس كوكونت لاتيه', 4000, IMG.icedCoffee, 2),
  item('cold_3', 'cold_drinks', 'ايس لاتيه سولتد كراميل', 4000, IMG.icedCoffee, 3),
  item('cold_4', 'cold_drinks', 'ايس موكا', 4000, IMG.icedCoffee, 4),
  item('cold_5', 'cold_drinks', 'ايس لاتيه دارك', 4000, IMG.icedCoffee, 5),
  item('cold_6', 'cold_drinks', 'ايس كراميل مكياتو', 5000, IMG.icedCoffee, 6),
  item('cold_7', 'cold_drinks', 'ايس لاتيه كلاسك', 3500, IMG.icedCoffee, 7),
  item('cold_8', 'cold_drinks', 'ايس سبانش لاتيه', 4000, IMG.icedCoffee, 1, { isFeatured: true }),
  item('cold_9', 'cold_drinks', 'ايس امريكانو', 3500, IMG.icedCoffee, 9),
  item('cold_10', 'cold_drinks', 'ايس كراميل', 4000, IMG.icedCoffee, 10),
  item('cold_11', 'cold_drinks', 'هيزل نت لاتيه', 4000, IMG.icedCoffee, 11),
  item('cold_12', 'cold_drinks', 'ايس وايت موكا', 4000, IMG.icedCoffee, 12),

  // 2. ايس تي (2)
  item('tea_1', 'iced_tea', 'ايس تي خوخ', 4000, IMG.icedTea, 1),
  item('tea_2', 'iced_tea', 'ايس تي ليمون', 4000, IMG.icedTea, 2),

  // 3. الفراب (6)
  item('frappe_1', 'frappe', 'كلاسك فراب', 4000, IMG.frappe, 1),
  item('frappe_2', 'frappe', 'كراميل فراب', 4500, IMG.frappe, 2, { isFeatured: true }),
  item('frappe_3', 'frappe', 'فانيلا فراب', 4500, IMG.frappe, 3),
  item('frappe_4', 'frappe', 'دارك موكا فراب', 4500, IMG.frappe, 4),
  item('frappe_5', 'frappe', 'وايت موكا فراب', 4500, IMG.frappe, 5),
  item('frappe_6', 'frappe', 'بروتين فراب', 6000, IMG.frappe, 6),

  // 4. المشروبات الساخنة (19)
  item('hot_1', 'hot_drinks', 'شاي', 500, IMG.teaKarak, 1),
  item('hot_2', 'hot_drinks', 'شاي كرك', 2500, IMG.teaKarak, 2),
  item('hot_3', 'hot_drinks', 'هوت جوكلت', 3000, IMG.hotCoffee, 3),
  item('hot_4', 'hot_drinks', 'هوت جوكلت بندق', 4000, IMG.hotCoffee, 4),
  item('hot_5', 'hot_drinks', 'هوت جوكلت كوكونت', 4000, IMG.hotCoffee, 5),
  item('hot_6', 'hot_drinks', 'تركية سنكل سادة', 2000, IMG.turkishCoffee, 6),
  item('hot_7', 'hot_drinks', 'تركية سنكل وسط', 2000, IMG.turkishCoffee, 7),
  item('hot_8', 'hot_drinks', 'تركية سنكل حلوة', 2000, IMG.turkishCoffee, 8),
  item('hot_9', 'hot_drinks', 'تركية دبل سادة', 2500, IMG.turkishCoffee, 9),
  item('hot_10', 'hot_drinks', 'تركية دبل وسط', 2500, IMG.turkishCoffee, 10),
  item('hot_11', 'hot_drinks', 'تركية دبل حلوة', 2500, IMG.turkishCoffee, 11),
  item('hot_12', 'hot_drinks', 'تركية سنكل بالبندق', 2500, IMG.turkishCoffee, 12),
  item('hot_13', 'hot_drinks', 'تركية دبل بالبندق', 3000, IMG.turkishCoffee, 13),
  item('hot_14', 'hot_drinks', 'نسكافيه سادة', 2500, IMG.hotCoffee, 14),
  item('hot_15', 'hot_drinks', 'نسكافيه وسط', 2500, IMG.hotCoffee, 15),
  item('hot_16', 'hot_drinks', 'نسكافيه حلو', 2500, IMG.hotCoffee, 16),
  item('hot_17', 'hot_drinks', 'كابتشينو سادة', 3000, IMG.hotCoffee, 17),
  item('hot_18', 'hot_drinks', 'كابتشينو وسط', 3000, IMG.hotCoffee, 18),
  item('hot_19', 'hot_drinks', 'كابتشينو حلو', 3000, IMG.hotCoffee, 19),

  // 5. اسبريسو (16)
  item('esp_1', 'espresso', 'سنكل شوت', 2000, IMG.specialtyBrew, 1),
  item('esp_2', 'espresso', 'دبل شوت', 3000, IMG.specialtyBrew, 2),
  item('esp_3', 'espresso', 'لونكو', 3500, IMG.specialtyBrew, 3),
  item('esp_4', 'espresso', 'الفريدو', 3500, IMG.specialtyBrew, 4),
  item('esp_5', 'espresso', 'افكاتو', 3500, IMG.specialtyBrew, 5),
  item('esp_6', 'espresso', 'كلاسك لاتيه هوت', 4000, IMG.hotCoffee, 6),
  item('esp_7', 'espresso', 'فانيلا لاتيه هوت', 4000, IMG.hotCoffee, 7),
  item('esp_8', 'espresso', 'كراميل لاتيه هوت', 4000, IMG.hotCoffee, 8),
  item('esp_9', 'espresso', 'كراميل مكياتو لاتيه هوت', 5000, IMG.hotCoffee, 9),
  item('esp_10', 'espresso', 'سولتد كراميل لاتيه هوت', 4000, IMG.hotCoffee, 10),
  item('esp_11', 'espresso', 'هيزل نت لاتيه هوت', 4000, IMG.hotCoffee, 11),
  item('esp_12', 'espresso', 'كوكونت لاتيه هوت', 4000, IMG.hotCoffee, 12),
  item('esp_13', 'espresso', 'سبانش لاتيه هوت', 4000, IMG.hotCoffee, 13),
  item('esp_14', 'espresso', 'وايت موكا لاتيه هوت', 4000, IMG.hotCoffee, 14),
  item('esp_15', 'espresso', 'دارك موكا لاتيه هوت', 4000, IMG.hotCoffee, 15),
  item('esp_16', 'espresso', 'فلات وايت', 4000, IMG.hotCoffee, 16),

  // 6. موهيتو (10)
  item('moj_1', 'mojito', 'كلاسك موهيتو', 3500, IMG.mojito, 1),
  item('moj_2', 'mojito', 'ستروبري موهيتو', 4000, IMG.mojito, 2),
  item('moj_3', 'mojito', 'ببل جام موهيتو', 4000, IMG.mojito, 3),
  item('moj_4', 'mojito', 'بلو بيري موهيتو', 4000, IMG.mojito, 4),
  item('moj_5', 'mojito', 'بيناكولادا موهيتو', 4000, IMG.mojito, 5),
  item('moj_6', 'mojito', 'كرز موهيتو', 4000, IMG.mojito, 6),
  item('moj_7', 'mojito', 'بلو كرساو موهيتو', 4000, IMG.mojito, 7),
  item('moj_8', 'mojito', 'كراندين موهيتو', 4000, IMG.mojito, 8),
  item('moj_9', 'mojito', 'ركي موهيتو', 4000, IMG.mojito, 9),
  item('moj_10', 'mojito', 'باشن فروت موهيتو', 4000, IMG.mojito, 10),

  // 7. ميلك شيك (8)
  item('shake_1', 'milkshake', 'فانيلا شيك', 5000, IMG.milkshake, 1),
  item('shake_2', 'milkshake', 'ستروبيري شيك', 5000, IMG.milkshake, 2),
  item('shake_3', 'milkshake', 'جوكليت شيك', 5000, IMG.milkshake, 3),
  item('shake_4', 'milkshake', 'بستاشيو شيك', 5000, IMG.milkshake, 4),
  item('shake_5', 'milkshake', 'لوتس شيك', 5000, IMG.milkshake, 5),
  item('shake_6', 'milkshake', 'اوريو شيك', 5000, IMG.milkshake, 6),
  item('shake_7', 'milkshake', 'بروتين شيك', 6000, IMG.milkshake, 7),
  item('shake_8', 'milkshake', 'ميلك شيك بن سليم', 5500, IMG.milkshake, 8),

  // 8. السموذي (7)
  item('smo_1', 'smoothie', 'سموذي ستروبيري', 4000, IMG.smoothieJuice, 1),
  item('smo_2', 'smoothie', 'سموذي بلو بيري', 4000, IMG.smoothieJuice, 2),
  item('smo_3', 'smoothie', 'سموذي خوخ', 4000, IMG.smoothieJuice, 3),
  item('smo_4', 'smoothie', 'سموذي مانكو', 4000, IMG.smoothieJuice, 4),
  item('smo_5', 'smoothie', 'سموذي انناس', 4000, IMG.smoothieJuice, 5),
  item('smo_6', 'smoothie', 'سموذي باشن فروت', 4000, IMG.smoothieJuice, 6),
  item('smo_7', 'smoothie', 'سموذي كيوي', 4000, IMG.smoothieJuice, 7),

  // 9. العصائر الطبيعي (8)
  item('juice_1', 'fresh_juice', 'البرتقال', 3500, IMG.freshJuice, 1),
  item('juice_2', 'fresh_juice', 'برتقال و ليمون', 3500, IMG.freshJuice, 2),
  item('juice_3', 'fresh_juice', 'ليمون و نعناع', 3000, IMG.freshJuice, 3),
  item('juice_4', 'fresh_juice', 'موز و حليب', 3000, IMG.freshJuice, 4),
  item('juice_5', 'fresh_juice', 'فراولة و حليب', 3000, IMG.freshJuice, 5),
  item('juice_6', 'fresh_juice', 'موز و فراولة و حليب', 5000, IMG.freshJuice, 6),
  item('juice_7', 'fresh_juice', 'موز و فراولة', 4000, IMG.freshJuice, 7),
  item('juice_8', 'fresh_juice', 'فراولة', 3500, IMG.freshJuice, 8),

  // 10. الساندوچ (3)
  item('sand_1', 'sandwiches', 'روست بيف', 3000, IMG.sandwiches, 1),
  item('sand_2', 'sandwiches', 'تيركي', 3000, IMG.sandwiches, 2),
  item('sand_3', 'sandwiches', 'حلوم', 3000, IMG.sandwiches, 3),

  // 11. كيك (16)
  item('cake_1', 'cakes', 'كوكيز كلاسك محشي', 2500, IMG.cookies, 1),
  item('cake_2', 'cakes', 'كوكيز ريد فيلفت محشي وايت جوكلت', 2500, IMG.cookies, 2),
  item('cake_3', 'cakes', 'كوكيز كندر محشي جوكلت', 2500, IMG.cookies, 3),
  item('cake_4', 'cakes', 'كوكيز دارك جوكلت', 2500, IMG.cookies, 4),
  item('cake_5', 'cakes', 'جيز كيك لوتس', 5000, IMG.sweets, 5),
  item('cake_6', 'cakes', 'جيز كيك بستاشيو', 5000, IMG.sweets, 6, { isFeatured: true }),
  item('cake_7', 'cakes', 'جيز كيك بلو بيري', 5000, IMG.sweets, 7),
  item('cake_8', 'cakes', 'جيز كيك فراولة', 5000, IMG.sweets, 8),
  item('cake_9', 'cakes', 'براوني', 3000, IMG.sweets, 9),
  item('cake_10', 'cakes', 'كلاود كيك ستروبيري', 3000, IMG.sweets, 10),
  item('cake_11', 'cakes', 'كلاود كيك بلو بيري', 3000, IMG.sweets, 11),
  item('cake_12', 'cakes', 'كلاود كيك جوكلت', 3000, IMG.sweets, 12),
  item('cake_13', 'cakes', 'رنك شوفان دايت', 1750, IMG.pastries, 13),
  item('cake_14', 'cakes', 'كرواسون نوتيلا', 3000, IMG.pastries, 14),
  item('cake_15', 'cakes', 'كرواسون جبن', 3000, IMG.pastries, 15),
  item('cake_16', 'cakes', 'جوكلت كيك', 4500, IMG.sweets, 16),

  // 12. ماء (1)
  item('water_1', 'water', 'ماء', 250, IMG.water, 1),

  // 13. ايس كريم (5)
  item('ice_1', 'ice_cream', '١ سكوب', 1000, IMG.iceCream, 1),
  item('ice_2', 'ice_cream', '٢ سكوب', 1500, IMG.iceCream, 2),
  item('ice_3', 'ice_cream', '٣ سكوب', 2000, IMG.iceCream, 3),
  item('ice_4', 'ice_cream', '٤ سكوب', 2500, IMG.iceCream, 4),
  item('ice_5', 'ice_cream', '٥ سكوب', 3000, IMG.iceCream, 5),
];

export function formatIqd(amount: number, currencyLabel = 'د.ع'): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${safe.toLocaleString('en-US')} ${currencyLabel}`;
}
