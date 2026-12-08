import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import quoteHandler from "../artifacts/web/api/quote.js";
import chatHandler from "../artifacts/web/api/ai/chat.js";
import vercelConfig from "../vercel.json" with { type: "json" };

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../artifacts/web/dist/public",
);
const port = Number(process.env.PREVIEW_PORT || 4175);

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".pdf": "application/pdf",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".ico": "image/x-icon",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
};

function adaptResponse(nodeRes) {
  const headers = {};
  return {
    statusCode: 200,
    headers,
    setHeader(name, value) {
      headers[name] = value;
    },
    getHeader(name) {
      return headers[name];
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      if (!headers["Content-Type"]) headers["Content-Type"] = "application/json; charset=utf-8";
      nodeRes.writeHead(this.statusCode, headers);
      nodeRes.end(JSON.stringify(body));
    },
    end(body) {
      nodeRes.writeHead(this.statusCode, headers);
      nodeRes.end(body);
    },
  };
}

function sendFile(res, file, status = 200) {
  const type = types[path.extname(file)] || "application/octet-stream";
  res.writeHead(status, { "Content-Type": type });
  fs.createReadStream(file).pipe(res);
}

function resolveStatic(pathname) {
  const decoded = decodeURIComponent(pathname.split("?")[0]);
  const candidates = [
    path.join(root, decoded),
    path.join(root, decoded, "index.html"),
    path.join(root, `${decoded.replace(/\/$/, "")}.html`),
  ];
  for (const file of candidates) {
    if (!file.startsWith(root)) continue;
    if (fs.existsSync(file) && fs.statSync(file).isFile()) return file;
  }
  return null;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://127.0.0.1");
  if (url.pathname === "/api/quote" || url.pathname === "/api/ai/chat") {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const raw = Buffer.concat(chunks).toString("utf8");
    try {
      req.body = raw ? JSON.parse(raw) : {};
    } catch {
      req.body = null;
    }
    const adapted = adaptResponse(res);
    const handler = url.pathname === "/api/quote" ? quoteHandler : chatHandler;
    try {
      await handler(req, adapted);
    } catch (error) {
      if (!res.headersSent) {
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Server error" }));
      }
      console.error(error);
    }
    return;
  }

  const redirect = (vercelConfig.redirects || []).find((item) => item.source === url.pathname);
  if (redirect) {
    res.writeHead(redirect.permanent ? 301 : 302, { Location: redirect.destination + url.search });
    res.end();
    return;
  }

  const file = resolveStatic(url.pathname);
  if (file) {
    sendFile(res, file, 200);
    return;
  }
  sendFile(res, path.join(root, "404.html"), 404);
});

server.listen(port, "127.0.0.1", () => {
  console.log(`preview http://127.0.0.1:${port}`);
});
