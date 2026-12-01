/**
 * Site access code for nginx auth_request (127.0.0.1:9099).
 * Set PADDOCK_SITE_PASSWORD in the environment (never commit the value).
 */
import http from "node:http";
import { createHmac, timingSafeEqual } from "node:crypto";

const PORT = Number(process.env.PORT || 9099);
const PASSWORD = process.env.PADDOCK_SITE_PASSWORD || "";
const COOKIE = "paddock_gate";
const TTL_MS = 30 * 24 * 60 * 60 * 1000;
const SECRET = process.env.PADDOCK_GATE_SECRET || "paddock-gate-secret";

function sign(value) {
  return createHmac("sha256", SECRET).update(value).digest("base64url");
}

function setCookie(res) {
  const exp = Date.now() + TTL_MS;
  const payload = `${exp}`;
  const sig = sign(payload);
  const raw = `${payload}.${sig}`;
  res.setHeader(
    "Set-Cookie",
    `${COOKIE}=${raw}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${Math.floor(TTL_MS / 1000)}`,
  );
}

function cookieOk(req) {
  const raw = String(req.headers.cookie || "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE}=`))
    ?.slice(COOKIE.length + 1);
  if (!raw) return false;
  const [exp, sig] = raw.split(".");
  if (!exp || !sig || Date.now() > Number(exp)) return false;
  const expect = sign(exp);
  try {
    return timingSafeEqual(Buffer.from(sig), Buffer.from(expect));
  } catch {
    return false;
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => {
      data += chunk;
      if (data.length > 4096) reject(new Error("too large"));
    });
    req.on("end", () => resolve(data));
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host}`);

  if (req.method === "GET" && url.pathname === "/verify") {
    if (cookieOk(req)) {
      res.writeHead(204);
      res.end();
      return;
    }
    res.writeHead(401);
    res.end();
    return;
  }

  if (req.method === "POST" && url.pathname === "/login") {
    let password = "";
    try {
      const body = await readBody(req);
      const json = JSON.parse(body || "{}");
      password = String(json.password || "");
    } catch {
      res.writeHead(400);
      res.end();
      return;
    }
    if (!PASSWORD || password !== PASSWORD) {
      res.writeHead(401);
      res.end();
      return;
    }
    setCookie(res);
    res.writeHead(204);
    res.end();
    return;
  }

  res.writeHead(404);
  res.end();
});

server.listen(PORT, "127.0.0.1", () => {
  if (!PASSWORD) {
    console.warn("[paddock-gate] PADDOCK_SITE_PASSWORD is not set");
  }
  console.log(`[paddock-gate] listening on 127.0.0.1:${PORT}`);
});