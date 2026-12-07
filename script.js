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

const progressRoot = document.querySelector(".scroll-progress");
let progressFrame = 0;
function updateScrollProgress() {
  if (!progressRoot || progressFrame) return;
  progressFrame = requestAnimationFrame(() => {
    const range = document.documentElement.scrollHeight - window.innerHeight;
    progressRoot.style.setProperty("--scroll-progress", range > 0 ? String(window.scrollY / range) : "0");
    progressFrame = 0;
  });
}
window.addEventListener("scroll", updateScrollProgress, { passive: true });
window.addEventListener("resize", updateScrollProgress, { passive: true });
updateScrollProgress();

const gsap = window.gsap;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (gsap && !reduceMotion) {
  const trailCanvas = document.querySelector(".pointer-trail");
  if (trailCanvas && window.matchMedia("(pointer: fine)").matches) {
    const context = trailCanvas.getContext("2d", { alpha: true });
    const trail = [];
    let trailFrame = 0;
    let trailWidth = 0;
    let trailHeight = 0;
    const resizeTrail = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      trailWidth = window.innerWidth;
      trailHeight = window.innerHeight;
      trailCanvas.width = Math.round(trailWidth * ratio);
      trailCanvas.height = Math.round(trailHeight * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    const drawTrail = () => {
      context.clearRect(0, 0, trailWidth, trailHeight);
      for (const point of trail) point.life -= 0.027;
      while (trail.length && trail[0].life <= 0) trail.shift();
      if (trail.length > 1) {
        for (let i = 1; i < trail.length; i += 1) {
          const previous = trail[i - 1];
          const point = trail[i];
          const life = (previous.life + point.life) * 0.5;
          context.beginPath();
          context.moveTo(previous.x, previous.y);
          context.lineTo(point.x, point.y);
          context.lineWidth = 1.2 + life * 2.8;
          context.lineCap = "round";
          context.strokeStyle = `rgba(130, 230, 220, ${life * 0.46})`;
          context.shadowColor = `rgba(130, 183, 255, ${life * 0.8})`;
          context.shadowBlur = life * 15;
          context.stroke();
        }
        context.shadowBlur = 0;
        const tip = trail[trail.length - 1];
        const glow = context.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, 22);
        glow.addColorStop(0, `rgba(190, 255, 238, ${tip.life * 0.32})`);
        glow.addColorStop(1, "rgba(109, 224, 218, 0)");
        context.fillStyle = glow;
        context.beginPath();
        context.arc(tip.x, tip.y, 22, 0, Math.PI * 2);
        context.fill();
      }
      if (trail.length) trailFrame = requestAnimationFrame(drawTrail);
      else trailFrame = 0;
    };
    resizeTrail();
    window.addEventListener("resize", resizeTrail, { passive: true });

    const textTargets = document.querySelectorAll("h1, h2, h3, p, .site-nav a, .button, .text-link, .project-links a, .tag-row span, .skill-pills span, .contact-email, .contact-bottom > a, .social-links a, .back-top, .wordmark > span:last-child, .section-aside, .project-number, .project-type");
    const magneticWords = [];
    const walkerFilter = {
      acceptNode(node) {
        if (!node.nodeValue.trim() || node.parentElement.closest("[aria-hidden='true'], script, style, .magnetic-letter")) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    };
    textTargets.forEach((target) => {
      const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT, walkerFilter);
      const nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      nodes.forEach((node) => {
        const fragment = document.createDocumentFragment();
        node.nodeValue.split(/(\s+)/u).forEach((part) => {
          if (!part) return;
          if (/^\s+$/u.test(part)) {
            fragment.append(document.createTextNode(part));
            return;
          }
          const word = document.createElement("span");
          word.className = "magnetic-word";
          for (const character of part) {
            const letter = document.createElement("span");
            letter.className = "magnetic-letter";
            letter.textContent = character;
            word.append(letter);
          }
          fragment.append(word);
          magneticWords.push(word);
        });
        const textGroup = document.createElement("span");
        textGroup.className = "magnetic-text";
        textGroup.append(fragment);
        node.replaceWith(textGroup);
      });
    });

    const nearbyWords = new Set();
    const magneticObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          nearbyWords.add(entry.target);
          return;
        }
        nearbyWords.delete(entry.target);
        entry.target.classList.remove("is-tracking");
        entry.target.querySelectorAll(".magnetic-letter").forEach((letter) => { letter.style.transform = ""; });
      });
    }, { rootMargin: "180px" });
    magneticWords.forEach((word) => magneticObserver.observe(word));

    let latestPointer = null;
    let textFrame = 0;
    const updateMagneticText = () => {
      textFrame = 0;
      if (!latestPointer) return;
      const { x: pointerX, y: pointerY } = latestPointer;
      const wordStates = [];
      for (const word of nearbyWords) {
        const bounds = word.getBoundingClientRect();
        const closestX = Math.max(bounds.left, Math.min(pointerX, bounds.right));
        const closestY = Math.max(bounds.top, Math.min(pointerY, bounds.bottom));
        const distance = Math.hypot(pointerX - closestX, pointerY - closestY);
        const strength = Math.max(0, 1 - distance / 155);
        wordStates.push({ word, strength });
      }
      wordStates.forEach(({ word, strength }) => {
        if (!strength && !word.classList.contains("is-tracking")) return;
        word.classList.toggle("is-tracking", strength > 0.18);
        word.querySelectorAll(".magnetic-letter").forEach((letter) => {
          if (!strength) {
            letter.style.transform = "";
            return;
          }
          const letterBounds = letter.getBoundingClientRect();
          const dx = pointerX - (letterBounds.left + letterBounds.width / 2);
          const dy = pointerY - (letterBounds.top + letterBounds.height / 2);
          letter.style.transform = `translate(${dx * strength * 0.045}px, ${dy * strength * 0.045}px) scale(${1 + strength * 0.075})`;
        });
      });
    };

    const animateText = (event) => {
      if (event.pointerType === "touch") return;
      trail.push({ x: event.clientX, y: event.clientY, life: 1 });
      if (trail.length > 32) trail.shift();
      if (!trailFrame) trailFrame = requestAnimationFrame(drawTrail);
      latestPointer = { x: event.clientX, y: event.clientY };
      if (!textFrame) textFrame = requestAnimationFrame(updateMagneticText);
    };

    window.addEventListener("pointermove", animateText, { passive: true });
    window.addEventListener("pagehide", () => {
      cancelAnimationFrame(trailFrame);
      cancelAnimationFrame(textFrame);
      window.removeEventListener("resize", resizeTrail);
      window.removeEventListener("pointermove", animateText);
      magneticObserver.disconnect();
    }, { once: true });
  }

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
      const details = entry.target.matches(".project-card")
        ? entry.target.querySelectorAll(".project-card__body > *")
        : entry.target.matches(".skill-group")
          ? entry.target.querySelectorAll(".skill-pills span")
          : [];
      if (details.length) gsap.fromTo(details, { y: 12, autoAlpha: 0 }, {
        y: 0,
        autoAlpha: 1,
        duration: 0.42,
        stagger: 0.055,
        delay: 0.16,
        ease: "power2.out",
        clearProps: "opacity,visibility,transform",
      });
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.16, rootMargin: "0px 0px -40px 0px" });

  document.querySelectorAll(".project-card, .skill-group, .about-section__content").forEach((element) => revealObserver.observe(element));

  document.querySelectorAll(".project-card__visual").forEach((card) => {
    gsap.set(card, { transformPerspective: 1100, transformOrigin: "50% 50%" });
    const rotateXTo = gsap.quickTo(card, "rotationX", { duration: 0.55, ease: "power3.out" });
    const rotateYTo = gsap.quickTo(card, "rotationY", { duration: 0.55, ease: "power3.out" });
    const art = card.querySelector(".crop-art, .navigator-art, .rental-art, .project-screenshot");
    const artXTo = art && gsap.quickTo(art, "x", { duration: 0.7, ease: "power3.out" });
    const artYTo = art && gsap.quickTo(art, "y", { duration: 0.7, ease: "power3.out" });

    card.addEventListener("pointermove", (event) => {
      if (event.pointerType === "touch") return;
      const bounds = card.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width;
      const y = (event.clientY - bounds.top) / bounds.height;
      rotateXTo((0.5 - y) * 20);
      rotateYTo((x - 0.5) * 24);
      artXTo?.((0.5 - x) * 30);
      artYTo?.((0.5 - y) * 24);
      card.style.setProperty("--card-x", `${x * 100}%`);
      card.style.setProperty("--card-y", `${y * 100}%`);
      card.classList.add("is-pointed");
    }, { passive: true });

    card.addEventListener("pointerleave", () => {
      rotateXTo(0);
      rotateYTo(0);
      artXTo?.(0);
      artYTo?.(0);
      card.classList.remove("is-pointed");
    }, { passive: true });
  });

  const hero = document.querySelector(".hero");
  const visual = document.querySelector(".hero__visual");
  const frame = document.querySelector(".portrait-frame");

  if (hero && visual && frame) {
    const glow = hero.querySelector(".hero-pointer-glow");
    const visualGlow = visual.querySelector(".visual-glow");
    const orb = visual.querySelector(".orb--large");
    const orbit = visual.querySelector(".orbit--one");
    gsap.set(frame, { transformPerspective: 1700, rotationY: -12, rotationZ: 1, transformOrigin: "50% 50%" });
    const frameXTo = gsap.quickTo(frame, "x", { duration: 0.42, ease: "power3.out" });
    const frameYTo = gsap.quickTo(frame, "y", { duration: 0.42, ease: "power3.out" });
    const frameRXTo = gsap.quickTo(frame, "rotationX", { duration: 0.42, ease: "power3.out" });
    const frameRYTo = gsap.quickTo(frame, "rotationY", { duration: 0.42, ease: "power3.out" });
    const frameRZTo = gsap.quickTo(frame, "rotationZ", { duration: 0.42, ease: "power3.out" });
    const glowXTo = visualGlow && gsap.quickTo(visualGlow, "x", { duration: 0.9, ease: "power3.out" });
    const glowYTo = visualGlow && gsap.quickTo(visualGlow, "y", { duration: 0.9, ease: "power3.out" });
    const orbXTo = orb && gsap.quickTo(orb, "x", { duration: 1.1, ease: "power3.out" });
    const orbYTo = orb && gsap.quickTo(orb, "y", { duration: 1.1, ease: "power3.out" });
    const orbitRotateTo = orbit && gsap.quickTo(orbit, "rotation", { duration: 1.3, ease: "power3.out" });

    hero.addEventListener("pointermove", (event) => {
      if (event.pointerType === "touch") return;
      const heroBounds = hero.getBoundingClientRect();
      hero.classList.add("has-pointer");
      hero.style.setProperty("--cursor-x", `${event.clientX - heroBounds.left}px`);
      hero.style.setProperty("--cursor-y", `${event.clientY - heroBounds.top}px`);

      const visualBounds = visual.getBoundingClientRect();
      const x = (event.clientX - visualBounds.left) / visualBounds.width - 0.5;
      const y = (event.clientY - visualBounds.top) / visualBounds.height - 0.5;
      const heroX = (event.clientX - heroBounds.left) / heroBounds.width * 2 - 1;
      const heroY = (event.clientY - heroBounds.top) / heroBounds.height * 2 - 1;
      glowXTo?.(-x * 54);
      glowYTo?.(-y * 44);
      orbXTo?.(-x * 38);
      orbYTo?.(y * 32);
      orbitRotateTo?.(x * 15 + y * 7);
      frameXTo(-heroX * 22);
      frameYTo(-heroY * 18);
      frameRXTo(-heroY * 25);
      frameRYTo(-12 + heroX * 36);
      frameRZTo(heroX * 5);
    }, { passive: true });

    hero.addEventListener("pointerleave", () => {
      hero.classList.remove("has-pointer");
      frameXTo(0);
      frameYTo(0);
      frameRXTo(0);
      frameRYTo(-12);
      frameRZTo(1);
    }, { passive: true });

    frame.addEventListener("pointermove", (event) => {
      if (event.pointerType === "touch") return;
      const bounds = frame.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width;
      const y = (event.clientY - bounds.top) / bounds.height;
      frame.classList.add("is-active");
      frame.style.setProperty("--spot-x", `${x * 100}%`);
      frame.style.setProperty("--spot-y", `${y * 100}%`);
      frame.style.setProperty("--pointer-x", `${x * 100}%`);
      frame.style.setProperty("--pointer-y", `${y * 100}%`);
      frameXTo((x - 0.5) * 34);
      frameYTo((y - 0.5) * 26);
      frameRXTo((0.5 - y) * 30);
      frameRYTo(-12 + (x - 0.5) * 46);
      frameRZTo(1 + (x - 0.5) * 8);
    }, { passive: true });

    frame.addEventListener("pointerleave", () => {
      frame.classList.remove("is-active");
      frameXTo(0);
      frameYTo(0);
      frameRXTo(0);
      frameRYTo(-12);
      frameRZTo(1);
    }, { passive: true });
  }
}
