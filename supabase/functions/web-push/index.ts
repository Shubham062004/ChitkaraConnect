import { createClient } from "npm:@supabase/supabase-js@2.120.1";
import webpush from "npm:web-push@3.6.7";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization,x-client-info,apikey,content-type",
  "Cache-Control": "no-store",
};
const reply = (status: number, data: unknown = {}) =>
  Response.json(data, { headers, status });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return reply(200);
  if (req.method !== "POST") return reply(405);
  const db = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  try {
    const body = await req.json();
    let devices = [];
    if (body.subscribe === true) {
      const jwt = req.headers
        .get("authorization")
        ?.match(/^Bearer (\S+)$/i)?.[1];
      if (!jwt || !(await db.auth.getUser(jwt)).data.user) return reply(401);
    } else {
      // A random one-use delivery token links only to a server-created alert.
      if (typeof body.token !== "string" || !/^[a-f0-9-]{36}$/.test(body.token))
        return reply(403);
      const result = await db.rpc("claim_push", { p_token: body.token });
      if (result.error || !result.data?.length) return reply(403);
      devices = result.data;
    }
    const { data: pair, error } = await db.rpc("vapid_config", {
      p_pair: webpush.generateVAPIDKeys(),
    });
    if (error || !pair?.privateKey) return reply(503);
    if (body.subscribe === true)
      return reply(200, { publicKey: pair.publicKey });
    const vapidDetails = {
      subject: "https://chitkaraconnect.vercel.app",
      publicKey: pair.publicKey,
      privateKey: pair.privateKey,
    };
    await Promise.allSettled(
      devices.map(async (device: { endpoint: string }) => {
        const u = new URL(device.endpoint);
        if (
          u.protocol !== "https:" ||
          u.port ||
          u.username ||
          u.password ||
          !/^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/.test(
            u.hostname,
          )
        )
          return;
        // Empty push only. No personal or chat data sent to the browser provider.
        const request = webpush.generateRequestDetails(device, null, {
          TTL: 90,
          vapidDetails,
        });
        await fetch(u, {
          method: "POST",
          headers: request.headers,
          redirect: "error",
          signal: AbortSignal.timeout(5000),
        });
      }),
    );
    return reply(200);
  } catch {
    return reply(400);
  }
});
