import { Navigate, Route, Routes } from 'react-router-dom';
import { lazy } from 'react';
import { useSelector } from 'react-redux';
import {
  canAccessEmployees,
  canAccessGoogleSheetsAnalytics,
  canAccessPayrollStatement,
  canAccessPayrollReview,
  isAllRequestsViewer,
} from './helpers/featureAccess';
import routesConfig from './helpers/routerPath';
import {
  selectHasFinanceStaffAccess,
  selectIsAuthenticated,
  selectIsPayrollManager,
  selectUserId,
  selectUserRole,
} from './redux/auth/selectors';
import LayoutSideBar from './components/LayoutSideBar/LayoutSideBar';

const HomePage = lazy(() => import('./pages/HomePage/HomePage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage/ResetPasswordPage'));

const App = () => {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const userId = useSelector(selectUserId);
  const userRole = useSelector(selectUserRole);
  const isPayrollManager = useSelector(selectIsPayrollManager);
  const hasFinanceStaffAccess = useSelector(selectHasFinanceStaffAccess);

  const filteredRoutes = routesConfig.filter(route => {
    if (
      route.path === 'analytics-google-sheets' &&
      !canAccessGoogleSheetsAnalytics({ userId, userRole })
    ) {
      return false;
    }

    if (
      route.path === 'payroll-statement' &&
      !canAccessPayrollStatement({ isPayrollManager })
    ) {
      return false;
    }

    if (
      route.path === 'employees' &&
      !canAccessEmployees({ userRole, hasFinanceStaffAccess })
    ) {
      return false;
    }

    if (
      route.path === 'payroll-review' &&
      !canAccessPayrollReview({ hasFinanceStaffAccess })
    ) {
      return false;
    }

    if (route.path === 'requests' && isAllRequestsViewer({ userId })) {
      return true;
    }

    return route.roles.includes(userRole);
  });

  const renderRootComponent = role => {
    switch (role) {
      case 1:
        return <Navigate to={`requests`} />;  //CEO/COO/CFO
      case 2:
        return <Navigate to={`my-requests`} />; //Керівник відділу
      case 3:
        return <Navigate to={`my-requests`} />; //Заявник(Тімлід)
      case 4:
        return <Navigate to={`requests`} />; //Фінансист
      case 5:
        return <Navigate to={`requests`} />; //Бухгалтер
      case 6:
        return <Navigate to={`employees`} />; //Кадровик
      default:
        return <HomePage />;
    }
  };

  return (
    <Routes>
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      {isAuthenticated && (
        <Route element={<LayoutSideBar />}>
          {filteredRoutes.map(({ path, element: Element }) => {
            return <Route key={path} path={path} element={<Element />} />;
          })}
        </Route>
      )}
      <Route path="/" element={renderRootComponent(userRole)} />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
};

export default App;
