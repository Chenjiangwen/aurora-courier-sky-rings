// Play-test server: `node serve.ts`, then open http://localhost:8080.
// Serves only the static files under game/, mirroring how the entry runs.
import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const gameDir = join(dirname(fileURLToPath(import.meta.url)), "game");
const mime: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".jpg": "image/jpeg",
  ".png": "image/png",
};

createServer((request, response) => {
  const pathname = (request.url ?? "/").split("?")[0];
  const relative = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const filePath = join(gameDir, relative);
  if (!filePath.startsWith(gameDir) || !existsSync(filePath)) {
    response.writeHead(404, { "content-type": "text/plain" });
    response.end("Aurora Courier: no such file");
    return;
  }
  response.writeHead(200, { "content-type": mime[extname(filePath)] ?? "application/octet-stream" });
  response.end(readFileSync(filePath));
}).listen(8080, () => console.log("Aurora Courier ready at http://localhost:8080"));
