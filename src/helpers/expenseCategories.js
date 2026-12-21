// valid_from / valid_until — межі дат, коли статтю можна обрати (null — без обмеження).
export const isCategoryAvailableOn = (category, dateIso) =>
  !dateIso ||
  ((!category?.valid_from || dateIso >= category.valid_from) &&
    (!category?.valid_until || dateIso <= category.valid_until));

export const isCategoryAvailableOnAll = (category, dates = []) =>
  dates.every(date => isCategoryAvailableOn(category, date));

export const periodToIsoDate = period => {
  const [month, year] = String(period || '').split('.');
  return month && year ? `${year}-${month}-01` : '';
};
