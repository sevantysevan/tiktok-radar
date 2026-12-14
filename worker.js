
export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };

    const json = (data, status = 200) =>
      new Response(JSON.stringify(data), {
        status,
        headers: {
          ...cors,
          "Content-Type": "application/json"
        }
      });

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: cors });
    }

    if (!env.RADAR_DB) {
      return json({ error: "RADAR_DB is not connected" }, 500);
    }

    try {
      await env.RADAR_DB.batch([
        env.RADAR_DB.prepare(`
          CREATE TABLE IF NOT EXISTS bloggers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            url TEXT NOT NULL UNIQUE,
            username TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
          )
        `),
        env.RADAR_DB.prepare(`
          CREATE TABLE IF NOT EXISTS events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            blogger_url TEXT NOT NULL,
            video_url TEXT NOT NULL,
            description TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
          )
        `),
        env.RADAR_DB.prepare(`
          CREATE UNIQUE INDEX IF NOT EXISTS idx_events_unique_video
          ON events (blogger_url, video_url)
        `)
      ]);

      const url = new URL(request.url);
      const path = url.pathname;

      if (path === "/api/health") {
        return json({
          status: "ok",
          service: "TIKTOK RADAR",
          database: "connected",
          events: "ready"
        });
      }

      if (path === "/api/bloggers" && request.method === "GET") {
        const result = await env.RADAR_DB
          .prepare("SELECT * FROM bloggers ORDER BY id DESC")
          .all();

        return json(result.results);
      }

      if (path === "/api/bloggers" && request.method === "POST") {
        const body = await request.json();

        if (!body.url || !/^https?:\/\//i.test(body.url)) {
          return json({ error: "Valid profile URL required" }, 400);
        }

        await env.RADAR_DB.prepare(`
          INSERT OR IGNORE INTO bloggers (url, username)
          VALUES (?, ?)
        `).bind(
          body.url,
          body.username || null
        ).run();

        return json({ success: true });
      }

      if (path === "/api/events" && request.method === "GET") {
        const result = await env.RADAR_DB
          .prepare(`
            SELECT * FROM events
            ORDER BY id DESC
            LIMIT 100
          `)
          .all();

        return json(result.results);
      }

      if (path === "/api/events" && request.method === "POST") {
        const body = await request.json();

        if (
          typeof body.blogger_url !== "string" ||
          typeof body.video_url !== "string" ||
          !body.blogger_url.trim() ||
          !body.video_url.trim()
        ) {
          return json({
            error: "blogger_url and video_url are required"
          }, 400);
        }

        const result = await env.RADAR_DB.prepare(`
          INSERT OR IGNORE INTO events
          (blogger_url, video_url, description)
          VALUES (?, ?, ?)
        `).bind(
          body.blogger_url.trim(),
          body.video_url.trim(),
          body.description || ""
        ).run();

        return json({
          success: true,
          created: result.meta.changes > 0
        });
      }

      return json({ error: "Not found" }, 404);

    } catch (error) {
      return json({
        error: error.message || "Internal server error"
      }, 500);
    }
  }
};
