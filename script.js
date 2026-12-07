const toggle = document.querySelector(".menu-toggle");
const nav = document.querySelector(".site-nav");

if (toggle && nav) {
  toggle.addEventListener("click", () => {
    const open = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", String(!open));
    toggle.setAttribute("aria-label", open ? "Open navigation" : "Close navigation");
    nav.classList.toggle("is-open", !open);
  });

  nav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "Open navigation");
      nav.classList.remove("is-open");
    });
  });
}

const year = document.querySelector("#year");
if (year) year.textContent = new Date().getFullYear();

const gsap = window.gsap;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (gsap && !reduceMotion) {
  const intro = gsap.timeline({ defaults: { ease: "power3.out" } });
  intro
    .from(".hero__copy .eyebrow", { y: 16, autoAlpha: 0, duration: 0.65 }, 0.12)
    .from(".hero h1", { y: 54, autoAlpha: 0, duration: 0.95 }, "-=0.35")
    .from(".hero__intro", { y: 19, autoAlpha: 0, duration: 0.65 }, "-=0.55")
    .from(".hero__actions > *", { y: 14, autoAlpha: 0, duration: 0.5, stagger: 0.11 }, "-=0.35")
    .from(".portrait-frame", { y: 36, autoAlpha: 0, rotateY: -17, duration: 1.05 }, "-=0.8");

  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      gsap.fromTo(entry.target, { y: 26, autoAlpha: 0 }, {
        y: 0,
        autoAlpha: 1,
        duration: 0.78,
        ease: "power3.out",
        clearProps: "opacity,visibility,transform",
      });
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.16, rootMargin: "0px 0px -40px 0px" });

  document.querySelectorAll(".project-card, .skill-group, .about-section__content").forEach((element) => revealObserver.observe(element));

  document.querySelectorAll(".project-card__visual").forEach((card) => {
    gsap.set(card, { transformPerspective: 900, transformOrigin: "50% 50%" });
    const rotateXTo = gsap.quickTo(card, "rotationX", { duration: 0.45, ease: "power3.out" });
    const rotateYTo = gsap.quickTo(card, "rotationY", { duration: 0.45, ease: "power3.out" });

    card.addEventListener("pointermove", (event) => {
      if (event.pointerType === "touch") return;
      const bounds = card.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width - 0.5;
      const y = (event.clientY - bounds.top) / bounds.height - 0.5;
      rotateXTo(-y * 5);
      rotateYTo(x * 6);
    }, { passive: true });

    card.addEventListener("pointerleave", () => {
      rotateXTo(0);
      rotateYTo(0);
    }, { passive: true });
  });
}
