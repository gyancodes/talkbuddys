import {
  createRouter,
  createRoute,
  createRootRoute,
} from "@tanstack/react-router";
import { Outlet } from "@tanstack/react-router";
import Home from "../pages/Home";
import AuthPage from "../pages/Auth";
import Dashboard from "../pages/Dashboard";
import CompanionDashboard from "../pages/CompanionDashboard";
import NotFound from "../pages/not-found";

// Admin imports
import AdminLayout from "../pages/admin/AdminLayout";
import AdminOverview from "../pages/admin/AdminOverview";
import UserManagement from "../pages/admin/UserManagement";
import UserDetail from "../pages/admin/UserDetail";
import CompanionManagement from "../pages/admin/CompanionManagement";
import RevenueManagement from "../pages/admin/RevenueManagement";
import VerificationQueue from "../pages/admin/VerificationQueue";
import AnalyticsDashboard from "../pages/admin/AnalyticsDashboard";
import AppMonitoring from "../pages/admin/AppMonitoring";
import AdminSettings from "../pages/admin/AdminSettings";

// Root route
const rootRoute = createRootRoute({
  component: () => <Outlet />,
});

// Home route
const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: Home,
});

// Login route
const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/login",
  component: () => <AuthPage mode="login" />,
});

// Signup route
const signupRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/signup",
  component: () => <AuthPage mode="signup" />,
});

// Dashboard route
const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/dashboard",
  component: Dashboard,
});

// Companion Dashboard route
const companionRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/companion",
  component: CompanionDashboard,
});

// ─── Admin Routes ───────────────────────────────────────────────

// Admin layout route (parent for all admin pages)
const adminRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/admin",
  component: () => (
    <AdminLayout>
      <Outlet />
    </AdminLayout>
  ),
});

// Admin overview (index)
const adminIndexRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "/",
  component: AdminOverview,
});

// Admin users
const adminUsersRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "/users",
  component: UserManagement,
});

// Admin user detail
const adminUserDetailRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "/users/$userId",
  component: function AdminUserDetailPage() {
    const { userId } = adminUserDetailRoute.useParams();
    return <UserDetail userId={userId} />;
  },
});

// Admin companions
const adminCompanionsRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "/companions",
  component: CompanionManagement,
});

// Admin companion detail
const adminCompanionDetailRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "/companions/$companionId",
  component: function AdminCompanionDetailPage() {
    const { companionId } = adminCompanionDetailRoute.useParams();
    return <UserDetail userId={companionId} />;
  },
});

// Admin revenue
const adminRevenueRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "/revenue",
  component: RevenueManagement,
});

// Admin verification
const adminVerificationRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "/verification",
  component: VerificationQueue,
});

// Admin analytics
const adminAnalyticsRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "/analytics",
  component: AnalyticsDashboard,
});

// Admin monitoring
const adminMonitoringRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "/monitoring",
  component: AppMonitoring,
});

// Admin settings
const adminSettingsRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "/settings",
  component: AdminSettings,
});

// NotFound route
const notFoundRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/*",
  component: NotFound,
});

// Route tree
const routeTree = rootRoute.addChildren([
  indexRoute,
  loginRoute,
  signupRoute,
  dashboardRoute,
  companionRoute,
  adminRoute.addChildren([
    adminIndexRoute,
    adminUsersRoute,
    adminUserDetailRoute,
    adminCompanionsRoute,
    adminCompanionDetailRoute,
    adminRevenueRoute,
    adminVerificationRoute,
    adminAnalyticsRoute,
    adminMonitoringRoute,
    adminSettingsRoute,
  ]),
  notFoundRoute,
]);

// Create router
const router = createRouter({
  routeTree,
  defaultPreload: "intent",
});

export default router;

// Register the router for type safety
declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
