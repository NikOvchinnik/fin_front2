// Статті витрат і "Всього до виплати на руки" — у гривні (крім відправлених до переходу на гривню).
export const getExpenseCurrency = (entryData, fallback) =>
  entryData?.expense_currency || fallback;

// " × курс НБУ 41.2345 на 01.12.2026" — для тултіпа формули при ставці у валюті.
export const describeUahRate = entryData =>
  entryData?.uah_exchange_rate
    ? ` × курс НБУ ${Number(entryData.uah_exchange_rate).toFixed(4)} на ${entryData.uah_exchange_rate_date}`
    : '';

export const EXPENSE_ITEMS_UAH_HINT =
  'У гривнях. Для ставки у валюті — за курсом НБУ на 01 число місяця відомості.';

export const MANUAL_EXPENSE_UAH_HINT = 'Вводиться в гривнях (₴).';
