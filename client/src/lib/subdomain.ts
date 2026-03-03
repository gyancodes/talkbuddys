/**
 * Subdomain detection utility.
 * Returns true when the app is running on admin.talkbuddys.com
 * or admin.localhost (for local dev).
 */
export function isAdminSubdomain(): boolean {
  const hostname = window.location.hostname;
  return hostname.startsWith("admin.");
}

/**
 * Returns the base path prefix for admin routes.
 * - On admin subdomain  → "" (routes are at root: /, /users, etc.)
 * - On main domain      → "/admin" (routes are nested: /admin, /admin/users, etc.)
 */
export function getAdminBasePath(): string {
  return isAdminSubdomain() ? "" : "/admin";
}
