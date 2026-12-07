import { useEffect, useState } from 'react';
import { Check, Copy, Download, Link2, QrCode } from 'lucide-react';
import { BRAND_LOGO_URL } from '../data/defaultMenu';
import {
  generateBrandedQrDataUrl,
  generateBrandedQrPosterBlob,
} from '../utils/brandedQr';

interface QrSharePanelProps {
  cafeName: string;
}

export function QrSharePanel({ cafeName }: QrSharePanelProps) {
  const defaultOrigin =
    typeof window !== 'undefined' ? window.location.origin : '';
  const [baseUrl, setBaseUrl] = useState(defaultOrigin);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const cleanBase = baseUrl.trim().replace(/\/+$/, '');
  const targetUrl = `${cleanBase}/`;

  useEffect(() => {
    if (!cleanBase) return;
    let cancelled = false;
    generateBrandedQrDataUrl(targetUrl, { size: 560 })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch((err) => {
        console.error('QR generation failed:', err);
      });
    return () => {
      cancelled = true;
    };
  }, [targetUrl, cleanBase]);

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  async function handleDownloadPosterPng() {
    const blob = await generateBrandedQrPosterBlob({
      qrDataUrl,
      cafeName,
      targetUrl,
      subtitle: 'امسح الباركود لعرض المنيو والطلب',
    });
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = 'bin-saleem-menu-qr.png';
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      {/* Controls Column */}
      <div className="lg:col-span-7 bg-white border border-[#E7E5E4] rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-2.5 pb-3 border-b border-[#F5F5F4]">
          <QrCode className="w-5 h-5 text-[#9A5B25]" aria-hidden="true" />
          <h2 className="text-base font-bold text-[#1C1917]">
            باركود المنيو الإلكتروني
          </h2>
        </div>

        <p className="text-xs text-[#57534E] leading-relaxed">
          باركود واحد احترافي مدمج بشعار المقهى في المنتصف لجميع الطاولات والزبائن يفتح المنيو مباشرة.
        </p>

        <div>
          <label className="block text-xs font-semibold text-[#57534E] mb-1">
            رابط الموقع الأساسي (يمكنك تغييره لرابط النشر)
          </label>
          <input
            type="url"
            dir="ltr"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            className="w-full px-3.5 py-2.5 text-xs font-mono-num text-left bg-[#FAF9F7] border border-[#E7E5E4] rounded-lg focus:outline-none focus:border-[#9A5B25]"
          />
        </div>

        <div className="p-3.5 bg-[#FAF9F7] border border-[#E7E5E4] rounded-xl space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#57534E]">
            <Link2 className="w-3.5 h-3.5" />
            <span>الرابط المباشر:</span>
          </div>
          <div
            dir="ltr"
            className="text-xs font-mono-num text-[#1C1917] break-all select-all"
          >
            {targetUrl}
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          <button
            type="button"
            onClick={handleCopyLink}
            className="px-4 py-2.5 bg-white border border-[#E7E5E4] hover:border-[#9A5B25] text-[#1C1917] text-xs font-semibold rounded-xl flex items-center gap-2 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-[#15803D]" />
                <span>تم نسخ الرابط</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-[#57534E]" />
                <span>نسخ الرابط</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadPosterPng}
            disabled={!qrDataUrl}
            className="px-5 py-2.5 bg-[#1C1917] hover:bg-[#9A5B25] text-white text-xs font-bold rounded-xl flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>تحميل بطاقة الباركود للطباعة (PNG)</span>
          </button>
        </div>
      </div>

      {/* Printable Preview Card */}
      <div className="lg:col-span-5 bg-white border border-[#E7E5E4] rounded-2xl p-6 text-center space-y-4">
        <div className="w-16 h-16 mx-auto rounded-full overflow-hidden border border-[#D6BE9B] bg-white">
          <img
            src={BRAND_LOGO_URL}
            alt={cafeName}
            className="w-full h-full object-cover scale-[1.15]"
          />
        </div>
        <div>
          <h3 className="text-base font-bold text-[#1C1917]">{cafeName}</h3>
          <p className="text-xs text-[#9A5B25] font-semibold mt-0.5">
            امسح الباركود لعرض المنيو
          </p>
        </div>

        <div className="inline-block p-3 bg-white border border-[#EAE1D6] rounded-2xl shadow-xs">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="QR Code"
              className="w-56 h-56 mx-auto rounded-lg"
            />
          ) : (
            <div className="w-56 h-56 flex items-center justify-center text-xs text-[#78716C]">
              جاري التوليد...
            </div>
          )}
        </div>

        <p className="text-xs text-[#78716C]">
          صالة · توصيل · طلب مباشر عبر واتساب
        </p>
      </div>
    </div>
  );
}
