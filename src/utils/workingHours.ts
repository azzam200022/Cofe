import { CafeSettings } from '../types';

const TIME_PATTERN = /^([01][0-9]|2[0-3]):([0-5][0-9])$/;

export function parseTimeToMinutes(hhmm?: string): number | null {
  if (!hhmm) return null;
  const match = TIME_PATTERN.exec(hhmm.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function formatTime12hAr(hhmm?: string): string {
  const mins = parseTimeToMinutes(hhmm);
  if (mins === null) return '';
  const hour24 = Math.floor(mins / 60);
  const minute = mins % 60;
  const paddedMin = String(minute).padStart(2, '0');

  if (hour24 === 0 && minute === 0) {
    return '12:00 منتصف الليل';
  }
  if (hour24 === 12 && minute === 0) {
    return '12:00 ظهراً';
  }

  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  let period = 'صباحاً';
  if (hour24 >= 12 && hour24 < 17) {
    period = 'ظهراً';
  } else if (hour24 >= 17 && hour24 <= 23) {
    period = 'مساءً';
  } else if (hour24 >= 0 && hour24 < 5) {
    period = 'بعد منتصف الليل';
  }
  return `${hour12}:${paddedMin} ${period}`;
}

export function formatWorkingHoursLabel(openTime?: string, closeTime?: string): string {
  const openFormatted = formatTime12hAr(openTime);
  const closeFormatted = formatTime12hAr(closeTime);
  if (!openFormatted || !closeFormatted) {
    return 'يومياً 8:00 صباحاً – 12:00 منتصف الليل';
  }
  if (openTime === closeTime) {
    return 'مفتوح 24 ساعة يومياً';
  }
  return `يومياً ${openFormatted} – ${closeFormatted}`;
}

function getBaghdadMinutesNow(now: Date): number {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Baghdad',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);
    const hourStr = parts.find((p) => p.type === 'hour')?.value ?? '0';
    const minStr = parts.find((p) => p.type === 'minute')?.value ?? '0';
    const hour = Number(hourStr) % 24;
    const min = Number(minStr);
    if (Number.isFinite(hour) && Number.isFinite(min)) {
      return hour * 60 + min;
    }
  } catch {
    // Fallback to browser local clock if Intl timeZone is unavailable
  }
  return now.getHours() * 60 + now.getMinutes();
}

export function getBaghdadClockLabel(now: Date = new Date()): string {
  const mins = getBaghdadMinutesNow(now);
  const h = String(Math.floor(mins / 60)).padStart(2, '0');
  const m = String(mins % 60).padStart(2, '0');
  return formatTime12hAr(`${h}:${m}`);
}

export interface StoreWorkingStatus {
  isAcceptingOrders: boolean;
  reason: 'open' | 'manual_closed' | 'outside_hours';
  scheduleLabel: string;
  statusLabel: string;
  closedMessage: string;
}

export function evaluateStoreWorkingStatus(
  settings: CafeSettings,
  now: Date = new Date()
): StoreWorkingStatus {
  const autoEnabled = Boolean(settings.autoWorkingHours);
  const openMins = parseTimeToMinutes(settings.openTime);
  const closeMins = parseTimeToMinutes(settings.closeTime);
  const hasValidSchedule = autoEnabled && openMins !== null && closeMins !== null;

  const scheduleLabel =
    settings.workingHours?.trim() ||
    (hasValidSchedule
      ? formatWorkingHoursLabel(settings.openTime, settings.closeTime)
      : 'يومياً 8:00 صباحاً – 12:00 منتصف الليل');

  if (!settings.isOpen) {
    return {
      isAcceptingOrders: false,
      reason: 'manual_closed',
      scheduleLabel,
      statusLabel: 'مغلق مؤقتاً',
      closedMessage: 'المقهى مغلق حالياً ولا يستقبل طلبات جديدة.',
    };
  }

  if (hasValidSchedule && openMins !== null && closeMins !== null) {
    const nowMins = getBaghdadMinutesNow(now);
    const withinHours =
      openMins === closeMins
        ? true
        : closeMins > openMins
          ? nowMins >= openMins && nowMins < closeMins
          : nowMins >= openMins || nowMins < closeMins;

    if (!withinHours) {
      return {
        isAcceptingOrders: false,
        reason: 'outside_hours',
        scheduleLabel,
        statusLabel: 'مغلق الآن — خارج أوقات العمل',
        closedMessage: `المقهى مغلق حالياً. أوقات العمل: ${scheduleLabel}`,
      };
    }
  }

  return {
    isAcceptingOrders: true,
    reason: 'open',
    scheduleLabel,
    statusLabel: 'مفتوح الآن',
    closedMessage: '',
  };
}
