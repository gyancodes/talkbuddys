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
import AdminDashboard from "../pages/AdminDashboard";
import NotFound from "../pages/not-found";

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

// NotFound route
const notFoundRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/*",
  component: NotFound,
});

// Companion Dashboard route
const companionRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/companion",
  component: CompanionDashboard,
});

// Admin Dashboard route
const adminRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/admin",
  component: AdminDashboard,
});

// Route tree
const routeTree = rootRoute.addChildren([
  indexRoute,
  loginRoute,
  signupRoute,
  dashboardRoute,
  companionRoute,
  adminRoute,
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
