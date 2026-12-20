const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: false } });

app.use(express.static(path.join(__dirname, "public")));
app.get("/health", (_req, res) => res.json({ ok: true, app: "JTI STRANGERS" }));

const waiting = new Map();
const partners = new Map();
const blocked = new Map();
const recentMessages = new Map();
const reports = [];
const lobbyUsers = new Set();
const lobbyHistory = [];
const MAX_HISTORY = 40;

function clean(value, max = 300) {
  return String(value || "").replace(/[<>]/g, "").trim().slice(0, max);
}
function removeFromQueue(id) {
  for (const [key, list] of waiting) {
    const next = list.filter(x => x.id !== id);
    if (next.length) waiting.set(key, next);
    else waiting.delete(key);
  }
}
function endMatch(id, notify = true) {
  const other = partners.get(id);
  partners.delete(id);
  if (other) partners.delete(other);
  if (notify && other && io.sockets.sockets.get(other)) {
    io.to(other).emit("partner-left");
  }
}
function queueKey(preference) {
  return preference === "male" || preference === "female" ? preference : "any";
}
function findPartner(socket, preference) {
  removeFromQueue(socket.id);
  endMatch(socket.id);
  const pref = queueKey(preference);
  const candidates = [];
  for (const list of waiting.values()) candidates.push(...list);
  const match = candidates.find(candidate =>
    candidate.id !== socket.id &&
    (!blocked.get(socket.id)?.has(candidate.id)) &&
    (!blocked.get(candidate.id)?.has(socket.id)) &&
    (pref === "any" || candidate.gender === pref)
  );
  if (match) {
    removeFromQueue(match.id);
    partners.set(socket.id, match.id);
    partners.set(match.id, socket.id);
    io.to(socket.id).emit("matched");
    io.to(match.id).emit("matched");
    return;
  }
  if (!waiting.has(pref)) waiting.set(pref, []);
  waiting.get(pref).push({
    id: socket.id,
    gender: socket.data.gender || "unknown",
    since: Date.now()
  });
  socket.emit("searching");
}

io.on("connection", socket => {
  socket.data.gender = "unknown";

  socket.on("start-search", data => {
    const gender = ["male", "female", "other"].includes(data?.gender) ? data.gender : "unknown";
    socket.data.gender = gender;
    findPartner(socket, data?.preference);
  });

  socket.on("next", data => {
    endMatch(socket.id);
    findPartner(socket, data?.preference);
  });

  socket.on("stop-search", () => {
    removeFromQueue(socket.id);
    endMatch(socket.id);
    socket.emit("stopped");
  });

  socket.on("chat-message", raw => {
    const message = clean(raw, 500);
    const other = partners.get(socket.id);
    if (!message || !other) return;
    const now = Date.now();
    const previous = recentMessages.get(socket.id) || 0;
    if (now - previous < 650) return;
    recentMessages.set(socket.id, now);
    io.to(other).emit("chat-message", { message, from: "stranger" });
  });

  socket.on("join-lobby", () => {
    if (lobbyUsers.has(socket.id)) return;
    lobbyUsers.add(socket.id);
    socket.join("lobby");
    socket.emit("lobby-history", lobbyHistory);
    io.to("lobby").emit("lobby-count", lobbyUsers.size);
  });
  socket.on("leave-lobby", () => {
    lobbyUsers.delete(socket.id);
    socket.leave("lobby");
    io.to("lobby").emit("lobby-count", lobbyUsers.size);
  });
  socket.on("lobby-message", raw => {
    if (!lobbyUsers.has(socket.id)) return;
    const message = clean(raw, 300);
    if (!message) return;
    const now = Date.now();
    const previous = recentMessages.get("lobby:" + socket.id) || 0;
    if (now - previous < 900) return;
    recentMessages.set("lobby:" + socket.id, now);
    const item = { message, time: new Date().toISOString() };
    lobbyHistory.push(item);
    if (lobbyHistory.length > MAX_HISTORY) lobbyHistory.shift();
    io.to("lobby").emit("lobby-message", item);
  });

  socket.on("report", data => {
    const other = partners.get(socket.id);
    if (!other) return;
    reports.push({
      reason: clean(data?.reason || "Other", 80),
      createdAt: new Date().toISOString()
    });
    // Reports are held in memory in this starter. Connect persistent storage before public launch.
    endMatch(socket.id);
    socket.emit("report-received");
  });

  socket.on("block", () => {
    const other = partners.get(socket.id);
    if (!other) return;
    if (!blocked.has(socket.id)) blocked.set(socket.id, new Set());
    blocked.get(socket.id).add(other);
    endMatch(socket.id);
    socket.emit("blocked");
  });

  socket.on("disconnect", () => {
    removeFromQueue(socket.id);
    endMatch(socket.id);
    lobbyUsers.delete(socket.id);
    io.to("lobby").emit("lobby-count", lobbyUsers.size);
    blocked.delete(socket.id);
    recentMessages.delete(socket.id);
    recentMessages.delete("lobby:" + socket.id);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, "0.0.0.0", () => console.log(`JTI STRANGERS listening on ${PORT}`));