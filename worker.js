addEventListener("fetch", (event) => {
  event.respondWith(handleRequest(event.request));
});

async function handleRequest(request) {
  const url = new URL(request.url);
  const BOT_TOKEN = "9264240260:AAHO9bJNh6T94sBIW2eIlLEimVWtqsPsHYLU";
  const CHAT_ID = "-1005676619479";
addEventListener("fetch", (event) => {
  event.respondWith(handleRequest(event.request));
});

async function handleRequest(request) {
  const url = new URL(request.url);
  const BOT_TOKEN = "9264240260:AAHAi7T2v-bwqC uenTKwnX5TYMqZvZXWdfw";
  // رابط قاعدة بيانات Firebase Realtime Database بتاعتك (هتلاقيه في إعدادات Firebase)
  const FIREBASE_DB_URL = "https://firebaseio.com";

  // 1. استقبال أي فيديو جديد تنشره في قناة التليجرام أوتوماتيك (Webhook)
  if (request.method === "POST" && url.pathname === "/telegram-webhook") {
    try {
      const update = await request.json();
      const post = update.channel_post || update.message;

      if (post && post.video) {
        const title = post.caption || "محاضرة جديدة";
        const fileId = post.video.file_id;
        const messageId = post.message_id;
        const chatUsername = post.chat.username; // لو القناة عامة أو رابط التضمين

        // حفظ المحاضرة مباشرة في Firebase عشان تظهر في صفحة الطالب
        const lectureData = {
          title: title,
          videoUrl: `${url.origin}/stream/${fileId}`,
          tgEmbedUrl: chatUsername ? `https://t.me{chatUsername}/${messageId}?embed=1` : "",
          createdAt: Date.now(),
        };

        await fetch(`${FIREBASE_DB_URL}/lectures.json`, {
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

  // 2. مسار البث المباشر للفيديوهات (للفيديوهات المضغوطة أقل من 20 ميجا)
  if (request.method === "GET" && url.pathname.startsWith("/stream/")) {
    const fileId = url.pathname.replace("/stream/", "");
    const fileInfoRes = await fetch(`https://telegram.org{BOT_TOKEN}/getFile?file_id=${fileId}`);
    const fileInfo = await fileInfoRes.json();

    if (!fileInfo.ok) {
      return new Response("Video too big for direct bot API, use embed mode", { status: 400 });
    }

    const filePath = fileInfo.result.file_path;
    const videoResponse = await fetch(`https://telegram.org{BOT_TOKEN}/${filePath}`, {
      headers: { Range: request.headers.get("Range") || "" },
    });

    const responseHeaders = new Headers(videoResponse.headers);
    responseHeaders.set("Access-Control-Allow-Origin", "*");
    return new Response(videoResponse.body, {
      status: videoResponse.status,
      headers: responseHeaders,
    });
  }

  return new Response("BY HIM Telegram Auto-Sync Server is Running!");
}
