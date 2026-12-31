import type { Instrumentation } from "next";

export const onRequestError: Instrumentation.onRequestError = (
  _error,
  _request,
  context,
) => {
  console.error(
    JSON.stringify({
      event: "next.request_error",
      router: context.routerKind,
      routeType: context.routeType,
      ...(context.routeType === "proxy" ? {} : { route: context.routePath }),
    }),
  );
};
