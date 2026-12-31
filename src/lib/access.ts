export type Access = "guest" | "incomplete" | "complete";

export function routeFor(path: string, access: Access) {
  const authPage =
    path === "/login" || path === "/signup" || path === "/forgot-password";
  if (access === "guest") return authPage || path === "/" ? null : "/login";
  if (access === "incomplete")
    return path === "/onboarding" ? null : "/onboarding";
  return authPage || path === "/" || path === "/onboarding"
    ? "/discover"
    : null;
}
