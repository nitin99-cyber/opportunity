import { esc } from "../core/formatters.js";
import { ICON } from "../core/icons.js";

export function showToast(msg, tone = "default") {
  let stack = document.getElementById("toast-stack");
  if (!stack) {
    stack = document.createElement("div");
    stack.id = "toast-stack";
    stack.setAttribute("aria-live", "polite");
    document.body.appendChild(stack);
  }

  const item = document.createElement("div");
  item.className = "toast-item";
  const icon = tone === "error" ? ICON.x("sm") : ICON.check("sm");
  item.innerHTML = `${icon}<span>${esc(msg)}</span>`;
  stack.appendChild(item);

  setTimeout(() => {
    item.style.opacity = "0";
    item.style.transform = "translateY(6px)";
    item.style.transition = "opacity 160ms ease, transform 160ms ease";
    setTimeout(() => item.remove(), 180);
  }, 3000);
}
