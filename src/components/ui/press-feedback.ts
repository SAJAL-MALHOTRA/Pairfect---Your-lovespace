import type { PointerEvent } from "react";

// Touch browsers may defer :active until release. Reflect contact without
// capturing pointers or preventing native scrolling, long press or activation.
export function showPress(event: PointerEvent<HTMLElement>) {
  if (!event.isPrimary || event.button !== 0 || event.pointerType === "mouse") return;
  const { currentTarget: element, pointerId, clientX, clientY } = event;
  const listeners = new AbortController();
  const options = { capture: true, passive: true, signal: listeners.signal };
  function clear() {
    element.removeAttribute("data-pressed");
    listeners.abort();
  }
  function finish(e: globalThis.PointerEvent) {
    if (e.pointerId === pointerId) clear();
  }
  element.dataset.pressed = "";
  window.addEventListener("pointermove", e => {
    if (e.pointerId === pointerId && Math.hypot(e.clientX - clientX, e.clientY - clientY) > 9) clear();
  }, options);
  window.addEventListener("pointerup", finish, options);
  window.addEventListener("pointercancel", finish, options);
  window.addEventListener("blur", clear, options);
  window.addEventListener("pagehide", clear, options);
}
