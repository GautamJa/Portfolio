const visual = document.querySelector(".hero__visual");
const companion = document.querySelector(".pirate-companion");
const trigger = companion?.querySelector(".pirate-companion__trigger");
const message = companion?.querySelector(".pirate-companion__message");

if (visual && companion && trigger && message) {
  let pointerDown = false;
  let dragged = false;
  let startX = 0;
  let startY = 0;
  let returnTimer;
  let returnAnimationTimer;
  let ignoreClickUntil = 0;

  function setTalking(open) {
    companion.classList.toggle("is-talking", open);
    trigger.setAttribute("aria-expanded", String(open));
    message.setAttribute("aria-hidden", String(!open));
  }

  function onPointerDown(event) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    window.clearTimeout(returnTimer);
    window.clearTimeout(returnAnimationTimer);
    pointerDown = true;
    dragged = false;
    startX = event.clientX;
    startY = event.clientY;
    companion.classList.add("is-scared");
    trigger.setPointerCapture?.(event.pointerId);
  }

  function onPointerMove(event) {
    if (!pointerDown) return;
    const distance = Math.hypot(event.clientX - startX, event.clientY - startY);
    if (!dragged && distance < 7) return;
    dragged = true;
    setTalking(false);
    companion.classList.add("is-dragging", "is-scared");
    document.querySelector(".hero")?.classList.add("is-dragging");

    const bounds = visual.getBoundingClientRect();
    const x = Math.max(10, Math.min(bounds.width - 10, event.clientX - bounds.left));
    const y = Math.max(12, Math.min(bounds.height - 12, event.clientY - bounds.top));
    companion.style.left = `${x}px`;
    companion.style.top = `${y}px`;
    event.preventDefault();
  }

  function onPointerUp() {
    if (!pointerDown) return;
    pointerDown = false;
    if (!dragged) {
      companion.classList.remove("is-scared");
      return;
    }

    ignoreClickUntil = Date.now() + 350;
    const bounds = visual.getBoundingClientRect();
    const top = Number.parseFloat(companion.style.top) || 0;
    const dropY = Math.max(110, Math.min(300, bounds.height - top - companion.offsetHeight * 0.5));
    companion.style.setProperty("--drop-y", `${dropY}px`);
    companion.classList.remove("is-dragging");
    companion.classList.add("is-dropping");
    document.querySelector(".hero")?.classList.remove("is-dragging");

    returnTimer = window.setTimeout(() => {
      companion.style.left = "";
      companion.style.top = "";
      companion.style.removeProperty("--drop-y");
      companion.classList.remove("is-dropping", "is-scared", "is-dragging");
      void companion.offsetWidth;
      companion.classList.add("is-returning");
      returnAnimationTimer = window.setTimeout(() => companion.classList.remove("is-returning"), 900);
    }, 2000);
  }

  trigger.addEventListener("pointerdown", onPointerDown);
  trigger.addEventListener("pointermove", onPointerMove);
  trigger.addEventListener("pointerup", onPointerUp);
  trigger.addEventListener("pointercancel", onPointerUp);
  trigger.addEventListener("click", (event) => {
    if (Date.now() < ignoreClickUntil) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    setTalking(trigger.getAttribute("aria-expanded") !== "true");
  });

  document.addEventListener("pointerdown", (event) => {
    if (!companion.contains(event.target)) setTalking(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setTalking(false);
  });
}
