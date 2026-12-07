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
  const pointer = new THREE.Vector2();
  const smoothPointer = new THREE.Vector2();
  const figures = [];
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80);
  camera.position.z = 11;

  function addFigure(geometry, color, opacity, size, x, y, speed, phase = 0) {
    const material = new THREE.MeshBasicMaterial({
      color,
      wireframe: true,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.scale.setScalar(size);
    mesh.position.set(x, y, -0.8);
    scene.add(mesh);
    figures.push({ mesh, x, y, speed, phase, size });
  }

  function resize() {
    if (!renderer) return;
    const width = Math.max(hero.clientWidth, 1);
    const height = Math.max(hero.clientHeight, 1);
    const aspect = width / height;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    const viewHeight = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
    const viewWidth = viewHeight * aspect;
    const compact = width < 680;
    figures.forEach((figure, index) => {
      const anchors = compact
        ? [[-0.34, -0.3], [0.33, 0.1], [0.32, -0.36]]
        : [[-0.34, -0.31], [0.03, 0.35], [0.34, -0.3]];
      const anchor = anchors[index];
      figure.x = anchor[0] * viewWidth;
      figure.y = anchor[1] * viewHeight;
    });
  }

  function onPointerMove(event) {
    if (event.pointerType === "touch") return;
    const bounds = hero.getBoundingClientRect();
    pointer.set(
      THREE.MathUtils.clamp(((event.clientX - bounds.left) / bounds.width - 0.5) * 2, -1, 1),
      THREE.MathUtils.clamp((0.5 - (event.clientY - bounds.top) / bounds.height) * 2, -1, 1),
    );
  }

  function onPointerLeave() {
    pointer.set(0, 0);
  }

  function draw(time) {
    animationFrame = requestAnimationFrame(draw);
    if (!visible || time - lastFrame < 1000 / 45) return;
    lastFrame = time;
    const seconds = time * 0.001;
    smoothPointer.lerp(pointer, 0.075);
    figures.forEach(({ mesh, x, y, speed, phase, size }) => {
      mesh.rotation.x += (0.22 * Math.sin(seconds * speed + phase) + smoothPointer.y * 0.42 - mesh.rotation.x) * 0.08;
      mesh.rotation.y += (0.28 * Math.cos(seconds * speed * 0.8 + phase) + smoothPointer.x * 0.62 - mesh.rotation.y) * 0.08;
      mesh.rotation.z += (Math.sin(seconds * speed + phase) * 0.12 + smoothPointer.x * 0.18 - mesh.rotation.z) * 0.07;
      mesh.position.x += (x + smoothPointer.x * (0.22 + size * 0.2) - mesh.position.x) * 0.05;
      mesh.position.y += (y + smoothPointer.y * (0.18 + size * 0.14) + Math.sin(seconds * speed + phase) * 0.12 - mesh.position.y) * 0.05;
    });
    renderer.render(scene, camera);
  }

  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    addFigure(new THREE.TorusKnotGeometry(0.68, 0.16, 96, 10, 2, 3), 0x82b7ff, 0.4, 0.82, 0, 0, 0.22, 0.2);
    addFigure(new THREE.IcosahedronGeometry(0.78, 1), 0x6de0da, 0.46, 0.72, 0, 0, 0.32, 2.2);
    addFigure(new THREE.OctahedronGeometry(0.9, 0), 0xb2a3ff, 0.42, 0.68, 0, 0, 0.27, 4.4);

    const points = [];
    for (let i = 0; i < 95; i += 1) {
      points.push((Math.random() - 0.5) * 15, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 3 - 1.5);
    }
    const dust = new THREE.Points(
      new THREE.BufferGeometry().setFromPoints(Array.from({ length: 95 }, (_, index) => new THREE.Vector3(points[index * 3], points[index * 3 + 1], points[index * 3 + 2]))),
      new THREE.PointsMaterial({ color: 0xb9d8ff, size: 0.018, transparent: true, opacity: 0.5, depthWrite: false }),
    );
    scene.add(dust);

    resize();
    hero.addEventListener("pointermove", onPointerMove, { passive: true });
    hero.addEventListener("pointerleave", onPointerLeave, { passive: true });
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
      hero.removeEventListener("pointermove", onPointerMove);
      hero.removeEventListener("pointerleave", onPointerLeave);
      renderer?.dispose();
      scene.traverse((object) => {
        object.geometry?.dispose();
        if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
        else object.material?.dispose();
      });
    }, { once: true });
  } catch (error) {
    console.info("3D hero figures unavailable on this device.", error);
    renderer?.dispose();
    canvas.remove();
  }
}
