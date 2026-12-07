import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, Link2, QrCode } from 'lucide-react';
import { BRAND_LOGO_URL } from '../data/defaultMenu';

interface QrSharePanelProps {
  cafeName: string;
}

export function QrSharePanel({ cafeName }: QrSharePanelProps) {
  const defaultOrigin =
    typeof window !== 'undefined' ? window.location.origin : '';
  const [baseUrl, setBaseUrl] = useState(defaultOrigin);
  const [qrMode, setQrMode] = useState<'general' | 'table'>('general');
  const [tableNumber, setTableNumber] = useState('1');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const cleanBase = baseUrl.trim().replace(/\/+$/, '');
  const targetUrl =
    qrMode === 'table' && tableNumber.trim()
      ? `${cleanBase}/?table=${encodeURIComponent(tableNumber.trim())}`
      : `${cleanBase}/`;

  useEffect(() => {
    if (!cleanBase) return;
    let cancelled = false;
    QRCode.toDataURL(targetUrl, {
      width: 560,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: {
        dark: '#1C1917',
        light: '#FFFFFF',
      },
    })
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
    if (!qrDataUrl) return;
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 920;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background card
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle border
    ctx.strokeStyle = '#E7E5E4';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

    // Title
    ctx.fillStyle = '#1C1917';
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(cafeName || 'BIN SALEEM coffee corner', canvas.width / 2, 110);

    // Subtitle
    ctx.fillStyle = '#9A5B25';
    ctx.font = 'bold 26px sans-serif';
    const labelText =
      qrMode === 'table' && tableNumber.trim()
        ? `طاولة رقم ${tableNumber.trim()} — امسح الباركود للطلب`
        : 'امسح الباركود لعرض المنيو والطلب';
    ctx.fillText(labelText, canvas.width / 2, 165);

    // Draw QR image
    const img = new Image();
    img.onload = () => {
      ctx.drawImage(img, 110, 210, 500, 500);
      ctx.fillStyle = '#57534E';
      ctx.font = '22px sans-serif';
      ctx.fillText('صالة  ·  توصيل  ·  واتساب مباشر', canvas.width / 2, 775);

      ctx.fillStyle = '#78716C';
      ctx.font = '16px monospace';
      ctx.fillText(targetUrl.slice(0, 58), canvas.width / 2, 835);

      const link = document.createElement('a');
      link.download =
        qrMode === 'table' && tableNumber.trim()
          ? `bin-saleem-table-${tableNumber.trim()}-qr.png`
          : 'bin-saleem-menu-qr.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
    img.src = qrDataUrl;
  }

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      {/* Controls Column */}
      <div className="lg:col-span-7 bg-white border border-[#E7E5E4] rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-2.5 pb-3 border-b border-[#F5F5F4]">
          <QrCode className="w-5 h-5 text-[#9A5B25]" aria-hidden="true" />
          <h2 className="text-base font-bold text-[#1C1917]">
            باركود المنيو وروابط الطاولات
          </h2>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[#57534E]">
            نوع الباركود
          </label>
          <div className="grid grid-cols-2 gap-2 p-1 bg-[#F5F5F4] rounded-lg border border-[#E7E5E4]">
            <button
              type="button"
              onClick={() => setQrMode('general')}
              className={`py-2.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                qrMode === 'general'
                  ? 'bg-white text-[#1C1917] shadow-xs'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              رابط المنيو العام
            </button>
            <button
              type="button"
              onClick={() => setQrMode('table')}
              className={`py-2.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                qrMode === 'table'
                  ? 'bg-white text-[#1C1917] shadow-xs'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              باركود لطاولة محددة (الصالة)
            </button>
          </div>
        </div>

        {qrMode === 'table' && (
          <div>
            <label className="block text-xs font-semibold text-[#57534E] mb-1">
              رقم الطاولة
            </label>
            <input
              type="text"
              maxLength={12}
              value={tableNumber}
              onChange={(e) => setTableNumber(e.target.value)}
              placeholder="مثال: 5"
              className="w-full px-3.5 py-2.5 text-sm font-mono-num bg-[#FAF9F7] border border-[#E7E5E4] rounded-lg focus:outline-none focus:border-[#9A5B25]"
            />
            <p className="text-[11px] text-[#78716C] mt-1">
              عند مسح هذا الباركود سيتم اختيار «صالة» وتعبئة رقم الطاولة تلقائياً للزبون.
            </p>
          </div>
        )}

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
        <div className="w-16 h-16 mx-auto rounded-full overflow-hidden border border-[#E7E5E4] bg-white">
          <img
            src={BRAND_LOGO_URL}
            alt={cafeName}
            className="w-full h-full object-cover scale-[1.15]"
          />
        </div>
        <div>
          <h3 className="text-base font-bold text-[#1C1917]">{cafeName}</h3>
          <p className="text-xs text-[#9A5B25] font-semibold mt-0.5">
            {qrMode === 'table' && tableNumber.trim()
              ? `طاولة رقم ${tableNumber.trim()}`
              : 'امسح الباركود لعرض المنيو'}
          </p>
        </div>

        <div className="inline-block p-3 bg-white border border-[#E7E5E4] rounded-xl">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="QR Code"
              className="w-52 h-52 mx-auto"
            />
          ) : (
            <div className="w-52 h-52 flex items-center justify-center text-xs text-[#78716C]">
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
