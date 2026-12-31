import "server-only";
import { isConfigured } from "./schema";
import { server } from "./server";

export function configuredOperator(id: string) {
  return Boolean(id && id === process.env.RECOVERY_ADMIN_USER_ID);
}

export function enabled() {
  return (
    isConfigured() &&
    process.env.RECOVERY_ENABLED === "true" &&
    Boolean(process.env.SUPABASE_RECOVERY_SECRET_KEY) &&
    [
      process.env.RECOVERY_ADMIN_USER_ID,
      process.env.RECOVERY_ADMIN_FACTOR_ID,
    ].every((value) =>
      /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value ?? ""),
    )
  );
}

export async function operator() {
  if (!isConfigured()) return null;
  const db = await server();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user?.email || !configuredOperator(user.id)) return null;
  const { data: state, error } = await db.rpc("operator_status");
  if (error || !state) return null;
  const factors =
    user.factors?.filter(
      (f) => f.status === "verified" && f.factor_type === "totp",
    ) ?? [];
  const pinned = factors.find(
    (f) => f.id === process.env.RECOVERY_ADMIN_FACTOR_ID,
  );
  return {
    id: user.id,
    email: user.email,
    state,
    canEnroll: state === "unassigned" && factors.length === 0,
    authorized: enabled() && state === "authorized" && Boolean(pinned),
  };
}
