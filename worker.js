addEventListener("fetch", (event) => {
  event.respondWith(handleRequest(event.request));
});

async function handleRequest(request) {
  const url = new URL(request.url);
  const BOT_TOKEN = "9264240260:AAF7XVR4GMGWA1nGC1zQA82wGSGBGpJYwmo";
  const FIREBASE_DB_URL = "https://omqr-8a2ba-default-rtdb.firebaseio.com";

  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };

  if (request.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // 1. استقبال الفيديو أو الملف من تليجرام أوتوماتيك
  if (request.method === "POST" && url.pathname === "/telegram-webhook") {
    try {
      const update = await request.json();
      const post = update.channel_post || update.message;
      const media = post && (post.video || post.document);

      if (media) {
        const title = post.caption || media.file_name || "محاضرة جديدة";
        const fileId = media.file_id;
        const messageId = post.message_id;
        const chatUsername = post.chat.username || "";

        const lectureData = {
          title: title,
          videoUrl: url.origin + "/stream/" + fileId,
          tgEmbedUrl: chatUsername ? "https://t.me/" + chatUsername + "/" + messageId + "?embed=1" : "",

          createdAt: Date.now(),
        };

        await fetch(FIREBASE_DB_URL + "/lectures.json", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(lectureData),
        });
      }
      return new Response("OK", { status: 200 });
    } catch (e) {
      return new Response("Error", { status: 200 });
    }
  }

  // 2. مسار البث المباشر للفيديوهات
  if (request.method === "GET" && url.pathname.startsWith("/stream/")) {
    const fileId = url.pathname.replace("/stream/", "");
    const fileInfoRes = await fetch("https://telegram.org" + BOT_TOKEN + "/getFile?file_id=" + fileId);
    const fileInfo = await fileInfoRes.json();

    if (!fileInfo.ok) {
      return new Response("Video too big for direct bot API, use embed mode", { status: 400, headers: corsHeaders });
    }

    const filePath = fileInfo.result.file_path;
    const videoResponse = await fetch("https://telegram.org" + BOT_TOKEN + "/" + filePath, {
      headers: { Range: request.headers.get("Range") || "" },
    });

    const responseHeaders = new Headers(videoResponse.headers);
    responseHeaders.set("Access-Control-Allow-Origin", "*");
    return new Response(videoResponse.body, {
      status: videoResponse.status,
      headers: responseHeaders,
    });
  }

  return new Response("BY HIM Telegram Auto-Sync Server is Running!", { headers: corsHeaders });
}
