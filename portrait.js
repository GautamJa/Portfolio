import * as THREE from "three";

const frame = document.querySelector(".portrait-frame");
const image = document.querySelector(".portrait");
const canvas = document.querySelector(".portrait-canvas");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (frame && image && canvas && !reduceMotion) {
  const pointer = { x: 0, y: 0 };
  let renderer;
  let scene;
  let camera;
  let mesh;
  let material;
  let texture;
  let animationFrame = 0;
  let visible = true;
  let lastFrame = 0;
  let resizeObserver;

  const targetX = window.gsap?.quickTo(pointer, "x", { duration: 0.65, ease: "power3.out" });
  const targetY = window.gsap?.quickTo(pointer, "y", { duration: 0.65, ease: "power3.out" });

  const vertexShader = `
    varying vec2 vUv;
    varying float vRelief;
    uniform sampler2D uPortrait;
    uniform vec2 uPointer;
    uniform float uHover;
    uniform float uTime;

    void main() {
      vUv = uv;
      vec3 source = texture2D(uPortrait, uv).rgb;
      float luminance = dot(source, vec3(0.2126, 0.7152, 0.0722));
      float centerDepth = 1.0 - smoothstep(0.12, 0.85, length((uv - 0.5) * vec2(0.9, 1.0)));
      vec2 cursorUV = vec2(0.5 + uPointer.x * 0.34, 0.5 - uPointer.y * 0.31);
      float cursorDistance = length((uv - cursorUV) * vec2(0.82, 1.0));
      float cursorBulge = exp(-cursorDistance * 4.2) * 0.34 * uHover;
      float relief = (luminance - 0.42) * 0.28 + centerDepth * 0.075 + cursorBulge;
      float pointerDepth = (uv.x - 0.5) * uPointer.x * 0.62 + (uv.y - 0.5) * uPointer.y * 0.54;
      float ripple = sin(uv.x * 9.0 + uTime * 0.52) * sin(uv.y * 8.0 - uTime * 0.43) * (0.012 + 0.018 * uHover);
      vec3 displaced = position;
      displaced.z += relief + pointerDepth + ripple;
      vRelief = relief + pointerDepth + ripple;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
    }
  `;

  const fragmentShader = `
    varying vec2 vUv;
    varying float vRelief;
    uniform sampler2D uPortrait;
    uniform vec2 uPointer;
    uniform float uHover;

    void main() {
      vec3 portraitColor = texture2D(uPortrait, vUv).rgb;
      vec3 normal = normalize(vec3(-dFdx(vRelief) * 7.0, -dFdy(vRelief) * 7.0, 1.0));
      vec3 lightDirection = normalize(vec3(0.22 + uPointer.x * 1.4, 0.58 - uPointer.y * 1.1, 1.0));
      float diffuse = 0.62 + 0.56 * max(dot(normal, lightDirection), 0.0);
      vec2 highlightPoint = vec2(0.5 + uPointer.x * 0.34, 0.5 - uPointer.y * 0.31);
      float highlight = exp(-distance(vUv, highlightPoint) * 13.0) * 0.62 * uHover;
      float edgeLight = pow(1.0 - max(normal.z, 0.0), 2.0) * 0.32;
      vec3 litColor = portraitColor * diffuse + (highlight + edgeLight) * vec3(0.42, 0.96, 0.76);
      gl_FragColor = vec4(litColor, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `;

  function setPointer(event) {
    const bounds = frame.getBoundingClientRect();
    const x = THREE.MathUtils.clamp(((event.clientX - bounds.left) / bounds.width - 0.5) * 2, -1, 1);
    const y = THREE.MathUtils.clamp((0.5 - (event.clientY - bounds.top) / bounds.height) * 2, -1, 1);
    material.uniforms.uHover.value = 1;
    frame.classList.add("is-active");
    if (targetX && targetY) {
      targetX(x);
      targetY(y);
    } else {
      pointer.x = x;
      pointer.y = y;
    }
  }

  function resetPointer() {
    if (material) material.uniforms.uHover.value = 0;
    frame.classList.remove("is-active");
    if (targetX && targetY) {
      targetX(0);
      targetY(0);
    } else {
      pointer.x = 0;
      pointer.y = 0;
    }
  }

  function resize() {
    if (!renderer || !camera || !mesh) return;
    const width = Math.max(frame.clientWidth, 1);
    const height = Math.max(frame.clientHeight, 1);
    const aspect = width / height;
    camera.left = -aspect;
    camera.right = aspect;
    camera.top = 1;
    camera.bottom = -1;
    camera.updateProjectionMatrix();
    mesh.scale.x = aspect;
    renderer.setSize(width, height, false);
  }

  function draw(time) {
    animationFrame = requestAnimationFrame(draw);
    if (!visible || time - lastFrame < 1000 / 50) return;
    lastFrame = time;
    const seconds = time * 0.001;
    material.uniforms.uTime.value = seconds;
    material.uniforms.uPointer.value.set(pointer.x, pointer.y);
    const idleY = Math.sin(seconds * 0.7) * 0.065;
    const idleX = Math.cos(seconds * 0.52) * 0.04;
    mesh.rotation.y += (pointer.x * 0.4 + idleY - mesh.rotation.y) * 0.075;
    mesh.rotation.x += (-pointer.y * 0.31 + idleX - mesh.rotation.x) * 0.075;
    mesh.rotation.z += (pointer.x * -0.08 + Math.sin(seconds * 0.36) * 0.018 - mesh.rotation.z) * 0.07;
    const breathing = 1 + Math.sin(seconds * 0.8) * 0.006;
    mesh.scale.y = breathing;
    renderer.render(scene, camera);
  }

  function start() {
    if (renderer || !image.complete || !image.naturalWidth) return;
    try {
      const isCoarse = window.matchMedia("(pointer: coarse)").matches;
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !isCoarse, powerPreference: "low-power" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCoarse ? 1.25 : 1.6));
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      scene = new THREE.Scene();
      camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
      camera.position.z = 3;
      texture = new THREE.TextureLoader().load(image.currentSrc || image.src, () => {
        renderer.render(scene, camera);
        frame.classList.add("webgl-ready");
      });
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.generateMipmaps = false;

      material = new THREE.ShaderMaterial({
        uniforms: {
          uPortrait: { value: texture },
          uPointer: { value: new THREE.Vector2() },
          uTime: { value: 0 },
          uHover: { value: 0 },
        },
        vertexShader,
        fragmentShader,
      });
      const geometry = new THREE.PlaneGeometry(2, 2, isCoarse ? 88 : 144, isCoarse ? 128 : 200);
      mesh = new THREE.Mesh(geometry, material);
      scene.add(mesh);
      resize();
      frame.addEventListener("pointermove", setPointer, { passive: true });
      frame.addEventListener("pointerleave", resetPointer, { passive: true });
      if ("ResizeObserver" in window) {
        resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(frame);
      } else {
        window.addEventListener("resize", resize, { passive: true });
      }
      new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) renderer.render(scene, camera);
      }, { rootMargin: "80px" }).observe(frame);
      animationFrame = requestAnimationFrame(draw);
    } catch (error) {
      console.info("WebGL portrait effect unavailable; using the regular photo instead.", error);
      frame.classList.remove("webgl-ready");
      if (renderer) renderer.dispose();
      renderer = null;
    }
  }

  if (image.complete && image.naturalWidth) start();
  else image.addEventListener("load", start, { once: true });
  window.addEventListener("pagehide", () => {
    cancelAnimationFrame(animationFrame);
    resizeObserver?.disconnect();
    window.removeEventListener("resize", resize);
    texture?.dispose();
    material?.dispose();
    renderer?.dispose();
  }, { once: true });
}
