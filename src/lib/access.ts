export const resetCookie = "cc-recovery";
export type Access = "recovery" | "guest" | "incomplete" | "complete";

export function routeFor(path: string, access: Access) {
  if (access === "recovery")
    return path === "/change-password" ? null : "/change-password";
  if (path === "/change-password" && access === "complete") return "/discover";
  const authPage =
    path === "/login" || path === "/signup" || path === "/forgot-password";
  if (access === "guest") return authPage || path === "/" ? null : "/login";
  if (access === "incomplete")
    return path === "/onboarding" ? null : "/onboarding";
  return authPage || path === "/" || path === "/onboarding"
    ? "/discover"
    : null;
}
