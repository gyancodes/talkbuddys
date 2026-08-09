import {
  createRouter,
  createRoute,
  createRootRoute,
} from "@tanstack/react-router";
import { Outlet } from "@tanstack/react-router";
import Home from "../pages/Home";
import AuthPage from "../pages/Auth";
import ForgotPassword from "../pages/ForgotPassword";
import ResetPassword from "../pages/ResetPassword";
import Dashboard from "../pages/Dashboard";
import CompanionDashboard from "../pages/CompanionDashboard";
import NotFound from "../pages/not-found";
import TermsOfUse from "../pages/legal/TermsOfUse";
import PrivacyPolicy from "../pages/legal/PrivacyPolicy";
import PaymentPolicy from "../pages/legal/PaymentPolicy";
import CommunityGuidelines from "../pages/legal/CommunityGuidelines";
import Safety from "../pages/legal/Safety";
import DeletionRequest from "../pages/legal/DeletionRequest";
import CSAEPolicy from "../pages/legal/CSAEPolicy";

// Import Admin as a Module
import * as Admin from "../pages/admin";

import { AppLayout } from "../components/AppLayout";
import { isAdminSubdomain } from "../lib/subdomain";

// ─── Root route ──────────────────────────────────────────────
const rootRoute = createRootRoute({
  component: () => (
    <AppLayout>
      <Outlet />
    </AppLayout>
  ),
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

const forgotPasswordRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/forgot-password",
  component: ForgotPassword,
});

const resetPasswordRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/reset-password",
  component: ResetPassword,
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

// ─── Legal Routes ───────────────────────────────────────────

const termsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/terms-of-use",
  component: TermsOfUse,
});

const privacyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/privacy-policy",
  component: PrivacyPolicy,
});

const paymentPolicyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/payment-policy",
  component: PaymentPolicy,
});

const communityGuidelinesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/community-guidelines",
  component: CommunityGuidelines,
});

const safetyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/safety",
  component: Safety,
});

const deletionRequestRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/deletion-request",
  component: DeletionRequest,
});

const csaePolicyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/csae-policy",
  component: CSAEPolicy,
});

// ─── Admin Routes (nested under /admin on main domain) ──────

const adminRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/admin",
  component: () => (
    <Admin.AdminLayout>
      <Outlet />
    </Admin.AdminLayout>
  ),
});

const adminIndexRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "/",
  component: Admin.AdminOverview,
});

const adminUsersRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "users",
  component: Admin.UserManagement,
});

const adminUserDetailRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "users/$userId",
  component: function AdminUserDetailPage() {
    const { userId } = adminUserDetailRoute.useParams();
    return <Admin.UserDetail userId={userId} />;
  },
});

const adminCompanionsRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "companions",
  component: Admin.CompanionManagement,
});

const adminCompanionDetailRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "companions/$companionId",
  component: function AdminCompanionDetailPage() {
    const { companionId } = adminCompanionDetailRoute.useParams();
    return <Admin.UserDetail userId={companionId} />;
  },
});

const adminRevenueRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "revenue",
  component: Admin.RevenueManagement,
});

const adminVerificationRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "verification",
  component: Admin.VerificationQueue,
});

const adminMonitoringRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "monitoring",
  component: Admin.AppMonitoring,
});

const adminSettingsRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "settings",
  component: Admin.AdminSettings,
});

const adminPayoutsRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "payouts",
  component: Admin.PayoutManagement,
});

const adminReportsRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "reports",
  component: Admin.ReportManagement,
});

const adminPushNotificationsRoute = createRoute({
  getParentRoute: () => adminRoute,
  path: "push-notifications",
  component: Admin.PushNotifications,
});

const adminChildren = [
  adminIndexRoute,
  adminUsersRoute,
  adminUserDetailRoute,
  adminCompanionsRoute,
  adminCompanionDetailRoute,
  adminRevenueRoute,
  adminVerificationRoute,
  adminMonitoringRoute,
  adminSettingsRoute,
  adminPayoutsRoute,
  adminReportsRoute,
  adminPushNotificationsRoute,
];

// ─── Subdomain Admin Routes (at root level on admin.*) ──────

const subdomainAdminRoute = createRoute({
  id: "subdomain-admin-layout",
  getParentRoute: () => rootRoute,
  component: () => (
    <Admin.AdminLayout>
      <Outlet />
    </Admin.AdminLayout>
  ),
});

const adminLoginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/login",
  component: Admin.AdminLogin,
});

const subAdminIndexRoute = createRoute({
  getParentRoute: () => subdomainAdminRoute,
  path: "/",
  component: Admin.AdminOverview,
});

const subAdminUsersRoute = createRoute({
  getParentRoute: () => subdomainAdminRoute,
  path: "/users",
  component: Admin.UserManagement,
});

const subAdminUserDetailRoute = createRoute({
  getParentRoute: () => subdomainAdminRoute,
  path: "/users/$userId",
  component: function SubAdminUserDetailPage() {
    const { userId } = subAdminUserDetailRoute.useParams();
    return <Admin.UserDetail userId={userId} />;
  },
});

const subAdminCompanionsRoute = createRoute({
  getParentRoute: () => subdomainAdminRoute,
  path: "/companions",
  component: Admin.CompanionManagement,
});

const subAdminCompanionDetailRoute = createRoute({
  getParentRoute: () => subdomainAdminRoute,
  path: "/companions/$companionId",
  component: function SubAdminCompanionDetailPage() {
    const { companionId } = subAdminCompanionDetailRoute.useParams();
    return <Admin.UserDetail userId={companionId} />;
  },
});

const subAdminRevenueRoute = createRoute({
  getParentRoute: () => subdomainAdminRoute,
  path: "/revenue",
  component: Admin.RevenueManagement,
});

const subAdminVerificationRoute = createRoute({
  getParentRoute: () => subdomainAdminRoute,
  path: "/verification",
  component: Admin.VerificationQueue,
});

const subAdminMonitoringRoute = createRoute({
  getParentRoute: () => subdomainAdminRoute,
  path: "/monitoring",
  component: Admin.AppMonitoring,
});

const subAdminSettingsRoute = createRoute({
  getParentRoute: () => subdomainAdminRoute,
  path: "/settings",
  component: Admin.AdminSettings,
});

const subAdminPayoutsRoute = createRoute({
  getParentRoute: () => subdomainAdminRoute,
  path: "/payouts",
  component: Admin.PayoutManagement,
});

const subAdminReportsRoute = createRoute({
  getParentRoute: () => subdomainAdminRoute,
  path: "/reports",
  component: Admin.ReportManagement,
});

const subAdminPushNotificationsRoute = createRoute({
  getParentRoute: () => subdomainAdminRoute,
  path: "/push-notifications",
  component: Admin.PushNotifications,
});

const subdomainAdminChildren = [
  subAdminIndexRoute,
  subAdminUsersRoute,
  subAdminUserDetailRoute,
  subAdminCompanionsRoute,
  subAdminCompanionDetailRoute,
  subAdminRevenueRoute,
  subAdminVerificationRoute,
  subAdminMonitoringRoute,
  subAdminSettingsRoute,
  subAdminPayoutsRoute,
  subAdminReportsRoute,
  subAdminPushNotificationsRoute,
];

// ─── NotFound route ─────────────────────────────────────────

const notFoundRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "*",
  component: NotFound,
});

// ─── Build route tree based on subdomain ────────────────────

function buildRouteTree() {
  if (isAdminSubdomain()) {
    // On admin.talkbuddys.com → admin routes at root level
    return rootRoute.addChildren([
      subdomainAdminRoute.addChildren(subdomainAdminChildren),
      // Specialized admin login for the subdomain
      adminLoginRoute,
      notFoundRoute,
    ]);
  }

  // On talkbuddys.com → normal app + admin nested under /admin
  return rootRoute.addChildren([
    indexRoute,
    loginRoute,
    signupRoute,
    forgotPasswordRoute,
    resetPasswordRoute,
    dashboardRoute,
    companionRoute,
    termsRoute,
    privacyRoute,
    paymentPolicyRoute,
    communityGuidelinesRoute,
    safetyRoute,
    deletionRequestRoute,
    csaePolicyRoute,
    adminRoute.addChildren(adminChildren),
    notFoundRoute,
  ]);
}

const routeTree = buildRouteTree();

// Create router
const router = createRouter({
  routeTree,
  defaultPreload: "intent",
  scrollRestoration: true,
});

export default router;

// Register the router for type safety
declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
