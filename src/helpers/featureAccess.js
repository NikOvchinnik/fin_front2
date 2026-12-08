import { UserRole } from './enums';

const GOOGLE_SHEETS_ANALYTICS_DENIED_ROLES = [
  UserRole.CEO,
  UserRole.ACCOUNTANT,
];

export const canAccessGoogleSheetsAnalytics = ({ userRole }) => {
  if (GOOGLE_SHEETS_ANALYTICS_DENIED_ROLES.includes(userRole)) {
    return false;
  }

  if (userRole === UserRole.FINANCE) {
    return true;
  }

  return true;
};

// Доступ до "Зарплатної відомості" визначається не роллю, а прапорцем
// is_payroll_manager (CEO/FINANCE вручну відзначають користувача як
// керівника при створенні/редагуванні в "Користувачах").
export const canAccessPayrollStatement = ({ isPayrollManager }) =>
  Boolean(isPayrollManager);

// Доступ до "Співробітники" — HR за роллю, інші ролі лише з прапорцем
// has_finance_staff_access.
export const canAccessEmployees = ({ userRole, hasFinanceStaffAccess }) =>
  userRole === UserRole.HR || Boolean(hasFinanceStaffAccess);

// "Всі заявки" лише на перегляд (без зміни статусів) для окремих користувачів.
const ALL_REQUESTS_VIEWER_IDS = [12];

export const isAllRequestsViewer = ({ userId }) =>
  ALL_REQUESTS_VIEWER_IDS.includes(Number(userId));

export const canAccessPayrollReview = ({ hasFinanceStaffAccess }) =>
  Boolean(hasFinanceStaffAccess);
