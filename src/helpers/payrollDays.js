// Підказка біля "Відпрацьованих днів": більше за можливі в періоді або зменшено автоматично.
export const getWorkedDaysWarning = entryData => {
  const days = entryData?.worked_days;
  const max = entryData?.max_worked_days;
  if (days != null && max != null && days > max) {
    return `Більше за робочі дні періоду ставки з урахуванням дат дії та звільнення (максимум ${max}). Виправте перед відправкою.`;
  }
  if (entryData?.worked_days_adjusted) {
    return 'Дні зменшено автоматично через зміну дат (звільнення або нова ставка). Перевірте й за потреби виправте.';
  }
  return null;
};
