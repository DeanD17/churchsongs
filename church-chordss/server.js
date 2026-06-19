const http = require("node:http");
const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");

const host = "0.0.0.0";
const port = Number(process.env.PORT) || 3100;
const adminPassword = process.env.ADMIN_PASSWORD || "1311";
const root = __dirname;
const songsFile = path.join(root, "data", "songs.json");
const sessions = new Set();
const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8"
};

function send(response, status, body, type = "application/json; charset=utf-8") {
  response.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" });
  response.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

async function readBody(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}

function isAuthorized(request) {
  return sessions.has(request.headers.authorization?.replace("Bearer ", ""));
}

function validSongs(songs) {
  return Array.isArray(songs) && songs.every(song =>
    typeof song.id === "string" &&
    typeof song.title === "string" &&
    typeof song.category === "string" &&
    typeof song.key === "string" &&
    Number.isFinite(song.tempo) &&
    typeof song.lyrics === "string"
  );
}

async function handleApi(request, response) {
  if (request.url === "/api/login" && request.method === "POST") {
    const body = await readBody(request);
    if (body.password !== adminPassword) return send(response, 401, { error: "Incorrect password." });
    const token = crypto.randomUUID();
    sessions.add(token);
    return send(response, 200, { token });
  }

  if (request.url === "/api/songs" && request.method === "GET") {
    return send(response, 200, await fs.readFile(songsFile, "utf8"));
  }

  if (request.url === "/api/songs" && request.method === "PUT") {
    if (!isAuthorized(request)) return send(response, 401, { error: "Admin login required." });
    const songs = await readBody(request);
    if (!validSongs(songs)) return send(response, 400, { error: "Invalid song data." });
    await fs.writeFile(songsFile, `${JSON.stringify(songs, null, 2)}\n`);
    return send(response, 200, songs);
  }

  return send(response, 404, { error: "Not found." });
}

async function handleStatic(request, response) {
  const requestedPath = request.url === "/" ? "/index.html" : request.url;
  const filePath = path.join(root, decodeURIComponent(requestedPath.split("?")[0]));
  if (!filePath.startsWith(root) || filePath.includes(`${path.sep}data${path.sep}`)) {
    return send(response, 404, "Not found.", "text/plain; charset=utf-8");
  }
  const extension = path.extname(filePath);
  const body = await fs.readFile(filePath);
  send(response, 200, body, contentTypes[extension] || "application/octet-stream");
}

http.createServer(async (request, response) => {
  try {
    if (request.url.startsWith("/api/")) return await handleApi(request, response);
    await handleStatic(request, response);
  } catch (error) {
    send(response, error.code === "ENOENT" ? 404 : 500, { error: "Server error." });
  }
}).listen(port, host, () => {
  console.log(`ChurchChords is running at http://localhost:${port}`);
});
