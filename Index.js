const express = require("express");
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);

app.use(cors());
app.use(express.json());

const io = new Server(server, {
  cors: { origin: "*" }
});

const waiting = [];
const reports = [];

// LIVE ONLINE COUNTER
function getOnlineCount() {
  return 20 + io.of("/").sockets.size;
}

function broadcastOnlineCount() {
  io.emit("online-count", getOnlineCount());
}

// HOME
app.get("/", (req, res) => {
  res.send("Jamalpur Strangers Backend Connected!");
});

// STATUS
app.get("/api/status", (req, res) => {
  res.json({
    success: true,
    message: "Backend Connected"
  });
});

// LIVE ONLINE API
app.get("/api/online", (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({
    success: true,
    online: getOnlineCount()
  });
});

// REMOVE QUEUE
function removeFromQueue(id) {
  const index = waiting.findIndex(u => u.id === id);
  if (index !== -1) waiting.splice(index, 1);
}

// END MATCH
function endMatch(socket) {
  const partnerId = socket.data.partnerId;
  socket.data.partnerId = null;

  if (partnerId) {
    const partner = io.sockets.sockets.get(partnerId);

    if (partner) {
      partner.data.partnerId = null;
      partner.emit("match-ended");
    }
  }
}

// FIND MATCH
function findMatch(socket, profile) {
  removeFromQueue(socket.id);
  endMatch(socket);

  const nickname = String(profile.nickname || "বন্ধু").slice(0, 20);
  const district = String(profile.district || "").slice(0, 40);

  const index = waiting.findIndex(u => u.id !== socket.id);

  if (index === -1) {
    waiting.push({ id: socket.id, nickname, district });
    socket.emit("waiting");
    return;
  }

  const stranger = waiting.splice(index, 1)[0];
  const partner = io.sockets.sockets.get(stranger.id);

  if (!partner) {
    findMatch(socket, profile);
    return;
  }

  socket.data.partnerId = partner.id;
  partner.data.partnerId = socket.id;

  socket.emit("matched", {
    nickname: stranger.nickname,
    district: stranger.district
  });

  partner.emit("matched", {
    nickname,
    district
  });
}

// SOCKET CONNECTION
io.on("connection", socket => {

  broadcastOnlineCount();

  // PUBLIC LOBBY
  socket.on("join-lobby", data => {
    const district = String(data.district || "").trim();
    if (!district) return;

    socket.join("jamalpur-lobby");
    socket.data.lobbyUser = { district };

    socket.emit("lobby-joined", {
      message: "Public Lobby-তে যুক্ত হয়েছেন!"
    });

    socket.to("jamalpur-lobby").emit("lobby-system", {
      text: district + " থেকে একজন বন্ধু Lobby-তে যোগ দিয়েছেন।"
    });

    io.to("jamalpur-lobby").emit("lobby-users", {
      count: io.sockets.adapter.rooms.get("jamalpur-lobby").size
    });
  });

  socket.on("lobby-message", data => {
    const text = String(data.text || "").trim().slice(0, 500);

    if (!text || !socket.data.lobbyUser) return;

    socket.to("jamalpur-lobby").emit("lobby-message", {
      district: socket.data.lobbyUser.district,
      text,
      time: Date.now()
    });
  });

  socket.on("leave-lobby", () => {
    socket.leave("jamalpur-lobby");
    socket.data.lobbyUser = null;

    io.to("jamalpur-lobby").emit("lobby-users", {
      count: io.sockets.adapter.rooms.get("jamalpur-lobby")?.size || 0
    });
  });

  // RANDOM CHAT
  socket.on("find-match", profile => {
    findMatch(socket, profile || {});
  });

  socket.on("next-match", profile => {
    removeFromQueue(socket.id);
    endMatch(socket);
    findMatch(socket, profile || {});
  });

  socket.on("leave-chat", () => {
    removeFromQueue(socket.id);
    endMatch(socket);
  });

  socket.on("chat-message", data => {
    const partnerId = socket.data.partnerId;
    if (!partnerId) return;

    const text = String(data.text || "").trim().slice(0, 1000);
    if (!text) return;

    const partner = io.sockets.sockets.get(partnerId);

    if (partner) {
      partner.emit("receive-message", {
        text,
        time: Date.now()
      });
    }
  });

  // REPORT
  socket.on("report-user", data => {
    reports.push({
      reporter: socket.id,
      reported: socket.data.partnerId,
      reason: String(data.reason || "অন্যান্য").slice(0, 200),
      time: Date.now()
    });

    socket.emit("report-received");
  });

  // TYPING
  socket.on("typing", () => {
    const partnerId = socket.data.partnerId;
    if (!partnerId) return;

    const partner = io.sockets.sockets.get(partnerId);
    if (partner) partner.emit("user-typing");
  });

  socket.on("stop-typing", () => {
    const partnerId = socket.data.partnerId;
    if (!partnerId) return;

    const partner = io.sockets.sockets.get(partnerId);
    if (partner) partner.emit("user-stop-typing");
  });

  // BLOCK
  socket.on("block-user", () => {
    removeFromQueue(socket.id);
    endMatch(socket);
    socket.emit("blocked");
  });

  // DISCONNECT
  socket.on("disconnect", () => {
    removeFromQueue(socket.id);
    endMatch(socket);

    broadcastOnlineCount();
  });

});

// SERVER START
const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log("Server running on port " + PORT);
});
