const SESSION_COOKIE = "__Host-gym_member_session";
const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;
const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function cookieValue(header, name) {
  for (const part of String(header || "").split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    if (part.slice(0, separator).trim() === name) {
      try {
        return decodeURIComponent(part.slice(separator + 1).trim());
      } catch {
        return "";
      }
    }
  }
  return "";
}

function clearSession(res) {
  res.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`,
  );
}

function sameOriginRequest(req) {
  const origin = req.headers.origin;
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  if (typeof origin !== "string" || typeof host !== "string") return false;
  try {
    const parsed = new URL(origin);
    return parsed.host.toLowerCase() === String(host).toLowerCase() && parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function tokenExpiry(token) {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
    if (!Number.isFinite(payload.exp)) return SESSION_MAX_AGE_SECONDS;
    return Math.max(0, Math.min(SESSION_MAX_AGE_SECONDS, payload.exp - Math.floor(Date.now() / 1000)));
  } catch {
    return SESSION_MAX_AGE_SECONDS;
  }
}

function responseBody(body) {
  if (body == null) return undefined;
  if (Buffer.isBuffer(body)) return body;
  if (typeof body === "string") return body;
  return JSON.stringify(body);
}

module.exports = async function handler(req, res) {
  const method = String(req.method || "GET").toUpperCase();
  if (!["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    res.setHeader("Allow", "GET, HEAD, POST, PUT, PATCH, DELETE");
    return res.status(405).json({ success: false, message: "Method not allowed" });
  }

  const pathParts = Array.isArray(req.query.path)
    ? req.query.path
    : typeof req.query.path === "string"
      ? [req.query.path]
      : [];
  if (pathParts.some((part) => !part || part === "." || part === ".." || part.includes("/"))) {
    return res.status(400).json({ success: false, message: "Invalid API path" });
  }
  const path = pathParts.map((part) => encodeURIComponent(part)).join("/");

  if (path === "auth/logout" && method === "POST") {
    if (!sameOriginRequest(req)) return res.status(403).json({ success: false, message: "Request origin not allowed" });
    clearSession(res);
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({ success: true });
  }

  if (UNSAFE_METHODS.has(method) && !sameOriginRequest(req)) {
    return res.status(403).json({ success: false, message: "Request origin not allowed" });
  }

  const apiOrigin = String(process.env.GYM_API_ORIGIN || "").trim().replace(/\/+$/, "").replace(/\/api$/i, "");
  if (!/^https:\/\//i.test(apiOrigin)) {
    return res.status(503).json({ success: false, message: "Member API is not configured" });
  }

  if (path === "auth/admin/login" || path === "auth/super-admin/login" || path === "auth/provider/login" || path === "auth/staff/login") {
    return res.status(404).json({ success: false, message: "Not found" });
  }

  const sessionToken = cookieValue(req.headers.cookie, SESSION_COOKIE);
  const headers = new Headers();
  const contentType = req.headers["content-type"];
  const accept = req.headers.accept;
  if (typeof contentType === "string") headers.set("content-type", contentType);
  if (typeof accept === "string") headers.set("accept", accept);
  if (sessionToken) headers.set("authorization", `Bearer ${sessionToken}`);
  // Never forward a browser-supplied Authorization value. The web session cookie
  // is the only credential accepted by this bridge.

  const queryIndex = String(req.url || "").indexOf("?");
  const query = queryIndex >= 0 ? String(req.url).slice(queryIndex) : "";
  const upstreamUrl = `${apiOrigin}/api/${path}${query}`;
  let body;
  if (!["GET", "HEAD"].includes(method) && req.body !== undefined) {
    body = responseBody(req.body);
    if (body && typeof body === "string" && !headers.has("content-type")) {
      headers.set("content-type", "application/json");
    }
  }

  try {
    const upstream = await fetch(upstreamUrl, { method, headers, body, redirect: "manual" });
    const upstreamType = upstream.headers.get("content-type");
    res.setHeader("Cache-Control", "no-store");
    if (upstreamType) res.setHeader("Content-Type", upstreamType);

    const isMemberAuth = path === "auth/login" || path === "auth/register";
    if (isMemberAuth && upstream.ok) {
      const payload = await upstream.json();
      if (typeof payload.token === "string" && payload.token.length > 0) {
        const maxAge = tokenExpiry(payload.token);
        if (maxAge > 0) {
          res.setHeader(
            "Set-Cookie",
            `${SESSION_COOKIE}=${encodeURIComponent(payload.token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`,
          );
        }
      }
      delete payload.token;
      return res.status(upstream.status).json(payload);
    }

    if (upstream.status === 401 && sessionToken) clearSession(res);
    const bytes = Buffer.from(await upstream.arrayBuffer());
    return res.status(upstream.status).send(bytes);
  } catch {
    return res.status(502).json({ success: false, message: "Member API is temporarily unavailable" });
  }
};
