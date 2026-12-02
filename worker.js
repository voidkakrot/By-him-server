addEventListener("fetch", (event) => {
  event.respondWith(handleRequest(event.request));
});

async function handleRequest(request) {
  const url = new URL(request.url);
  const BOT_TOKEN = "9264240260:AAHO9bJNh6T94sBIW2eIlLEimVWtqsPsHYLU";
  const CHAT_ID = "-1005676619479";

  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };

  if (request.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  
  if (request.method === "POST" && url.pathname === "/upload") {
    try {
      const formData = await request.formData();
      const videoFile = formData.get("video");

      const tgForm = new FormData();
      tgForm.append("chat_id", CHAT_ID);
      tgForm.append("video", videoFile);

      const tgRes = await fetch(`https://telegram.org{BOT_TOKEN}/sendVideo`, {
        method: "POST",
        body: tgForm,
      });
      const tgData = await tgRes.json();

      if (!tgData.ok) {
        return new Response(JSON.stringify({ error: tgData.description }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const fileId = tgData.result.video.file_id;
      const streamUrl = `${url.origin}/stream/${fileId}`;

      return new Response(JSON.stringify({ success: true, videoUrl: streamUrl }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    } catch (err) {
      return new Response(JSON.stringify({ error: err.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
  }

  
  if (request.method === "GET" && url.pathname.startsWith("/stream/")) {
    const fileId = url.pathname.replace("/stream/", "");
    const fileInfoRes = await fetch(`https://telegram.org{BOT_TOKEN}/getFile?file_id=${fileId}`);
    const fileInfo = await fileInfoRes.json();

    if (!fileInfo.ok) {
      return new Response("Video not found", { status: 404, headers: corsHeaders });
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

  return new Response("BY HIM Video Server is Running!", { headers: corsHeaders });
}
