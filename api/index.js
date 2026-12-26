import { studioStats } from "../stats.js";

const UPSTREAMS = {
  scratch: "https://api.scratch.mit.edu",
  site: "https://scratch.mit.edu",
  projects: "https://projects.scratch.mit.edu",
  cloud: "https://clouddata.scratch.mit.edu",
  uploads: "https://uploads.scratch.mit.edu",
};

const CORS_ORIGIN = process.env.ALLOWED_ORIGIN || "*";
const corsHeaders = {
  "Access-Control-Allow-Origin": CORS_ORIGIN,
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
  "Vary": "Origin",
};

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

function resolveTarget(path) {
  // Default: api.scratch.mit.edu
  let hostKey = "scratch";
  let upstreamPath = path;

  const prefixes = [
    ["_site/", "site"],
    ["_projects/", "projects"],
    ["_cloud/", "cloud"],
    ["_uploads/", "uploads"],
  ];

  for (const [prefix, key] of prefixes) {
    if (path.startsWith(prefix)) {
      hostKey = key;
      upstreamPath = path.slice(prefix.length);
      break;
    }
  }

  if (!upstreamPath || upstreamPath.length > 1800) return null;
  if (upstreamPath.startsWith("/") || upstreamPath.includes("\\") ||
      upstreamPath.split("/").some(part => part === "." || part === "..")) {
    return null;
  }

  // Avoid forwarding endpoints that are account/session-specific.
  const lowerPath = upstreamPath.toLowerCase();
  if (/(^|\/)(session|messages)(\/|$)/.test(lowerPath) ||
      lowerPath.includes("login") || lowerPath.includes("logout")) {
    return "blocked";
  }

  return new URL(upstreamPath, UPSTREAMS[hostKey] + "/");
}

export default {
  async fetch(request) {
    const requestUrl = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method !== "GET") {
      return json({ error: "Method not allowed", allowed: ["GET", "OPTIONS"] }, 405);
    }

    // vercel.json rewrites /api/<path> to /api?path=<path>
    const path = requestUrl.searchParams.get("path") || "";

    if (!path) {
      return json({
        name: "Scratch API Proxy",
        status: "ok",
        usage: {
          scratchApi: "/api/studios/52118039/managers?limit=40&offset=0",
          scratchSite: "/api/_site/site-api/comments/user/griffpatch/?page=1",
          projects: "/api/_projects/PROJECT_ID?token=",
          cloud: "/api/_cloud/logs?projectid=PROJECT_ID",
          uploads: "/api/_uploads/projects/thumbnails/PROJECT_ID.png",
        },
        note: "GET-only proxy. No cookies or login credentials are forwarded.",
      });
    }

    if (path === "stats") {
      const data = await studioStats();
      return json(data, 200, Object.values(data).includes(null) ? {} : {
        "Cache-Control": "public, max-age=0, s-maxage=120",
      });
    }
    const target = resolveTarget(path);
    if (target === "blocked") {
      return json({ error: "This account/session-specific endpoint is not available through this public proxy." }, 403);
    }
    if (!target) {
      return json({ error: "Invalid or unsupported path." }, 400);
    }

    // Preserve the caller's query parameters, excluding the internal rewrite parameter.
    for (const [key, value] of requestUrl.searchParams.entries()) {
      if (key !== "path") target.searchParams.append(key, value);
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    try {
      const upstreamResponse = await fetch(target, {
        method: "GET",
        headers: {
          "Accept": request.headers.get("Accept") || "application/json, text/plain, */*",
          "User-Agent": "Scratch-API-Proxy/1.0",
        },
        redirect: "follow",
        signal: controller.signal,
      });

      const body = await upstreamResponse.arrayBuffer();
      const contentType = upstreamResponse.headers.get("content-type") || "application/octet-stream";

      return new Response(body, {
        status: upstreamResponse.status,
        headers: {
          ...corsHeaders,
          "Content-Type": contentType,
          "Cache-Control": "public, max-age=30, s-maxage=60",
          "X-Proxy-Upstream-Status": String(upstreamResponse.status),
        },
      });
    } catch (error) {
      const timedOut = error?.name === "AbortError";
      return json({
        error: timedOut ? "Scratch API request timed out." : "Could not connect to Scratch API.",
        message: error?.message || String(error),
      }, 502);
    } finally {
      clearTimeout(timeout);
    }
  },
};
