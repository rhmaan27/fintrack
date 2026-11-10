//server statis tanpa dependensi. mgit add web toolselayani akar repositori supaya /core/... dan /web/... sama-sama tersedia.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const PORT = Number(process.env.PORT ?? 3000);
const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};

const server = createServer(async (request, response) => {
  const { pathname } = new URL(request.url, "http://localhost");
  if (pathname === "/") {
    response.writeHead(302, { Location: "/web/" }).end();
    return;
  }

  let file_path = join(ROOT, normalize(decodeURIComponent(pathname)));
  if (!file_path.startsWith(ROOT)) {
    response.writeHead(403).end();
    return;
  }
  if (pathname.endsWith("/")) {
    file_path = join(file_path, "index.html");
  }

  try {
    const content = await readFile(file_path);
    const mime_type = MIME_TYPES[extname(file_path)] ?? "application/octet-stream";
    response.writeHead(200, { "Content-Type": mime_type }).end(content);
  } catch {
    response.writeHead(404).end("Tidak ditemukan");
  }
});

server.listen(PORT, () => {
  console.log(`Fintrack: http://localhost:${PORT}/web/`);
});