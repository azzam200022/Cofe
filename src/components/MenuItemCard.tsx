import { useState } from 'react';
import { Coffee, Minus, Plus } from 'lucide-react';
import { formatIqd } from '../data/defaultMenu';
import { CartItem, ItemSize, MenuItem } from '../types';

interface MenuItemCardProps {
  item: MenuItem;
  categoryName: string;
  currencyLabel: string;
  cartItems: CartItem[];
  onAddToCart: (item: MenuItem, size: ItemSize) => void;
  onUpdateQuantity: (cartKey: string, delta: number) => void;
  cafeIsOpen: boolean;
}

export function MenuItemCard({
  item,
  currencyLabel,
  cartItems,
  onAddToCart,
  onUpdateQuantity,
  cafeIsOpen,
}: MenuItemCardProps) {
  const hasLarge = item.largePriceIqd > 0;
  const [selectedSize, setSelectedSize] = useState<ItemSize>('medium');
  const [imgFailed, setImgFailed] = useState(false);

  const activePrice =
    selectedSize === 'large' && hasLarge ? item.largePriceIqd : item.priceIqd;

  const cartKey = `${item.id}__${selectedSize}`;
  const inCart = cartItems.find((c) => c.cartKey === cartKey);
  const canOrder = item.isAvailable && cafeIsOpen;

  return (
    <article className="group bg-[#FBF8F3] border border-[#EAE1D6] rounded-2xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      {/* Product Photo Container */}
      <div className="relative aspect-[4/3] w-full bg-[#EDE5DA] overflow-hidden">
        {item.imageUrl && !imgFailed ? (
          <img
            key={item.imageUrl}
            src={item.imageUrl}
            alt={item.nameAr}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setImgFailed(true)}
            className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04] ${
              !item.isAvailable ? 'opacity-50 grayscale' : ''
            }`}
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-[#EDE5DA] text-[#786557] p-3 text-center">
            <Coffee className="w-7 h-7 stroke-[1.5]" aria-hidden="true" />
            <span className="text-xs font-medium">{item.nameAr}</span>
          </div>
        )}

        {!item.isAvailable && (
          <div className="absolute inset-0 bg-[#231712]/55 flex items-center justify-center">
            <span className="text-white text-xs font-bold bg-[#231712]/90 px-3 py-1 rounded-lg">
              نفدت الكمية
            </span>
          </div>
        )}
      </div>

      {/* Compact Luxury Body Matching Reference Card */}
      <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <h3 className="text-sm sm:text-base font-bold text-[#231712] leading-snug line-clamp-2">
              {item.nameAr}
            </h3>
            <div className="font-mono-num text-xs sm:text-sm font-bold text-[#9A6B3B] whitespace-nowrap">
              {formatIqd(activePrice, currencyLabel)}
            </div>
          </div>

          {/* Circular Dark Espresso '+' Action */}
          <div className="shrink-0 pt-0.5">
            {!item.isAvailable ? (
              <span className="text-[11px] font-medium text-[#8C7A6B]">
                غير متوفر
              </span>
            ) : !cafeIsOpen ? (
              <span className="text-[11px] font-medium text-[#9A5B25]">
                مغلق حالياً
              </span>
            ) : inCart ? (
              <div className="flex items-center gap-1 bg-[#231712] text-white rounded-full p-0.5">
                <button
                  type="button"
                  onClick={() => onUpdateQuantity(cartKey, 1)}
                  aria-label="زيادة الكمية"
                  className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-white/15 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono-num text-xs font-bold min-w-[1.1rem] text-center">
                  {inCart.quantity}
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateQuantity(cartKey, -1)}
                  aria-label="إنقاص الكمية"
                  className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-white/15 transition-colors cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onAddToCart(item, selectedSize)}
                aria-label={`إضافة ${item.nameAr} إلى السلة`}
                className="w-9 h-9 rounded-full bg-[#231712] hover:bg-[#9A6B3B] text-white flex items-center justify-center transition-colors cursor-pointer shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B3B]"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Optional Size Switcher when largePriceIqd > 0 */}
        {hasLarge && (
          <div className="flex items-center gap-1.5 pt-2 border-t border-[#EAE1D6]">
            <button
              type="button"
              onClick={() => setSelectedSize('medium')}
              className={`px-2.5 py-0.5 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                selectedSize === 'medium'
                  ? 'bg-[#231712] text-white'
                  : 'text-[#6B5A4E] hover:text-[#231712]'
              }`}
            >
              وسط
            </button>
            <button
              type="button"
              onClick={() => setSelectedSize('large')}
              className={`px-2.5 py-0.5 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                selectedSize === 'large'
                  ? 'bg-[#231712] text-white'
                  : 'text-[#6B5A4E] hover:text-[#231712]'
              }`}
            >
              كبير
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
