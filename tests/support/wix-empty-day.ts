import { minutesToTime } from '@/lib/scheduler/kantorovich-engine';

/** Wix availability for a day with nothing booked: every five-minute start from 09:00. */
export async function emptyDayAvailability({ fromLocalDate }: { fromLocalDate: string }) {
  const date = fromLocalDate.slice(0, 10);
  return {
    timeZone: 'Asia/Jerusalem',
    timeSlots: Array.from({ length: 180 }, (_, index) => {
      const start = `${date}T${minutesToTime(9 * 60 + index * 5)}:00`;
      return { localStartDate: start, localEndDate: start, bookable: true };
    }),
  };
}
