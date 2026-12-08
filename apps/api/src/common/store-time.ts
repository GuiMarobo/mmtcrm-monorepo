export const STORE_TIME_ZONE = 'America/Sao_Paulo';

const storeDateFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: STORE_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const storeOffsetFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: STORE_TIME_ZONE,
  timeZoneName: 'longOffset',
});

export const storeToday = () => storeDateFormat.format(new Date());

const storeOffsetMinutes = (at: Date) => {
  const name = storeOffsetFormat
    .formatToParts(at)
    .find((part) => part.type === 'timeZoneName')?.value;
  const match = name?.match(/GMT([+-])(\d{2}):(\d{2})/);
  if (!match) return 0;
  const minutes = Number(match[2]) * 60 + Number(match[3]);
  return match[1] === '-' ? -minutes : minutes;
};

const storeMonthStart = (year: number, month: number) => {
  const midnightUtc = new Date(Date.UTC(year, month - 1, 1));
  return new Date(
    midnightUtc.getTime() - storeOffsetMinutes(midnightUtc) * 60_000,
  );
};

export const currentStoreMonth = () => {
  const [year, month] = storeToday().split('-').map(Number);
  return {
    gte: storeMonthStart(year, month),
    lt:
      month === 12
        ? storeMonthStart(year + 1, 1)
        : storeMonthStart(year, month + 1),
  };
};
