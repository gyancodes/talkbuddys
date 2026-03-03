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

import { isAdminSubdomain } from "../lib/subdomain";

// ─── Root route ──────────────────────────────────────────────
const rootRoute = createRootRoute({
  component: () => <Outlet />,
});

// ─── Main App Routes (only used on main domain) ─────────────

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: Home,
});

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/login",
  component: () => <AuthPage mode="login" />,
});

const signupRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/signup",
  component: () => <AuthPage mode="signup" />,
});

const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/dashboard",
  component: Dashboard,
});

const companionRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/companion",
  component: CompanionDashboard,
});

// ─── Admin Routes (nested under /admin on main domain) ──────

const adminRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/admin",
  component: () => (
    <AdminLayout>
      <Outlet />
    </AdminLayout>
  ),
});

const adminIndexRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "/",
  component: AdminOverview,
});

const adminUsersRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "/users",
  component: UserManagement,
});

const adminUserDetailRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "/users/$userId",
  component: function AdminUserDetailPage() {
    const { userId } = adminUserDetailRoute.useParams();
    return <UserDetail userId={userId} />;
  },
});

const adminCompanionsRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "/companions",
  component: CompanionManagement,
});

const adminCompanionDetailRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "/companions/$companionId",
  component: function AdminCompanionDetailPage() {
    const { companionId } = adminCompanionDetailRoute.useParams();
    return <UserDetail userId={companionId} />;
  },
});

const adminRevenueRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "/revenue",
  component: RevenueManagement,
});

const adminVerificationRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "/verification",
  component: VerificationQueue,
});

const adminAnalyticsRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "/analytics",
  component: AnalyticsDashboard,
});

const adminMonitoringRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "/monitoring",
  component: AppMonitoring,
});

const adminSettingsRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "/settings",
  component: AdminSettings,
});

const adminChildren = [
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
];

// ─── Subdomain Admin Routes (at root level on admin.*) ──────

const subdomainAdminRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: () => (
    <AdminLayout>
      <Outlet />
    </AdminLayout>
  ),
});

const subAdminIndexRoute = createRoute({
  getParentRoute: () => subdomainAdminRoute,
  path: "/",
  component: AdminOverview,
});

const subAdminUsersRoute = createRoute({
  getParentRoute: () => subdomainAdminRoute,
  path: "/users",
  component: UserManagement,
});

const subAdminUserDetailRoute = createRoute({
  getParentRoute: () => subdomainAdminRoute,
  path: "/users/$userId",
  component: function SubAdminUserDetailPage() {
    const { userId } = subAdminUserDetailRoute.useParams();
    return <UserDetail userId={userId} />;
  },
});

const subAdminCompanionsRoute = createRoute({
  getParentRoute: () => subdomainAdminRoute,
  path: "/companions",
  component: CompanionManagement,
});

const subAdminCompanionDetailRoute = createRoute({
  getParentRoute: () => subdomainAdminRoute,
  path: "/companions/$companionId",
  component: function SubAdminCompanionDetailPage() {
    const { companionId } = subAdminCompanionDetailRoute.useParams();
    return <UserDetail userId={companionId} />;
  },
});

const subAdminRevenueRoute = createRoute({
  getParentRoute: () => subdomainAdminRoute,
  path: "/revenue",
  component: RevenueManagement,
});

const subAdminVerificationRoute = createRoute({
  getParentRoute: () => subdomainAdminRoute,
  path: "/verification",
  component: VerificationQueue,
});

const subAdminAnalyticsRoute = createRoute({
  getParentRoute: () => subdomainAdminRoute,
  path: "/analytics",
  component: AnalyticsDashboard,
});

const subAdminMonitoringRoute = createRoute({
  getParentRoute: () => subdomainAdminRoute,
  path: "/monitoring",
  component: AppMonitoring,
});

const subAdminSettingsRoute = createRoute({
  getParentRoute: () => subdomainAdminRoute,
  path: "/settings",
  component: AdminSettings,
});

const subdomainAdminChildren = [
  subAdminIndexRoute,
  subAdminUsersRoute,
  subAdminUserDetailRoute,
  subAdminCompanionsRoute,
  subAdminCompanionDetailRoute,
  subAdminRevenueRoute,
  subAdminVerificationRoute,
  subAdminAnalyticsRoute,
  subAdminMonitoringRoute,
  subAdminSettingsRoute,
];

// ─── NotFound route ─────────────────────────────────────────

const notFoundRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/*",
  component: NotFound,
});

// ─── Build route tree based on subdomain ────────────────────

function buildRouteTree() {
  if (isAdminSubdomain()) {
    // On admin.talkbuddys.com → admin routes at root level
    return rootRoute.addChildren([
      subdomainAdminRoute.addChildren(subdomainAdminChildren),
      // Also include login so admin can authenticate
      loginRoute,
      notFoundRoute,
    ]);
  }

  // On talkbuddys.com → normal app + admin nested under /admin
  return rootRoute.addChildren([
    indexRoute,
    loginRoute,
    signupRoute,
    dashboardRoute,
    companionRoute,
    adminRoute.addChildren(adminChildren),
    notFoundRoute,
  ]);
}

const routeTree = buildRouteTree();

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
