const socket = io();
const $ = id => document.getElementById(id);
let gender = "unknown";
let matched = false;
let inLobby = false;
let preference = "any";

document.querySelectorAll(".choice").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".choice").forEach(b => b.classList.remove("selected"));
    button.classList.add("selected");
    gender = button.dataset.gender;
  });
});
function addBubble(message, mine=false) {
  const node = document.createElement("div");
  node.className = "bubble" + (mine ? " mine" : "");
  node.textContent = message;
  $("messages").appendChild(node);
  $("messages").scrollTop = $("messages").scrollHeight;
}
function startSearch(isNext=false) {
  preference = $("preference").value;
  matched = false;
  $("setup").classList.add("hidden");
  $("conversation").classList.remove("hidden");
  $("messages").innerHTML = "";
  $("matchState").classList.remove("hidden");
  $("matchState").innerHTML = '<div class="pulse"></div><b>একজনকে খোঁজা হচ্ছে...</b><small>একটু অপেক্ষা করুন</small>';
  $("status").textContent = "Searching for a stranger";
  socket.emit(isNext ? "next" : "start-search", { gender, preference });
}
$("startBtn").addEventListener("click", () => startSearch());
$("nextBtn").addEventListener("click", () => startSearch(true));
$("stopBtn").addEventListener("click", () => {
  socket.emit("stop-search");
  $("conversation").classList.add("hidden");
  $("setup").classList.remove("hidden");
  $("status").textContent = "Ready to connect";
});
$("chatForm").addEventListener("submit", event => {
  event.preventDefault();
  const input = $("messageInput");
  const message = input.value.trim();
  if (!message || !matched) return;
  addBubble(message, true);
  socket.emit("chat-message", message);
  input.value = "";
});
socket.on("searching", () => { $("status").textContent = "Finding someone..."; });
socket.on("matched", () => {
  matched = true;
  $("matchState").classList.add("hidden");
  $("status").textContent = "Connected";
  addBubble("আপনি একজনের সাথে যুক্ত হয়েছেন। কথা শুরু করুন!");
});
socket.on("chat-message", data => addBubble(data.message));
socket.on("partner-left", () => {
  matched = false;
  $("matchState").classList.remove("hidden");
  $("matchState").innerHTML = "<b>অপর ব্যক্তি চ্যাট ছেড়ে চলে গেছেন।</b><small>Next Stranger চাপুন নতুন কাউকে পেতে।</small>";
  $("status").textContent = "Stranger disconnected";
});
socket.on("stopped", () => { matched = false; });
socket.on("report-received", () => alert("Report received. এই চ্যাটটি বন্ধ করা হয়েছে।"));
socket.on("blocked", () => alert("এই ব্যবহারকারীকে ব্লক করা হয়েছে।"));
$("reportBtn").addEventListener("click", () => {
  const reason = prompt("Report reason লিখুন:");
  if (reason) socket.emit("report", { reason });
});
$("blockBtn").addEventListener("click", () => {
  if (confirm("এই ব্যক্তিকে ব্লক করতে চান?")) socket.emit("block");
});

$("lobbyToggle").addEventListener("click", () => {
  inLobby = !inLobby;
  $("lobbyPanel").classList.toggle("hidden", !inLobby);
  $("lobbyToggle").textContent = inLobby ? "Leave Lobby" : "Join Lobby";
  socket.emit(inLobby ? "join-lobby" : "leave-lobby");
});
function lobbyLine(message) {
  const p = document.createElement("p");
  p.textContent = message;
  $("lobbyMessages").appendChild(p);
  $("lobbyMessages").scrollTop = $("lobbyMessages").scrollHeight;
}
$("lobbyForm").addEventListener("submit", event => {
  event.preventDefault();
  const input = $("lobbyInput");
  if (input.value.trim()) socket.emit("lobby-message", input.value.trim());
  input.value = "";
});
socket.on("lobby-history", items => {
  $("lobbyMessages").innerHTML = "";
  items.forEach(item => lobbyLine(item.message));
});
socket.on("lobby-message", item => lobbyLine(item.message));
socket.on("lobby-count", count => { $("lobbyCount").textContent = count + " online"; });
