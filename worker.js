// BY HIM — Telegram → Firebase auto-sync + video streaming
// ⚠️ التوكن لازم يتحط كـ Secret باسم BOT_TOKEN (Settings → Variables → Secret)، مش جوه الكود.
const FIREBASE_DB_URL = "https://omqr-8a2ba-default-rtdb.firebaseio.com";
const TOKEN = (typeof BOT_TOKEN !== "undefined" && BOT_TOKEN) || "9264240260:AAEYT4rkF1rOq9v

Id7p4uuRYDa9x6xRWvGU";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Range",
  "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges, Content-Type",
};

addEventListener("fetch", (event) => {
  event.respondWith(
    handleRequest(event.request).catch(
      (e) => new Response("Error: " + e.message, { status: 500, headers: CORS })
    )
  );
});

// file_path بيفضل صالح حوالي ساعة، فبنكاشيه عشان كل Range request مايعملش getFile جديد
const PATH_CACHE = new Map();
async function tgFilePath(fileId) {
  const hit = PATH_CACHE.get(fileId);
  if (hit && hit.exp > Date.now()) return hit.path;
  const r = await fetch("https://api.telegram.org/bot" + TOKEN + "/getFile?file_id=" + encodeURIComponent(fileId));
  const j = await r.json();
  if (!j.ok || !j.result || !j.result.file_path) return null;
  PATH_CACHE.set(fileId, { path: j.result.file_path, exp: Date.now() + 50 * 60 * 1000 });
  return j.result.file_path;
}

async function proxyFile(request, fileId, kind) {
  if (!/^[A-Za-z0-9_-]{10,200}$/.test(fileId)) return new Response("Bad file id", { status: 400, headers: CORS });
  const path = await tgFilePath(fileId);
  if (!path) {
    // أكبر من 20MB (حد Bot API) أو ملف مش موجود
    return new Response("File not available via Bot API (over 20MB?) — use embed mode", { status: 404, headers: CORS });
  }
  const h = new Headers();
  const range = request.headers.get("Range");
  if (range) h.set("Range", range);
  const up = await fetch("https://api.telegram.org/file/bot" + TOKEN + "/" + path, {
    method: request.method === "HEAD" ? "HEAD" : "GET",
    headers: h,
  });
  const out = new Headers(up.headers);
  for (const k in CORS) out.set(k, CORS[k]);
  out.set("Accept-Ranges", "bytes");
  if (kind === "video") {
    const ext = (path.split(".").pop() || "").toLowerCase();
    out.set("Content-Type", ext === "webm" ? "video/webm" : "video/mp4");
    out.set("Cache-Control", "public, max-age=3600");
  } else {
    out.set("Cache-Control", "public, max-age=86400");
  }
  return new Response(up.body, { status: up.status, headers: out });
}

async function handleRequest(request) {
  const url = new URL(request.url);

  if (request.method === "OPTIONS") return new Response(null, { headers: CORS });

  // 1) استقبال الفيديو من القناة
  if (request.method === "POST" && url.pathname === "/telegram-webhook") {
    try {
      const update = await request.json();
      const post = update.channel_post || update.message;
      let media = post && (post.video || post.document || post.video_note);
      if (media && post.document && !/^video\//.test(media.mime_type || "")) media = null;

      if (media) {
        const th = media.thumbnail || media.thumb;
        const user = post.chat && post.chat.username ? post.chat.username : "";
        const lecture = {
          title: post.caption || media.file_name || "محاضرة جديدة",
          videoUrl: url.origin + "/stream/" + media.file_id,
          tgEmbedUrl: user ? "https://t.me/" + user + "/" + post.message_id + "?embed=1" : "",
          thumb: th ? url.origin + "/thumb/" + th.file_id : "",
          duration: media.duration || 0,
          size: media.file_size || 0,
          createdAt: Date.now(),
        };
        await fetch(FIREBASE_DB_URL + "/lectures.json", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(lecture),
        });
      }
      return new Response("OK", { status: 200 });
    } catch (e) {
      return new Response("Error", { status: 200 });
    }
  }

  // 2) بث الفيديو (بيدعم Range عشان التقديم والتأخير)
  if ((request.method === "GET" || request.method === "HEAD") && url.pathname.startsWith("/stream/"))
    return proxyFile(request, url.pathname.slice(8), "video");

  // 3) الصورة المصغّرة
  if ((request.method === "GET" || request.method === "HEAD") && url.pathname.startsWith("/thumb/"))
    return proxyFile(request, url.pathname.slice(7), "thumb");

  return new Response("BY HIM Telegram Auto-Sync Server is Running!", { headers: CORS });
}
