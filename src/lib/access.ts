export type Access = "guest" | "incomplete" | "complete";

export function routeFor(path: string, access: Access) {
  const authPage = path === "/login" || path === "/signup";
  if (access === "guest") return authPage ? null : "/login";
  if (access === "incomplete")
    return path === "/onboarding" ? null : "/onboarding";
  return authPage || path === "/" || path === "/onboarding"
    ? "/discover"
    : null;
}
