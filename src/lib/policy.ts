export function policy(
  nonce: string,
  api: string | undefined,
  development: boolean,
) {
  const origin = api && /^https?:\/\//.test(api) ? new URL(api).origin : "";
  const socket = origin.replace(/^http/, "ws");
  return [
    "default-src 'self'",
    "script-src 'self' 'nonce-" +
      nonce +
      "' 'strict-dynamic'" +
      (development ? " 'unsafe-eval'" : ""),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: " + origin,
    "connect-src 'self' " +
      origin +
      " " +
      socket +
      (development ? " ws://localhost:* ws://127.0.0.1:*" : ""),
    "media-src 'self' blob:",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
  ].join("; ");
}
