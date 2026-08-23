import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, Navigate } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ScrollToTop from './components/ScrollToTop';
import ProtectedRoute from '@/components/ProtectedRoute';
import { Suspense, lazy } from 'react';
import { ThemeProvider } from "next-themes";
import { AnimatePresence, motion } from "framer-motion";
import { useLocation } from "react-router-dom";
import Splash from '@/components/Splash';
import BottomTabBar from '@/components/layout/BottomTabBar';
import TutorialGate from '@/components/tutorial/TutorialGate';

const Home = lazy(() => import('@/pages/Home'));
const TripDetail = lazy(() => import('@/pages/TripDetail'));
const AddExpense = lazy(() => import('@/pages/AddExpense'));
const ExpenseDetail = lazy(() => import('@/pages/ExpenseDetail'));
const JoinTrip = lazy(() => import('@/pages/JoinTrip'));
const Profile = lazy(() => import('@/pages/Profile'));
const Login = lazy(() => import('@/pages/Login'));
const Register = lazy(() => import('@/pages/Register'));
const ForgotPassword = lazy(() => import('@/pages/ForgotPassword'));
const ResetPassword = lazy(() => import('@/pages/ResetPassword'));
const ShareView = lazy(() => import('@/pages/ShareView'));

const AUTH_PATHS = ['/login', '/register', '/forgot-password', '/reset-password'];
const PUBLIC_PATHS = ['/share'];

const PageLoader = () => (
  <div className="fixed inset-0 flex items-center justify-center bg-background">
    <div className="w-8 h-8 border-4 border-secondary border-t-primary rounded-full animate-spin" />
  </div>
);

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();
  const location = useLocation();

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  // Handle authentication errors (public pages bypass the auth gate)
  const isPublic = PUBLIC_PATHS.includes(location.pathname);
  if (authError && !isPublic) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      // Redirect to login automatically
      navigateToLogin();
      return null;
    }
  }

  // Render the main app
  const isAuth = AUTH_PATHS.includes(location.pathname);

  return (
    <>
      <Suspense fallback={<PageLoader />}>
        {isAuth ? (
          <Routes location={location}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.22, ease: "easeInOut" }}
            >
              <Routes location={location}>
                <Route path="/share" element={<ShareView />} />
                <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
                  <Route path="/" element={<Home />} />
                  <Route path="/trip/:id" element={<TripDetail />} />
                  <Route path="/trip/:id/add" element={<AddExpense />} />
                  <Route path="/trip/:id/expense/:expenseId" element={<ExpenseDetail />} />
                  <Route path="/trip/:id/edit/:expenseId" element={<AddExpense />} />
                  <Route path="/join" element={<JoinTrip />} />
                  <Route path="/profile" element={<Profile />} />
                </Route>
                <Route path="*" element={<PageNotFound />} />
              </Routes>
            </motion.div>
          </AnimatePresence>
        )}
      </Suspense>
      <BottomTabBar />
    </>
  );
};


function App() {

  return (
    <AuthProvider>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
        <QueryClientProvider client={queryClientInstance}>
          <Router>
            <ScrollToTop />
            <Splash />
            <TutorialGate>
              <AuthenticatedApp />
            </TutorialGate>
          </Router>
          <Toaster />
        </QueryClientProvider>
      </ThemeProvider>
    </AuthProvider>
  )
}

export default App