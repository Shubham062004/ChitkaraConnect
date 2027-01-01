import { createClient } from "npm:@supabase/supabase-js@2.120.1";

const settings = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
};
const reply = (status: number, error?: string) =>
  Response.json(error ? { error } : { deleted: true }, { status });

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return reply(405, "Method not allowed.");
  const token = request.headers.get("Authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return reply(401, "Please log in again.");

  const url = Deno.env.get("SUPABASE_URL")!;
  const auth = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, settings);
  const { data: { user }, error: accountError } = await auth.auth.getUser(token);
  if (accountError || !user?.email) return reply(401, "Please log in again.");

  const body = await request.json().catch(() => null);
  if (body?.confirmation !== "DELETE" || typeof body.password !== "string" ||
    body.password.length < 8 || body.password.length > 128)
    return reply(400, "Enter your password and type DELETE.");

  const { data: verified, error: passwordError } = await auth.auth.signInWithPassword({
    email: user.email,
    password: body.password,
  });
  if (passwordError?.status === 429) return reply(429, "Wait a few minutes before retrying.");
  if (passwordError || verified.user?.id !== user.id)
    return reply(403, "Check your password and try again.");

  await auth.auth.signOut({ scope: "local" });

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, settings);
  // Read only this member's object names. Remove bytes through the Storage API
  // before deleting the Auth row, which owns these objects.
  const failed = () => reply(503, "Could not finish deleting your account. Try again.");
  for (let batch = 0; batch < 20; batch++) {
    const {data: objects, error} = await admin.rpc("account_storage", {p_user:user.id});
    if (error || !Array.isArray(objects)) return failed();
    if (!objects.length) {
      const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
      return deleteError ? failed() : reply(200);
    }
    for (const bucket of ["avatars", "chat-images", "chat-files"]) {
      const paths = objects.filter((object) => object.bucket_id === bucket).map((object) => object.name);
      if (!paths.length) continue;
      const {error: removalError} = await admin.storage.from(bucket).remove(paths);
      if (removalError) return failed();
    }
  }
  return failed();
});
