import http from "node:http";
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(root, "public");
const dataDir = process.env.DATA_DIR || path.join(root, "data");
const dataFile = path.join(dataDir, "hearts.json");
const port = Number(process.env.PORT || 3000);

let state = { count: 0, updatedAt: null };
let writeQueue = Promise.resolve();
const subscribers = new Set();

const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

async function loadState() {
  await fs.mkdir(dataDir, { recursive: true });
  try {
    const saved = JSON.parse(await fs.readFile(dataFile, "utf8"));
    if (Number.isSafeInteger(saved.count) && saved.count >= 0) {
      state = { count: saved.count, updatedAt: saved.updatedAt || null };
    }
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.warn("Could not read the saved heart count; starting from zero.");
    }
  }
}

async function persist(nextState) {
  const temporaryFile = `${dataFile}.${randomUUID()}.tmp`;
  await fs.writeFile(temporaryFile, `${JSON.stringify(nextState, null, 2)}\n`, "utf8");
  await fs.rename(temporaryFile, dataFile);
}

function sendJson(response, statusCode, value) {
  response.writeHead(statusCode, {
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(JSON.stringify(value));
}

function publishCount() {
  const message = `event: count\ndata: ${JSON.stringify(state)}\n\n`;
  for (const response of subscribers) response.write(message);
}

function addHeart() {
  const operation = writeQueue.then(async () => {
    const nextState = { count: state.count + 1, updatedAt: new Date().toISOString() };
    await persist(nextState);
    state = nextState;
    publishCount();
    return nextState;
  });
  writeQueue = operation.catch(() => {});
  return operation;
}

async function serveFile(request, response, pathname) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    sendJson(response, 400, { error: "Invalid path" });
    return;
  }

  const relativePath = decodedPath === "/" ? "index.html" : decodedPath.slice(1);
  const filePath = path.resolve(publicDir, relativePath);
  if (!filePath.startsWith(`${publicDir}${path.sep}`)) {
    sendJson(response, 403, { error: "Forbidden" });
    return;
  }

  try {
    const content = await fs.readFile(filePath);
    response.writeHead(200, {
      "Cache-Control": "no-cache",
      "Content-Type": contentTypes[path.extname(filePath)] || "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
    });
    if (request.method === "HEAD") response.end();
    else response.end(content);
  } catch (error) {
    sendJson(response, error.code === "ENOENT" ? 404 : 500, { error: "File not found" });
  }
}

const server = http.createServer(async (request, response) => {
  const requestUrl = new URL(request.url, `http://${request.headers.host || "localhost"}`);
  const pathname = requestUrl.pathname;

  if (pathname === "/api/hearts" && request.method === "GET") {
    sendJson(response, 200, state);
    return;
  }

  if (pathname === "/api/hearts" && request.method === "POST") {
    try {
      sendJson(response, 200, await addHeart());
    } catch (error) {
      console.error("Could not save a heart:", error);
      sendJson(response, 500, { error: "Could not save this heart" });
    }
    return;
  }

  if (pathname === "/api/events" && request.method === "GET") {
    response.writeHead(200, {
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "Content-Type": "text/event-stream; charset=utf-8",
      "X-Accel-Buffering": "no",
    });
    response.write(`event: count\ndata: ${JSON.stringify(state)}\n\n`);
    subscribers.add(response);
    request.on("close", () => subscribers.delete(response));
    return;
  }

  if (request.method === "GET" || request.method === "HEAD") {
    await serveFile(request, response, pathname);
    return;
  }

  sendJson(response, 405, { error: "Method not allowed" });
});

await loadState();
server.listen(port, "0.0.0.0", () => {
  console.log(`Eva's postcard is ready at http://localhost:${port}`);
});
