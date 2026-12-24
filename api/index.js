
const STUDIO_ID = "52118039";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json; charset=utf-8"
};

export default {
  async fetch(request) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders
      });
    }

    if (request.method !== "GET") {
      return json({ error: "Method not allowed" }, 405);
    }

    let upstream;

    const studioMatch = url.pathname.match(
      /^\/api\/studios\/(\d+)\/(managers|curators)$/
    );

    const userMatch = url.pathname.match(
      /^\/api\/users\/([a-zA-Z0-9_-]+)$/
    );

    if (studioMatch && studioMatch[1] === STUDIO_ID) {
      const role = studioMatch[2];

      const limit = Math.min(
        Math.max(Number(url.searchParams.get("limit") || 40), 1),
        40
      );

      const offset = Math.max(
        Number(url.searchParams.get("offset") || 0),
        0
      );

      upstream =
        `https://api.scratch.mit.edu/studios/${STUDIO_ID}/${role}` +
        `?limit=${limit}&offset=${offset}`;

    } else if (userMatch) {
      const username = encodeURIComponent(userMatch[1]);

      upstream =
        `https://api.scratch.mit.edu/users/${username}`;

    } else {
      return json({ error: "Not found" }, 404);
    }

    try {
      const response = await fetch(upstream, {
        headers: {
          "Accept": "application/json",
          "User-Agent": "StudioMembers/1.0"
        }
      });

      const body = await response.text();

      return new Response(body, {
        status: response.status,
        headers: {
          ...corsHeaders,
          "Cache-Control": "public, max-age=60"
        }
      });

    } catch (error) {
      return json({
        error: "Scratch API connection failed",
        message: error.message
      }, 502);
    }
  }
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: corsHeaders
  });
}
