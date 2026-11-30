import { AvailabilityRuleWithBreaks } from './availability.repository';
import { Booking } from '@prisma/client';
import { TimeSlot } from './availability.types';

function parseTimeToMinutes(timeStr: string): number {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return hours * 60 + minutes;
}

function formatMinutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const ampm = h >= 12 ? 'PM' : 'AM';
  const displayH = h % 12 === 0 ? 12 : h % 12;
  const displayM = m.toString().padStart(2, '0');
  return `${displayH}:${displayM} ${ampm}`;
}

export function calculateAvailableSlots(params: {
  date: Date; // Target date in UTC/Host day
  timeZone: string;
  durationMinutes: number;
  rule: AvailabilityRuleWithBreaks | null;
  isDateUnavailable: boolean;
  existingBookings: Booking[];
  now: Date;
}): TimeSlot[] {
  const { date, durationMinutes, rule, isDateUnavailable, existingBookings, now } = params;

  if (isDateUnavailable || !rule || !rule.isActive) {
    return [];
  }

  const startDayMinutes = parseTimeToMinutes(rule.startTime);
  const endDayMinutes = parseTimeToMinutes(rule.endTime);
  const bufferAfter = rule.bufferAfter || 0;
  const stepMinutes = durationMinutes + bufferAfter;

  const minNoticeMs = (rule.minNoticeHours || 0) * 60 * 60 * 1000;
  const earliestAllowedTime = new Date(now.getTime() + minNoticeMs);

  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const day = date.getUTCDate();

  const maxWindowMs = (rule.maxWindowDays || 60) * 24 * 60 * 60 * 1000;
  const targetDateStartMs = Date.UTC(year, month, day, 0, 0, 0);
  if (targetDateStartMs > now.getTime() + maxWindowMs) {
    return []; // Beyond maximum booking window
  }

  // Parse breaks
  const breaksInMinutes = rule.breaks.map((b) => ({
    start: parseTimeToMinutes(b.startTime),
    end: parseTimeToMinutes(b.endTime),
  }));

  const slots: TimeSlot[] = [];

  for (let m = startDayMinutes; m + durationMinutes <= endDayMinutes; m += 15) {
    const slotStartMinute = m;
    const slotEndMinute = m + durationMinutes;

    // Check if slot overlaps with any break
    const overlapsBreak = breaksInMinutes.some(
      (b) => slotStartMinute < b.end && slotEndMinute > b.start
    );
    if (overlapsBreak) {
      continue;
    }

    const startH = Math.floor(slotStartMinute / 60);
    const startM = slotStartMinute % 60;
    const endH = Math.floor(slotEndMinute / 60);
    const endM = slotEndMinute % 60;

    const slotStartDate = new Date(Date.UTC(year, month, day, startH, startM, 0));
    const slotEndDate = new Date(Date.UTC(year, month, day, endH, endM, 0));

    // Must be after minimum notice
    if (slotStartDate.getTime() < earliestAllowedTime.getTime()) {
      continue;
    }

    // Check against existing bookings (including buffer)
    const hasBookingConflict = existingBookings.some((booking) => {
      if (booking.status === 'CANCELLED') return false;
      const bStart = booking.startTime.getTime();
      const bEnd = booking.endTime.getTime();

      // Buffer inclusion
      const conflictStart = bStart - (rule.bufferBefore || 0) * 60 * 1000;
      const conflictEnd = bEnd + (rule.bufferAfter || 0) * 60 * 1000;

      return slotStartDate.getTime() < conflictEnd && slotEndDate.getTime() > conflictStart;
    });

    if (!hasBookingConflict) {
      slots.push({
        startTime: slotStartDate.toISOString(),
        endTime: slotEndDate.toISOString(),
        formattedTime: formatMinutesToTime(slotStartMinute),
        available: true,
      });
    }
  }

  return slots;
}
