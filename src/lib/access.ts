export type Access = "admin" | "guest" | "incomplete" | "complete";
export function routeFor(path: string, access: Access) {
  if (path === "/policies") return null;
  const admin = path === "/admin" || path.startsWith("/admin/");
  if (access === "admin") return admin ? null : "/admin";
  const authPage = path === "/login" || path === "/signup";
  if (access === "guest") return authPage || path === "/" ? null : "/login";
  if (access === "incomplete")
    return path === "/onboarding" ? null : "/onboarding";
  return admin || authPage || path === "/" || path === "/onboarding"
    ? "/discover"
    : null;
}
