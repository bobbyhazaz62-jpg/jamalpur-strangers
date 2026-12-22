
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
const waitingTimers = new Map();

const AI_WAIT_TIME = 8000;
const AI_MODEL = "openai/gpt-oss-20b";

// LIVE ONLINE COUNTER
function getOnlineCount() {
  return 38 + io.of("/").sockets.size;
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
  res.json({ success: true, message: "Backend Connected" });
});

// ONLINE API
app.get("/api/online", (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({ success: true, online: getOnlineCount() });
});

// REMOVE QUEUE
function removeFromQueue(id) {
  const index = waiting.findIndex(u => u.id === id);
  if (index !== -1) waiting.splice(index, 1);

  clearTimeout(waitingTimers.get(id));
  waitingTimers.delete(id);
}

// END MATCH
function endMatch(socket) {
  const partnerId = socket.data.partnerId;
  socket.data.partnerId = null;
  socket.data.aiMode = false;
  socket.data.aiHistory = [];
  socket.data.aiBusy = false;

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

  if (index !== -1) {
    const stranger = waiting.splice(index, 1)[0];

    clearTimeout(waitingTimers.get(stranger.id));
    waitingTimers.delete(stranger.id);

    const partner = io.sockets.sockets.get(stranger.id);

    if (partner) {
      socket.data.aiMode = false;
      partner.data.aiMode = false;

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

      return;
    }
  }

  waiting.push({ id: socket.id, nickname, district });
  socket.emit("waiting");

  // ৮ সেকেন্ডে মানুষ না পেলে AI
  const timer = setTimeout(() => {
    const position = waiting.findIndex(u => u.id === socket.id);

    if (position === -1 || !socket.connected) return;

    waiting.splice(position, 1);
    waitingTimers.delete(socket.id);

    socket.data.aiMode = true;
    socket.data.partnerId = null;
    socket.data.aiBusy = false;
    socket.data.aiHistory = [];

    socket.emit("ai-matched", {
      nickname: "Jamalpur AI Friend",
      district: "AI Friend",
      greeting: "আসসালামু আলাইকুম! 😊 আমি Jamalpur AI Friend। কেমন আছেন? চলুন একটু গল্প করি!"
    });
  }, AI_WAIT_TIME);

  waitingTimers.set(socket.id, timer);
}

// AI RESPONSE
async function getAIReply(socket, userText) {
  const apiKey = process.env.GROQ_API_KEY;

  if (!apiKey) {
    socket.emit("ai-error", {
      message: "AI API Key পাওয়া যাচ্ছে না।"
    });
    return;
  }

  if (socket.data.aiBusy) return;

  socket.data.aiBusy = true;

  const history = socket.data.aiHistory || [];

  history.push({
    role: "user",
    content: userText
  });

  try {
    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: AI_MODEL,
          messages: [
            {
              role: "system",
              content: "তোমার নাম Jamalpur AI Friend। তুমি একজন বন্ধুসুলভ AI সহকারী। সবসময় স্বাভাবিক, আন্তরিক ও সহজ বাংলায় কথা বলবে। ব্যবহারকারী যে ভাষায় কথা বলে সেই ভাষায় উত্তর দেবে। সংক্ষিপ্ত ও সুন্দর উত্তর দেবে। নিজেকে AI হিসেবে পরিচয় দেবে, কখনো মানুষ বলে দাবি করবে না।"
            },
            ...history.slice(-12)
          ],
          temperature: 0.8,
          max_tokens: 400
        })
      }
    );

    if (!response.ok) {
      throw new Error("Groq API error: " + response.status);
    }

    const data = await response.json();
    const reply = data.choices?.[0]?.message?.content;

    if (!reply) throw new Error("Empty AI response");

    history.push({
      role: "assistant",
      content: reply
    });

    socket.data.aiHistory = history.slice(-12);

    if (socket.connected && socket.data.aiMode) {
      socket.emit("ai-reply", { text: reply });
    }

  } catch (error) {
    console.error("AI Error:", error.message);

    if (socket.connected) {
      socket.emit("ai-error", {
        message: "AI এখন উত্তর দিতে পারছে না। একটু পরে চেষ্টা করুন।"
      });
    }
  } finally {
    socket.data.aiBusy = false;
  }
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

  // SEND MESSAGE
  socket.on("chat-message", data => {
    const text = String(data.text || "").trim().slice(0, 1000);
    if (!text) return;

    // AI CHAT
    if (socket.data.aiMode) {
      getAIReply(socket, text);
      return;
    }

    // HUMAN CHAT
    const partnerId = socket.data.partnerId;
    if (!partnerId) return;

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
