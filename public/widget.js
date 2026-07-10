/* Beacon embeddable chat widget.
 * Usage: <script src="https://YOUR-BEACON-DOMAIN/widget.js" data-bot="bot_xxx" defer></script>
 * Optional: data-color="#079257"
 */
(function () {
  var script = document.currentScript;
  if (!script) return;
  var botId = script.getAttribute("data-bot");
  if (!botId) {
    console.warn("[beacon] missing data-bot attribute");
    return;
  }
  var color = script.getAttribute("data-color") || "#079257";
  var origin;
  try {
    origin = new URL(script.src).origin;
  } catch (e) {
    return;
  }

  var open = false;

  // Floating bubble button
  var btn = document.createElement("button");
  btn.setAttribute("aria-label", "Open chat");
  btn.style.cssText =
    "position:fixed;bottom:20px;right:20px;width:56px;height:56px;border-radius:9999px;border:none;cursor:pointer;z-index:2147483000;box-shadow:0 8px 24px rgba(0,0,0,.22);display:flex;align-items:center;justify-content:center;transition:transform .15s ease;background:" +
    color + ";";
  btn.onmouseenter = function () { btn.style.transform = "scale(1.06)"; };
  btn.onmouseleave = function () { btn.style.transform = "scale(1)"; };

  var iconChat =
    '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
  var iconClose =
    '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.4" stroke-linecap="round"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg>';
  btn.innerHTML = iconChat;

  // Chat panel (iframe)
  var frame = document.createElement("iframe");
  frame.src = origin + "/w/" + encodeURIComponent(botId) + "?embed=1";
  frame.title = "Chat";
  frame.style.cssText =
    "position:fixed;bottom:88px;right:20px;width:380px;max-width:calc(100vw - 32px);height:600px;max-height:calc(100dvh - 110px);border:none;border-radius:16px;box-shadow:0 12px 40px rgba(0,0,0,.28);z-index:2147483000;display:none;background:white;";

  btn.addEventListener("click", function () {
    open = !open;
    frame.style.display = open ? "block" : "none";
    btn.innerHTML = open ? iconClose : iconChat;
    btn.setAttribute("aria-label", open ? "Close chat" : "Open chat");
  });

  function mount() {
    document.body.appendChild(frame);
    document.body.appendChild(btn);
  }
  if (document.readyState === "complete" || document.readyState === "interactive") {
    mount();
  } else {
    document.addEventListener("DOMContentLoaded", mount);
  }
})();
