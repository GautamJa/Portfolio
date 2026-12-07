import * as THREE from "three";

const hero = document.querySelector(".hero");
const canvas = document.querySelector(".hero-3d-scene");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (hero && canvas && !reduceMotion) {
  let renderer;
  let animationFrame = 0;
  let visible = true;
  let resizeObserver;
  let lastFrame = 0;
  let draggedFigure = null;
  const pointer = new THREE.Vector2();
  const smoothPointer = new THREE.Vector2();
  const figures = [];
  const raycaster = new THREE.Raycaster();
  const projected = new THREE.Vector3();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80);
  const scene = new THREE.Scene();
  camera.position.z = 11;

  scene.add(new THREE.HemisphereLight(0xcfe2ff, 0x152038, 2.1));
  const keyLight = new THREE.DirectionalLight(0xffffff, 2.8);
  keyLight.position.set(-3, 5, 8);
  scene.add(keyLight);
  const rimLight = new THREE.PointLight(0x65ddec, 20, 18);
  rimLight.position.set(4, 1, 4);
  scene.add(rimLight);

  const materials = {
    navy: new THREE.MeshStandardMaterial({ color: 0x18263d, metalness: 0.55, roughness: 0.31 }),
    blue: new THREE.MeshStandardMaterial({ color: 0x5796ff, metalness: 0.42, roughness: 0.28 }),
    teal: new THREE.MeshStandardMaterial({ color: 0x39c9c1, metalness: 0.35, roughness: 0.28 }),
    lilac: new THREE.MeshStandardMaterial({ color: 0x9d8bff, metalness: 0.42, roughness: 0.3 }),
    silver: new THREE.MeshStandardMaterial({ color: 0xd8e6f8, metalness: 0.72, roughness: 0.2 }),
    visor: new THREE.MeshStandardMaterial({ color: 0x08111e, metalness: 0.55, roughness: 0.16 }),
    glow: new THREE.MeshStandardMaterial({ color: 0x9df8ff, emissive: 0x38cde5, emissiveIntensity: 2.3, metalness: 0.25, roughness: 0.18 }),
  };

  function part(parent, geometry, material, position, scale = [1, 1, 1]) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    parent.add(mesh);
    return mesh;
  }

  function bone(parent, start, end, radius, material) {
    const a = new THREE.Vector3(...start);
    const b = new THREE.Vector3(...end);
    const direction = b.clone().sub(a);
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, Math.max(direction.length() - radius * 2, 0.04), 5, 10), material);
    mesh.position.copy(a.add(b).multiplyScalar(0.5));
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    parent.add(mesh);
    return mesh;
  }

  function makeArm(parent, side, bodyMaterial) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.27, 0.22, 0);
    parent.add(pivot);
    part(pivot, new THREE.SphereGeometry(0.105, 14, 10), materials.silver, [0, 0, 0]);
    bone(pivot, [0, -0.03, 0], [side * 0.12, -0.19, 0.01], 0.075, bodyMaterial);
    part(pivot, new THREE.SphereGeometry(0.08, 12, 10), materials.silver, [side * 0.12, -0.19, 0.01]);
    bone(pivot, [side * 0.12, -0.19, 0.01], [side * 0.09, -0.38, 0.03], 0.065, materials.navy);
    part(pivot, new THREE.SphereGeometry(0.073, 12, 10), bodyMaterial, [side * 0.09, -0.4, 0.03]);
    return pivot;
  }

  function makeLeg(parent, side, bodyMaterial) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.12, -0.3, 0);
    parent.add(pivot);
    part(pivot, new THREE.SphereGeometry(0.09, 12, 10), materials.silver, [0, 0, 0]);
    bone(pivot, [0, -0.02, 0], [side * 0.015, -0.25, 0], 0.09, bodyMaterial);
    part(pivot, new THREE.SphereGeometry(0.09, 12, 10), materials.silver, [side * 0.015, -0.25, 0]);
    bone(pivot, [side * 0.015, -0.25, 0], [side * 0.025, -0.47, 0.025], 0.07, materials.navy);
    part(pivot, new THREE.BoxGeometry(0.16, 0.085, 0.22), materials.silver, [side * 0.025, -0.49, 0.09], [1, 1, 0.82]);
    return pivot;
  }

  function makeCharacter(colorMaterial, scale, x, y, phase, followsPointer = false) {
    const group = new THREE.Group();
    group.position.set(x, y, -0.65);
    group.scale.setScalar(scale);
    scene.add(group);

    // Small explorer robot with a reflective visor, chest light, and articulated limbs.
    part(group, new THREE.BoxGeometry(0.18, 0.34, 0.16), materials.navy, [0, 0.03, -0.16]);
    part(group, new THREE.SphereGeometry(0.13, 16, 12), materials.silver, [0, 0.14, -0.24]);
    part(group, new THREE.CapsuleGeometry(0.22, 0.34, 6, 14), colorMaterial, [0, -0.02, 0]);
    part(group, new THREE.BoxGeometry(0.19, 0.14, 0.055), materials.navy, [0, 0.04, 0.205], [1, 1, 0.5]);
    part(group, new THREE.SphereGeometry(0.035, 12, 10), materials.glow, [0, 0.045, 0.24], [1, 1, 0.45]);

    part(group, new THREE.SphereGeometry(0.3, 24, 18), materials.silver, [0, 0.53, 0], [1, 1.04, 0.88]);
    part(group, new THREE.SphereGeometry(0.235, 24, 16), materials.visor, [0, 0.54, 0.19], [1, 0.68, 0.48]);
    part(group, new THREE.SphereGeometry(0.027, 12, 10), materials.glow, [-0.075, 0.55, 0.292]);
    part(group, new THREE.SphereGeometry(0.027, 12, 10), materials.glow, [0.075, 0.55, 0.292]);
    part(group, new THREE.CylinderGeometry(0.018, 0.026, 0.13, 10), materials.blue, [0, 0.865, -0.015]);
    part(group, new THREE.SphereGeometry(0.045, 12, 10), materials.glow, [0, 0.94, -0.015]);
    part(group, new THREE.CylinderGeometry(0.035, 0.035, 0.14, 12), colorMaterial, [-0.3, 0.18, 0], [1, 1.3, 1]);
    part(group, new THREE.CylinderGeometry(0.035, 0.035, 0.14, 12), colorMaterial, [0.3, 0.18, 0], [1, 1.3, 1]);

    const armLeft = makeArm(group, -1, colorMaterial);
    const armRight = makeArm(group, 1, colorMaterial);
    const legLeft = makeLeg(group, -1, colorMaterial);
    const legRight = makeLeg(group, 1, colorMaterial);
    const figure = {
      group,
      home: new THREE.Vector3(x, y, -0.65),
      target: new THREE.Vector3(x, y, -0.65),
      offset: new THREE.Vector2(),
      phase,
      scale,
      followsPointer,
      dragging: false,
      armLeft,
      armRight,
      legLeft,
      legRight,
      chest: group.children[4],
    };
    figures.push(figure);
    return figure;
  }

  function viewSizeAt(z = -0.65) {
    const height = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (camera.position.z - z);
    return { width: height * camera.aspect, height };
  }

  function resize() {
    if (!renderer) return;
    const width = Math.max(hero.clientWidth, 1);
    const height = Math.max(hero.clientHeight, 1);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    const view = viewSizeAt();
    const compact = width < 680;
    const anchors = compact
      ? [[-0.33, -0.27], [0.32, -0.21], [0, 0.35]]
      : [[-0.39, -0.28], [0.4, -0.31], [-0.02, 0.37]];
    figures.forEach((figure, index) => {
      figure.scale = compact ? 0.54 : 0.78;
      figure.group.scale.setScalar(figure.scale);
      if (figure.followsPointer || figure.dragging) return;
      figure.home.set(anchors[index][0] * view.width, anchors[index][1] * view.height, -0.65);
      figure.target.copy(figure.home);
    });
  }

  function updatePointer(event) {
    const bounds = hero.getBoundingClientRect();
    pointer.set(
      THREE.MathUtils.clamp(((event.clientX - bounds.left) / bounds.width - 0.5) * 2, -1, 1),
      THREE.MathUtils.clamp((0.5 - (event.clientY - bounds.top) / bounds.height) * 2, -1, 1),
    );
  }

  function toScreenPosition(group) {
    projected.copy(group.position).project(camera);
    const bounds = hero.getBoundingClientRect();
    return {
      x: bounds.left + (projected.x + 1) * bounds.width / 2,
      y: bounds.top + (1 - projected.y) * bounds.height / 2,
    };
  }

  function pointerWorldPosition() {
    const view = viewSizeAt();
    return new THREE.Vector3(pointer.x * view.width / 2, pointer.y * view.height / 2, -0.65);
  }

  function onPointerDown(event) {
    if (event.button !== 0 || event.target.closest("a, button, input, textarea, select")) return;
    const hit = figures.filter((figure) => !figure.followsPointer && !figure.dragging)
      .map((figure) => ({ figure, screen: toScreenPosition(figure.group) }))
      .map((item) => ({ ...item, distance: Math.hypot(event.clientX - item.screen.x, event.clientY - item.screen.y) }))
      .sort((a, b) => a.distance - b.distance)[0];
    if (!hit || hit.distance > 68) return;
    draggedFigure = hit.figure;
    draggedFigure.dragging = true;
    const worldPointer = pointerWorldPosition();
    draggedFigure.offset.set(draggedFigure.group.position.x - worldPointer.x, draggedFigure.group.position.y - worldPointer.y);
    hero.classList.add("is-dragging");
    hero.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  }

  function onPointerMove(event) {
    if (event.pointerType === "touch" && !draggedFigure) return;
    updatePointer(event);
    if (draggedFigure) {
      const next = pointerWorldPosition();
      draggedFigure.target.set(next.x + draggedFigure.offset.x, next.y + draggedFigure.offset.y, -0.65);
      return;
    }
    const hovered = figures.some((figure) => {
      if (figure.followsPointer) return false;
      const screen = toScreenPosition(figure.group);
      return Math.hypot(event.clientX - screen.x, event.clientY - screen.y) < 66;
    });
    hero.classList.toggle("figure-hover", hovered);
  }

  function onPointerUp() {
    if (!draggedFigure) return;
    draggedFigure.dragging = false;
    draggedFigure = null;
    hero.classList.remove("is-dragging");
  }

  function onPointerLeave() {
    if (!draggedFigure) {
      pointer.set(0, 0);
      hero.classList.remove("figure-hover");
    }
  }

  function draw(time) {
    animationFrame = requestAnimationFrame(draw);
    if (!visible || time - lastFrame < 1000 / 50) return;
    lastFrame = time;
    const seconds = time * 0.001;
    smoothPointer.lerp(pointer, 0.08);
    const followTarget = pointerWorldPosition();
    figures.forEach((figure) => {
      const { group, phase, speed = 1, scale } = figure;
      if (figure.followsPointer && !figure.dragging) {
        figure.target.set(followTarget.x, followTarget.y, -0.65);
      }
      group.position.lerp(figure.target, figure.dragging ? 0.32 : 0.085);
      const bob = Math.sin(seconds * 1.7 + phase) * 0.11;
      group.position.y += bob * 0.025;
      group.rotation.y += ((smoothPointer.x * 0.38 + Math.sin(seconds * 0.55 + phase) * 0.12) - group.rotation.y) * 0.08;
      group.rotation.x += ((-smoothPointer.y * 0.24 + Math.cos(seconds * 0.62 + phase) * 0.08) - group.rotation.x) * 0.08;
      group.rotation.z += (Math.sin(seconds * 0.72 + phase) * 0.08 - group.rotation.z) * 0.07;
      figure.armLeft.rotation.z = Math.sin(seconds * speed + phase) * 0.16 - 0.1;
      figure.armRight.rotation.z = Math.sin(seconds * speed + phase + Math.PI) * 0.2 + 0.1;
      figure.legLeft.rotation.z = Math.sin(seconds * speed + phase) * 0.09;
      figure.legRight.rotation.z = Math.sin(seconds * speed + phase + Math.PI) * 0.09;
      figure.chest.scale.setScalar(1 + Math.sin(seconds * 2.1 + phase) * 0.035);
      group.scale.setScalar(scale * (1 + Math.sin(seconds * 1.1 + phase) * 0.015));
    });
    renderer.render(scene, camera);
  }

  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const palette = [materials.blue, materials.teal, materials.lilac];
    makeCharacter(palette[0], 0.78, 0, 0, 0.1);
    makeCharacter(palette[1], 0.78, 0, 0, 2.2);
    makeCharacter(palette[2], 0.78, 0, 0, 4.4, true);

    const dustPositions = Array.from({ length: 72 }, () => new THREE.Vector3((Math.random() - 0.5) * 15, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 3 - 1.5));
    const dust = new THREE.Points(
      new THREE.BufferGeometry().setFromPoints(dustPositions),
      new THREE.PointsMaterial({ color: 0xb9d8ff, size: 0.018, transparent: true, opacity: 0.42, depthWrite: false }),
    );
    scene.add(dust);

    resize();
    hero.addEventListener("pointermove", onPointerMove, { passive: true });
    hero.addEventListener("pointerdown", onPointerDown);
    hero.addEventListener("pointerleave", onPointerLeave, { passive: true });
    window.addEventListener("pointerup", onPointerUp);
    if ("ResizeObserver" in window) {
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(hero);
    } else {
      window.addEventListener("resize", resize, { passive: true });
    }
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) renderer.render(scene, camera);
    }, { rootMargin: "100px" }).observe(hero);
    animationFrame = requestAnimationFrame(draw);

    window.addEventListener("pagehide", () => {
      cancelAnimationFrame(animationFrame);
      resizeObserver?.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointerup", onPointerUp);
      hero.removeEventListener("pointermove", onPointerMove);
      hero.removeEventListener("pointerdown", onPointerDown);
      hero.removeEventListener("pointerleave", onPointerLeave);
      renderer?.dispose();
      scene.traverse((object) => {
        object.geometry?.dispose();
        if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
        else object.material?.dispose();
      });
      Object.values(materials).forEach((material) => material.dispose());
    }, { once: true });
  } catch (error) {
    console.info("3D hero figures unavailable on this device.", error);
    renderer?.dispose();
    canvas.remove();
  }
}
