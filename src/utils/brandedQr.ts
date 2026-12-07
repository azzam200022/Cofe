import QRCode from 'qrcode';
import { BRAND_LOGO_URL } from '../data/defaultMenu';

interface BrandedQrOptions {
  size?: number;
  darkColor?: string;
  accentColor?: string;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function isFinderModule(row: number, col: number, count: number): boolean {
  const inTopLeft = row < 7 && col < 7;
  const inTopRight = row < 7 && col >= count - 7;
  const inBottomLeft = row >= count - 7 && col < 7;
  return inTopLeft || inTopRight || inBottomLeft;
}

function drawFinderEye(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  cell: number,
  darkColor: string,
  accentColor: string
) {
  const outerSize = cell * 7;
  ctx.fillStyle = darkColor;
  drawRoundedRect(ctx, x, y, outerSize, outerSize, cell * 1.8);
  ctx.fill();

  const whiteSize = cell * 5;
  ctx.fillStyle = '#FFFFFF';
  drawRoundedRect(ctx, x + cell, y + cell, whiteSize, whiteSize, cell * 1.15);
  ctx.fill();

  const innerSize = cell * 3;
  ctx.fillStyle = accentColor;
  drawRoundedRect(
    ctx,
    x + cell * 2,
    y + cell * 2,
    innerSize,
    innerSize,
    cell * 0.85
  );
  ctx.fill();
}

export async function generateBrandedQrDataUrl(
  targetUrl: string,
  options: BrandedQrOptions = {}
): Promise<string> {
  const size = options.size ?? 560;
  const darkColor = options.darkColor ?? '#231712';
  const accentColor = options.accentColor ?? '#9A6B3B';

  const qr = QRCode.create(targetUrl, { errorCorrectionLevel: 'H' });
  const moduleCount = qr.modules.size;
  const quietModules = 2;
  const totalModules = moduleCount + quietModules * 2;
  const cell = size / totalModules;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Clean white quiet background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, size, size);

  const center = size / 2;
  const clearRadius = size * 0.132;

  // Draw rounded data modules outside finder zones and center logo clear zone
  ctx.fillStyle = darkColor;
  const dotSize = cell * 0.88;
  const dotOffset = (cell - dotSize) / 2;

  for (let row = 0; row < moduleCount; row += 1) {
    for (let col = 0; col < moduleCount; col += 1) {
      if (!qr.modules.get(row, col)) continue;
      if (isFinderModule(row, col, moduleCount)) continue;

      const x = (col + quietModules) * cell;
      const y = (row + quietModules) * cell;
      const mx = x + cell / 2;
      const my = y + cell / 2;

      const dist = Math.hypot(mx - center, my - center);
      if (dist < clearRadius + cell * 0.65) continue;

      drawRoundedRect(
        ctx,
        x + dotOffset,
        y + dotOffset,
        dotSize,
        dotSize,
        dotSize * 0.34
      );
      ctx.fill();
    }
  }

  // Draw 3 stylized high-contrast finder eyes
  const originOffset = quietModules * cell;
  const farOffset = (quietModules + moduleCount - 7) * cell;
  drawFinderEye(ctx, originOffset, originOffset, cell, darkColor, accentColor);
  drawFinderEye(ctx, farOffset, originOffset, cell, darkColor, accentColor);
  drawFinderEye(ctx, originOffset, farOffset, cell, darkColor, accentColor);

  // Draw centered circular logo badge
  const haloRadius = clearRadius;
  const goldRingRadius = clearRadius - Math.max(4, size * 0.012);
  const logoRadius = goldRingRadius - Math.max(3, size * 0.008);

  ctx.save();
  ctx.beginPath();
  ctx.arc(center, center, haloRadius, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(center, center, goldRingRadius, 0, Math.PI * 2);
  ctx.fillStyle = '#FAF6F0';
  ctx.fill();
  ctx.lineWidth = Math.max(2.5, size * 0.006);
  ctx.strokeStyle = '#C7A67B';
  ctx.stroke();

  const logoImg = await loadImage(BRAND_LOGO_URL);
  if (logoImg) {
    ctx.beginPath();
    ctx.arc(center, center, logoRadius, 0, Math.PI * 2);
    ctx.clip();

    const drawSide = logoRadius * 2 * 1.16;
    ctx.drawImage(
      logoImg,
      center - drawSide / 2,
      center - drawSide / 2,
      drawSide,
      drawSide
    );
  }
  ctx.restore();

  return canvas.toDataURL('image/png');
}

export async function generateBrandedQrPosterBlob(params: {
  qrDataUrl: string;
  cafeName: string;
  targetUrl: string;
  subtitle?: string;
}): Promise<Blob | null> {
  if (!params.qrDataUrl) return null;

  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 920;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Warm card background
  ctx.fillStyle = '#FAF6F0';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Outer card surface
  ctx.fillStyle = '#FFFFFF';
  drawRoundedRect(ctx, 28, 28, canvas.width - 56, canvas.height - 56, 32);
  ctx.fill();

  ctx.strokeStyle = '#D6BE9B';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 28, 28, canvas.width - 56, canvas.height - 56, 32);
  ctx.stroke();

  // Brand Title
  ctx.fillStyle = '#231712';
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(
    params.cafeName || 'BIN SALEEM coffee corner',
    canvas.width / 2,
    112
  );

  // Subtitle
  ctx.fillStyle = '#9A6B3B';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(
    params.subtitle || 'امسح الباركود لعرض المنيو والطلب',
    canvas.width / 2,
    164
  );

  // QR Container frame
  ctx.fillStyle = '#FFFFFF';
  drawRoundedRect(ctx, 96, 200, 528, 528, 28);
  ctx.fill();
  ctx.strokeStyle = '#EAE1D6';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 96, 200, 528, 528, 28);
  ctx.stroke();

  const qrImg = await loadImage(params.qrDataUrl);
  if (!qrImg) return null;
  ctx.drawImage(qrImg, 114, 218, 492, 492);

  // Footer
  ctx.fillStyle = '#5C493E';
  ctx.font = '21px sans-serif';
  ctx.fillText('صالة  ·  توصيل  ·  طلب مباشر عبر واتساب', canvas.width / 2, 790);

  ctx.fillStyle = '#8C7A6B';
  ctx.font = '15px monospace';
  ctx.fillText(params.targetUrl.slice(0, 56), canvas.width / 2, 842);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}
