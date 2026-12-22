
const BACKEND_URL = "https://jamalpur-strangerss.onrender.com";

const districts = [
  "জামালপুর সদর",
  "মেলান্দহ",
  "ইসলামপুর",
  "দেওয়ানগঞ্জ",
  "বকশীগঞ্জ",
  "মাদারগঞ্জ",
  "সরিষাবাড়ী"
];

const $ = id => document.getElementById(id);

const district = $("district");
const socket = io(BACKEND_URL, {
  transports: ["websocket", "polling"]
});

const join = $("join");
const chat = $("chat");
const messages = $("messages");
const lobby = $("lobby");
const lobbyMessages = $("lobbyMessages");
const lobbyForm = $("lobbyForm");
const lobbyInput = $("lobbyMessage");
const searchLoading = $("searchLoading");

let profile = {};
let matched = false;
let typingTimer;
let selectedMessage = null;

// =================================
// LIVE ONLINE COUNTER
// =================================

function updateOnlineCounter(count) {
  const counter = $("onlineCount");

  if (counter) {
    counter.textContent = Math.max(0, Number(count) || 0);
  }
}

socket.on("connect", async () => {
  console.log("Backend connected");

  try {
    const response = await fetch(`${BACKEND_URL}/api/online`);
    const data = await response.json();

    if (data.success) {
      updateOnlineCounter(data.online);
    }
  } catch (error) {
    console.log("Online counter error:", error);
  }
});

socket.on("online-count", count => {
  updateOnlineCounter(count);
});

// =================================
// DISTRICT SELECTION
// =================================

document.querySelectorAll(".district-btn").forEach(button => {
  button.addEventListener("click", () => {
    district.value = button.dataset.value;

    document.querySelectorAll(".district-btn").forEach(btn => {
      btn.classList.remove("selected");
    });

    button.classList.add("selected");
  });
});

// =================================
// LOADING SYSTEM
// =================================

function showSearching() {
  searchLoading.classList.remove("hidden");
  messages.classList.add("hidden");
}

function hideSearching() {
  searchLoading.classList.add("hidden");
  messages.classList.remove("hidden");
}

// =================================
// CHAT FUNCTIONS
// =================================

function notice(text) {
  messages.innerHTML = "";

  const div = document.createElement("div");
  div.className = "notice";
  div.textContent = text;

  messages.appendChild(div);
}

function addMessage(text, mine = false) {
  const div = document.createElement("div");

  div.className = mine ? "my-message" : "their-message";
  div.textContent = text;

  messages.appendChild(div);
  messages.scrollTop = messages.scrollHeight;
}

function showChat() {
  join.classList.add("hidden");
  chat.classList.remove("hidden");
}

// =================================
// START RANDOM CHAT
// =================================

function start() {
  const name = $("nickname").value.trim();

  if (!name) {
    alert("একটি ডাকনাম লিখুন");
    return;
  }

  if (!district.value) {
    alert("উপজেলা নির্বাচন করুন");
    return;
  }

  profile = {
    nickname: name,
    district: district.value
  };

  matched = false;

  showChat();

  $("matchName").textContent = "খোঁজা হচ্ছে...";
  $("matchDistrict").textContent = "Random Stranger";

  showSearching();

  socket.emit("find-match", profile);
}

$("start").onclick = start;

// =================================
// TYPING INDICATOR
// =================================

$("message").addEventListener("input", () => {
  if (!matched) return;

  socket.emit("typing");

  clearTimeout(typingTimer);

  typingTimer = setTimeout(() => {
    socket.emit("stop-typing");
  }, 1000);
});

function setTyping(show) {
  let indicator = $("typingIndicator");

  if (show) {
    if (!indicator) {
      indicator = document.createElement("div");
      indicator.id = "typingIndicator";
      indicator.className = "typing-indicator";
      indicator.textContent = "✍️ অপরজন লিখছে...";

      messages.appendChild(indicator);
    }
  } else if (indicator) {
    indicator.remove();
  }
}

socket.on("user-typing", () => setTyping(true));
socket.on("user-stop-typing", () => setTyping(false));

// =================================
// SERVER CONNECTION ERROR
// =================================

socket.on("connect_error", () => {
  if (!chat.classList.contains("hidden")) {
    hideSearching();
    notice("সার্ভারের সাথে সংযোগ হচ্ছে না। একটু পরে চেষ্টা করুন।");
  }
});

// =================================
// WAITING FOR STRANGER
// =================================

socket.on("waiting", () => {
  matched = false;
  showSearching();
});

// =================================
// HUMAN MATCH FOUND
// =================================

socket.on("matched", user => {
  matched = true;

  hideSearching();

  $("matchName").textContent =
    user.nickname || "অচেনা বন্ধু";

  $("matchDistrict").textContent =
    user.district || "বাংলাদেশ";

  notice("🎉 নতুন বন্ধু যুক্ত হয়েছেন। কথা শুরু করুন!");
});

// =================================
// JAMALPUR AI FRIEND
// =================================

socket.on("ai-matched", user => {
  matched = true;

  hideSearching();

  $("matchName").textContent =
    "🤖 " + (user.nickname || "Jamalpur AI Friend");

  $("matchDistrict").textContent =
    user.district || "AI Friend";

  notice(
    user.greeting ||
    "আসসালামু আলাইকুম! ❤️ আমি Jamalpur AI Friend। তোমার সাথে কথা বলতে এসেছি!"
  );
});

// AI REPLY

socket.on("ai-reply", data => {
  setTyping(false);

  addMessage(
    "🤖 Jamalpur AI: " + (data.text || "")
  );
});

// AI ERROR

socket.on("ai-error", data => {
  setTyping(false);

  addMessage(
    "⚠️ " + (data.message || "AI এখন উত্তর দিতে পারছে না। একটু পরে চেষ্টা করুন।")
  );
});

// =================================
// MATCH ENDED
// =================================

socket.on("match-ended", () => {
  matched = false;

  hideSearching();

  notice("অন্য ব্যবহারকারী চ্যাট ছেড়ে গেছেন। Next Stranger চাপুন।");
});

// =================================
// SEND MESSAGE
// =================================

$("sendForm").onsubmit = e => {
  e.preventDefault();

  const input = $("message");
  const text = input.value.trim();

  if (!text) return;

  if (!matched) {
    alert("আগে একজন Stranger-এর সাথে Match হতে হবে।");
    return;
  }

  socket.emit("chat-message", { text });

  addMessage(text, true);

  input.value = "";
};

// =================================
// RECEIVE HUMAN MESSAGE
// =================================

socket.on("receive-message", data => {
  setTyping(false);
  addMessage(data.text || "");
});

// =================================
// NEXT STRANGER
// =================================

$("next").onclick = () => {
  matched = false;

  $("matchName").textContent = "খোঁজা হচ্ছে...";
  $("matchDistrict").textContent = "Random Match";

  showSearching();

  socket.emit("next-match", profile);
};

// =================================
// LEAVE CHAT
// =================================

$("leave").onclick = () => {
  socket.emit("leave-chat");

  matched = false;

  chat.classList.add("hidden");
  join.classList.remove("hidden");

  hideSearching();

  messages.innerHTML = "";
  $("message").value = "";
};

// =================================
// REPORT USER
// =================================

$("report").onclick = () => {
  if (!matched) {
    alert("কোনো Match নেই।");
    return;
  }

  const reason = prompt("Report করার কারণ লিখুন:");

  if (reason) {
    socket.emit("report-user", { reason });
    alert("Report পাঠানো হয়েছে।");
  }
};

// =================================
// BLOCK USER
// =================================

$("block").onclick = () => {
  if (!matched) {
    alert("কোনো Match নেই।");
    return;
  }

  socket.emit("block-user");

  matched = false;

  notice("ব্যবহারকারীকে Block করা হয়েছে।");
};

socket.on("blocked", () => {
  matched = false;
  hideSearching();
  notice("Block সম্পন্ন হয়েছে।");
});

socket.on("report-received", () => {
  console.log("Report received");
});

// =================================
// PUBLIC LOBBY
// =================================

function addLobbyMessage(text, mine = false) {
  const div = document.createElement("div");

  div.className = mine ? "my-message" : "their-message";
  div.textContent = text;

  lobbyMessages.appendChild(div);
  lobbyMessages.scrollTop = lobbyMessages.scrollHeight;
}

// OPEN LOBBY

$("openLobby").onclick = () => {
  if (!district.value) {
    alert("আগে উপজেলা নির্বাচন করুন।");
    return;
  }

  join.classList.add("hidden");
  chat.classList.add("hidden");
  lobby.classList.remove("hidden");

  lobbyMessages.innerHTML = "";

  socket.emit("join-lobby", {
    district: district.value
  });
};

socket.on("lobby-joined", data => {
  addLobbyMessage(data.message || "Lobby-তে যুক্ত হয়েছেন!");
});

socket.on("lobby-system", data => {
  addLobbyMessage(data.text || "");
});

// LOBBY MESSAGE

lobbyForm.onsubmit = e => {
  e.preventDefault();

  const text = lobbyInput.value.trim();

  if (!text) return;

  socket.emit("lobby-message", { text });

  lobbyInput.value = "";
};

socket.on("lobby-message", data => {
  addLobbyMessage(data.district + ": " + data.text);
});

// LEAVE LOBBY

$("lobbyLeave").onclick = () => {
  socket.emit("leave-lobby");

  lobby.classList.add("hidden");
  join.classList.remove("hidden");

  lobbyMessages.innerHTML = "";
};

// LOBBY ONLINE USERS

socket.on("lobby-users", data => {
  const counter = $("lobbyUserCount");

  if (counter) {
    counter.textContent =
      "🟢 অনলাইনে আছেন: " + data.count + " জন";
  }
});

// =================================
// DARK / WHITE MODE
// =================================

const themeToggle = $("themeToggle");

function setTheme(theme) {
  document.body.classList.toggle(
    "light-mode",
    theme === "light"
  );

  themeToggle.textContent =
    theme === "light" ? "🌙 Dark Mode" : "☀️ White Mode";

  localStorage.setItem("websiteTheme", theme);
}

setTheme(localStorage.getItem("websiteTheme") || "dark");

themeToggle.onclick = () => {
  const isLight =
    document.body.classList.contains("light-mode");

  setTheme(isLight ? "dark" : "light");
};

// =================================
// RANDOM CHAT REACTION
// =================================

const reactionPicker = $("reactionPicker");

document.addEventListener("click", e => {
  const message = e.target.closest(
    "#messages .my-message, #messages .their-message"
  );

  if (message) {
    selectedMessage = message;

    message.appendChild(reactionPicker);
    reactionPicker.classList.remove("hidden");
  }
});

reactionPicker.querySelectorAll("button").forEach(button => {
  button.onclick = e => {
    e.stopPropagation();

    if (!selectedMessage) return;

    let reaction = selectedMessage.querySelector(".reaction");

    if (!reaction) {
      reaction = document.createElement("div");
      reaction.className = "reaction";
      selectedMessage.appendChild(reaction);
    }

    reaction.textContent = button.dataset.emoji;

    reactionPicker.classList.add("hidden");
  };
});

/* =================================
   USER COLOR THEME SYSTEM
================================= */

const colorToggle = $("colorToggle");
const colorPanel = $("colorPanel");

const colorThemes = {
  purple: { main: "#7C3AED", deep: "#5B21B6", text: "#ffffff" },
  blue:   { main: "#0EA5E9", deep: "#0369A1", text: "#111111" },
  green:  { main: "#059669", deep: "#047857", text: "#ffffff" },
  pink:   { main: "#E11D48", deep: "#BE123C", text: "#ffffff" },
  orange: { main: "#F59E0B", deep: "#B45309", text: "#111111" },
  dark:   { main: "#374151", deep: "#1F2937", text: "#ffffff" },
  rose:   { main: "#EC4899", deep: "#BE185D", text: "#ffffff" },
  cyan:   { main: "#0891B2", deep: "#0E7490", text: "#ffffff" }
};

function setColorTheme(name) {
  const theme = colorThemes[name];

  if (!theme) return;

  document.documentElement.style.setProperty(
    "--yellow", theme.main
  );

  document.documentElement.style.setProperty(
    "--deep", theme.deep
  );

  document.documentElement.style.setProperty(
    "--user-text", theme.text
  );

  // Save selected color
  localStorage.setItem("userColorTheme", name);

  // Update selected button
  document.querySelectorAll(".color-options button").forEach(btn => {
    btn.classList.toggle(
      "active",
      btn.dataset.color === name
    );
  });

  // Update browser theme color
  const meta = document.querySelector('meta[name="theme-color"]');

  if (meta) {
    meta.setAttribute("content", theme.main);
  }
}

// Open / Close color panel
colorToggle.addEventListener("click", () => {
  colorPanel.classList.toggle("hidden");
});

// Select color
document.querySelectorAll(".color-options button").forEach(btn => {
  btn.addEventListener("click", () => {
    setColorTheme(btn.dataset.color);
    colorPanel.classList.add("hidden");
  });
});

// Load saved color
setColorTheme(
  localStorage.getItem("userColorTheme") || "orange"
);
