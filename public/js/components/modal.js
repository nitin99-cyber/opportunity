import { esc } from "../core/formatters.js";
import { ICON } from "../core/icons.js";

let activeBackdrop = null;
let keyListener = null;

export function closeModal() {
  if (activeBackdrop) {
    activeBackdrop.remove();
    activeBackdrop = null;
  }
  if (keyListener) {
    document.removeEventListener("keydown", keyListener);
    keyListener = null;
  }
}

export function openModal({ title, bodyHtml, footerHtml = "", onMount = null }) {
  closeModal();

  const backdrop = document.createElement("div");
  backdrop.className = "modal-backdrop";
  backdrop.setAttribute("role", "dialog");
  backdrop.setAttribute("aria-modal", "true");
  backdrop.innerHTML = `
    <div class="modal-card">
      <div class="modal-head">
        <h3 class="heading-sm">${esc(title)}</h3>
        <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Close modal">${ICON.x("sm")}</button>
      </div>
      <div class="modal-body">${bodyHtml}</div>
      ${footerHtml ? `<div class="modal-foot">${footerHtml}</div>` : ""}
    </div>
  `;

  backdrop.addEventListener("click", e => {
    if (e.target === backdrop) closeModal();
  });

  document.body.appendChild(backdrop);
  activeBackdrop = backdrop;

  const closeBtn = backdrop.querySelector("#modal-close-btn");
  if (closeBtn) {
    closeBtn.onclick = closeModal;
    closeBtn.focus();
  }

  keyListener = e => {
    if (e.key === "Escape") closeModal();
  };
  document.addEventListener("keydown", keyListener);

  if (typeof onMount === "function") onMount(backdrop);
  return backdrop;
}
