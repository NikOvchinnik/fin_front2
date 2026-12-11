import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';

dayjs.extend(customParseFormat);

const WEEKDAY_SHORT = ['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];

export const getValidPaymentDatesOfMonth = (
  period,
  { allowAnyDate = false } = {}
) => {
  const monthStart = dayjs(period, 'MM.YYYY', true);
  if (!monthStart.isValid()) return [];

  const monthEnd = monthStart.endOf('month');
  const today = dayjs().startOf('day');

  const dates = [];
  let cursor = monthStart.startOf('month');
  while (cursor.isBefore(monthEnd) || cursor.isSame(monthEnd, 'day')) {
    const dow = cursor.day();
    const isStandard = (dow === 2 || dow === 4) && cursor.isAfter(today);
    if (allowAnyDate || isStandard) {
      dates.push({
        value: cursor.format('YYYY-MM-DD'),
        label: `${cursor.format('DD.MM.YYYY')}, ${WEEKDAY_SHORT[dow]}`,
        isStandard,
      });
    }
    cursor = cursor.add(1, 'day');
  }

  return dates;
};

export const getDefaultPaymentDate = dates =>
  (dates.find(date => date.isStandard) ?? dates[0])?.value || '';
