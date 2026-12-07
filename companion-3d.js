import * as THREE from "three";
import { OutlineEffect } from "three/addons/effects/OutlineEffect.js";

const visual = document.querySelector(".hero__visual");
const photo = document.querySelector(".portrait-frame");
const stage = document.querySelector(".pirate-companion");
const canvas = stage?.querySelector(".pirate-companion__canvas");
const hitbox = stage?.querySelector(".pirate-companion__hitbox");
const bubble = stage?.querySelector(".pirate-companion__message");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (visual && photo && stage && canvas && hitbox && bubble) {
  let renderer;
  let outline;
  let resizeObserver;
  let animationFrame = 0;
  let lastFrame = 0;
  let visible = true;
  let pointerDown = false;
  let dragged = false;
  let startX = 0;
  let startY = 0;
  let dragOffset;
  let dropStart = 0;
  let dropVelocity = 0;
  let returnStart = 0;
  let returnFrom;
  let returnTimer;
  let ignoreClickUntil = 0;
  let scared = false;
  let speechOpen = false;
  let idleTime = 0;
  const pointer = new THREE.Vector2();
  const raycaster = new THREE.Raycaster();
  const dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const dragPoint = new THREE.Vector3();
  const projected = new THREE.Vector3();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 80);
  const scene = new THREE.Scene();
  const model = new THREE.Group();
  const head = new THREE.Group();
  const eyeLeft = new THREE.Group();
  const eyeRight = new THREE.Group();
  const armWave = new THREE.Group();
  const armRest = new THREE.Group();
  const home = new THREE.Vector3();
  const target = new THREE.Vector3();
  const homeRotation = new THREE.Euler(0, 0.06, 0);
  const rootScale = 0.42;
  const cameraDistance = 5.2;
  camera.position.set(0, 0, cameraDistance);
  scene.add(model);

  const rampPixels = new Uint8Array([
    42, 37, 55, 255,
    103, 93, 112, 255,
    174, 164, 178, 255,
    255, 255, 255, 255,
  ]);
  const toonRamp = new THREE.DataTexture(rampPixels, 4, 1, THREE.RGBAFormat);
  toonRamp.magFilter = THREE.NearestFilter;
  toonRamp.minFilter = THREE.NearestFilter;
  toonRamp.generateMipmaps = false;
  toonRamp.needsUpdate = true;

  function toon(color, extra = {}) {
    return new THREE.MeshToonMaterial({ color, gradientMap: toonRamp, ...extra });
  }

  const mat = {
    skin: toon(0xf2ad87),
    skinShadow: toon(0xca755f),
    red: toon(0xd9363a),
    redDark: toon(0x872637),
    shorts: toon(0x3558bb),
    shortsLight: toon(0x6687e2),
    straw: toon(0xe8ad53),
    strawLight: toon(0xffd57a),
    strawDark: toon(0xa86439),
    hair: toon(0x241b25),
    hairLight: toon(0x493039),
    white: toon(0xfff5e6),
    sandal: toon(0x4f302b),
    sole: toon(0x231e28),
    eye: toon(0x35212b),
    iris: toon(0x874a43),
    mouth: toon(0x5a242d),
    scar: toon(0x9d4550),
    glint: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    sweat: new THREE.MeshToonMaterial({ color: 0x83dcff, gradientMap: toonRamp, transparent: true, opacity: 0.88 }),
    shadow: new THREE.MeshBasicMaterial({ color: 0x07101c, transparent: true, opacity: 0.28, depthWrite: false }),
  };

  function mesh(parent, geometry, material, position, scale = [1, 1, 1]) {
    const object = new THREE.Mesh(geometry, material);
    object.position.set(...position);
    object.scale.set(...scale);
    parent.add(object);
    return object;
  }

  function bone(parent, from, to, radius, material, radialSegments = 14) {
    const start = new THREE.Vector3(...from);
    const end = new THREE.Vector3(...to);
    const direction = end.clone().sub(start);
    const object = new THREE.Mesh(
      new THREE.CapsuleGeometry(radius, Math.max(direction.length() - 2 * radius, 0.025), 6, radialSegments),
      material,
    );
    object.position.copy(start.add(end).multiplyScalar(0.5));
    object.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    parent.add(object);
    return object;
  }

  function addHairSpike(parent, x, y, z, length, rotation) {
    const spike = mesh(parent, new THREE.ConeGeometry(0.13, length, 8), mat.hair, [x, y, z], [0.9, 1, 0.78]);
    spike.rotation.z = rotation;
    spike.rotation.x = -0.12;
    return spike;
  }

  function makeEye(parent, x) {
    const group = new THREE.Group();
    group.position.set(x, 0.39, 0.37);
    parent.add(group);
    mesh(group, new THREE.SphereGeometry(0.112, 24, 18), mat.white, [0, 0, 0], [0.86, 1.15, 0.48]);
    const iris = mesh(group, new THREE.SphereGeometry(0.064, 20, 16), mat.iris, [0.012, -0.008, 0.044], [0.9, 1.08, 0.42]);
    mesh(group, new THREE.SphereGeometry(0.035, 16, 12), mat.eye, [0.012, -0.008, 0.07], [0.9, 1.1, 0.4]);
    mesh(group, new THREE.SphereGeometry(0.014, 12, 10), mat.glint, [-0.006, 0.019, 0.086], [1, 1, 0.4]);
    return { group, iris };
  }

  function makeModel() {
    // The pose is built as a small 3D figurine: hips sit on the photo edge and the legs hang over it.
    mesh(model, new THREE.SphereGeometry(0.55, 32, 20), mat.shadow, [0.05, -0.67, -0.12], [1.25, 0.16, 0.55]);

    // Legs, folded at the hips and hanging forward from the seated pose.
    const legOne = new THREE.Group();
    const legTwo = new THREE.Group();
    legOne.position.set(-0.15, -0.34, 0.08);
    legTwo.position.set(0.15, -0.34, 0.08);
    model.add(legOne, legTwo);
    for (const [leg, side] of [[legOne, -1], [legTwo, 1]]) {
      bone(leg, [0, 0, 0], [side * 0.18, -0.12, 0.28], 0.105, mat.skin);
      mesh(leg, new THREE.SphereGeometry(0.11, 18, 14), mat.skin, [side * 0.18, -0.12, 0.28]);
      bone(leg, [side * 0.18, -0.12, 0.28], [side * 0.2, -0.57, 0.3], 0.083, mat.skin);
      mesh(leg, new THREE.SphereGeometry(0.13, 18, 14), mat.sandal, [side * 0.2, -0.63, 0.37], [1.25, 0.37, 1.8]);
      mesh(leg, new THREE.BoxGeometry(0.26, 0.07, 0.36), mat.sole, [side * 0.2, -0.69, 0.39]);
      bone(leg, [side * 0.1, -0.62, 0.34], [side * 0.29, -0.61, 0.36], 0.025, mat.strawLight, 10);
    }

    // Shorts and belt.
    mesh(model, new THREE.CapsuleGeometry(0.285, 0.23, 6, 18), mat.shorts, [0, -0.29, 0], [1, 0.82, 0.8]);
    mesh(model, new THREE.TorusGeometry(0.275, 0.035, 10, 28), mat.strawDark, [0, -0.16, 0.02], [1, 0.75, 0.8]).rotation.x = Math.PI / 2;
    for (const x of [-0.16, 0.16]) {
      mesh(model, new THREE.CylinderGeometry(0.105, 0.12, 0.09, 18), mat.shortsLight, [x, -0.44, 0.03], [1, 1, 0.82]);
    }

    // Body and open red vest.
    mesh(model, new THREE.CapsuleGeometry(0.28, 0.43, 8, 20), mat.skin, [0, 0.12, 0], [1, 1.05, 0.78]);
    mesh(model, new THREE.SphereGeometry(0.16, 20, 16), mat.skinShadow, [0, 0.03, 0.205], [1, 0.56, 0.34]);
    const vestShape = new THREE.Shape();
    vestShape.moveTo(0.02, 0.43);
    vestShape.lineTo(0.29, 0.31);
    vestShape.lineTo(0.34, -0.18);
    vestShape.lineTo(0.2, -0.27);
    vestShape.lineTo(0.07, 0.08);
    vestShape.closePath();
    const vestGeometry = new THREE.ExtrudeGeometry(vestShape, { depth: 0.075, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.018, bevelSegments: 2 });
    mesh(model, vestGeometry, mat.red, [-0.02, 0.01, 0.21]);
    const vestOther = vestGeometry.clone();
    vestOther.scale(-1, 1, 1);
    vestOther.computeVertexNormals();
    mat.redDark.side = THREE.DoubleSide;
    mesh(model, vestOther, mat.redDark, [0.02, 0.01, 0.21]);
    for (const y of [0.23, 0.05, -0.12]) mesh(model, new THREE.SphereGeometry(0.025, 12, 10), mat.strawLight, [0.08, y, 0.29]);
    mesh(model, new THREE.CylinderGeometry(0.04, 0.04, 0.15, 12), mat.strawDark, [0, -0.19, 0.18], [1, 1, 0.45]);

    // Left arm rests across the vest. Right arm is a separate waving rig.
    armRest.position.set(-0.25, 0.31, 0.015);
    model.add(armRest);
    bone(armRest, [0, 0, 0], [-0.2, -0.06, 0.14], 0.09, mat.skin);
    bone(armRest, [-0.2, -0.06, 0.14], [-0.08, -0.21, 0.31], 0.073, mat.skin);
    mesh(armRest, new THREE.SphereGeometry(0.085, 16, 12), mat.skin, [-0.08, -0.21, 0.31]);
    armWave.position.set(0.25, 0.31, 0.01);
    model.add(armWave);
    bone(armWave, [0, 0, 0], [0.18, 0.2, 0.02], 0.09, mat.skin);
    mesh(armWave, new THREE.SphereGeometry(0.095, 16, 12), mat.skin, [0.18, 0.2, 0.02]);
    bone(armWave, [0.18, 0.2, 0.02], [0.1, 0.49, 0.1], 0.072, mat.skin);
    mesh(armWave, new THREE.SphereGeometry(0.105, 18, 14), mat.skin, [0.1, 0.53, 0.12]);
    for (let finger = 0; finger < 4; finger += 1) {
      const x = 0.1 + (finger - 1.5) * 0.043;
      bone(armWave, [x, 0.57, 0.12], [x + (finger - 1.5) * 0.018, 0.68 + (finger === 2 ? 0.035 : 0), 0.125], 0.022, mat.skin, 8);
    }

    // Head rig.
    head.position.y = 0.55;
    model.add(head);
    mesh(head, new THREE.SphereGeometry(0.405, 36, 28), mat.hair, [0, 0.37, -0.015], [1.1, 1.04, 0.86]);
    mesh(head, new THREE.SphereGeometry(0.355, 36, 28), mat.skin, [0, 0.34, 0.055], [1.02, 1.05, 0.82]);
    for (const side of [-1, 1]) {
      mesh(head, new THREE.SphereGeometry(0.095, 18, 14), mat.skin, [side * 0.345, 0.31, 0.02], [0.75, 1, 0.7]);
      mesh(head, new THREE.SphereGeometry(0.047, 14, 10), mat.skinShadow, [side * 0.37, 0.31, 0.06], [0.5, 0.7, 0.4]);
    }

    const eyeL = makeEye(head, -0.14);
    const eyeR = makeEye(head, 0.14);
    eyeLeft.add(eyeL.group);
    eyeRight.add(eyeR.group);
    // Eye groups are kept explicit for the blink and frightened reactions.
    head.add(eyeLeft, eyeRight);
    eyeL.group.position.set(-0.14, 0.39, 0.37);
    eyeR.group.position.set(0.14, 0.39, 0.37);
    eyeL.iris.userData.baseX = eyeL.iris.position.x;
    eyeR.iris.userData.baseX = eyeR.iris.position.x;

    const eyebrowLeft = bone(head, [-0.25, 0.53, 0.33], [-0.07, 0.56, 0.37], 0.026, mat.hair, 10);
    const eyebrowRight = bone(head, [0.07, 0.56, 0.37], [0.25, 0.53, 0.33], 0.026, mat.hair, 10);
    eyebrowLeft.userData.restY = eyebrowLeft.position.y;
    eyebrowRight.userData.restY = eyebrowRight.position.y;
    mesh(head, new THREE.SphereGeometry(0.045, 14, 10), mat.skinShadow, [0, 0.29, 0.39], [0.72, 0.75, 0.55]);
    // A small curved smile becomes a surprised open mouth while the figure is grabbed.
    const smileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.095, 0.18, 0.355),
      new THREE.Vector3(0, 0.145, 0.39),
      new THREE.Vector3(0.095, 0.18, 0.355),
    ]);
    const smile = mesh(head, new THREE.TubeGeometry(smileCurve, 16, 0.014, 8, false), mat.mouth, [0, 0, 0]);
    const scaredMouth = mesh(head, new THREE.SphereGeometry(0.07, 18, 14), mat.mouth, [0, 0.16, 0.37], [0.72, 0.12, 0.35]);
    scaredMouth.visible = false;
    const scar = new THREE.Group();
    scar.position.set(-0.25, 0.13, 0.33);
    for (let i = 0; i < 3; i += 1) bone(scar, [0, i * 0.045, 0], [0.06, i * 0.045 - 0.03, 0.005], 0.009, mat.scar, 6);
    head.add(scar);

    // Tousled black hair under a broad straw hat and its red band.
    for (const [x, y, z, length, angle] of [
      [-0.3, 0.51, 0.02, 0.33, -0.95], [-0.18, 0.62, 0.1, 0.36, -0.5], [-0.03, 0.65, 0.12, 0.34, -0.12],
      [0.13, 0.62, 0.1, 0.37, 0.25], [0.28, 0.53, 0.02, 0.32, 0.8], [-0.38, 0.34, 0, 0.27, -1.2],
      [0.38, 0.34, 0, 0.28, 1.15], [-0.2, 0.33, 0.29, 0.3, -0.45], [0.0, 0.38, 0.34, 0.27, 0.08], [0.2, 0.34, 0.29, 0.31, 0.5],
    ]) addHairSpike(head, x, y, z, length, angle);

    const hat = new THREE.Group();
    hat.position.set(0, 0.83, -0.01);
    hat.rotation.z = -0.035;
    head.add(hat);
    mesh(hat, new THREE.CylinderGeometry(0.68, 0.7, 0.075, 48), mat.straw, [0, 0, 0], [1, 1, 0.82]);
    mesh(hat, new THREE.CylinderGeometry(0.43, 0.49, 0.34, 40), mat.strawLight, [0, 0.17, -0.015], [1, 1, 0.9]);
    mesh(hat, new THREE.SphereGeometry(0.43, 32, 20), mat.straw, [0, 0.31, -0.02], [1, 0.39, 0.88]);
    const hatBand = mesh(hat, new THREE.TorusGeometry(0.47, 0.045, 12, 42), mat.red, [0, 0.07, 0], [1, 1, 0.86]);
    hatBand.rotation.x = Math.PI / 2;
    for (let i = -2; i <= 2; i += 1) {
      const seam = new THREE.Mesh(new THREE.TorusGeometry(0.64 - Math.abs(i) * 0.07, 0.008, 5, 36, Math.PI * 0.75), mat.strawDark);
      seam.position.set(i * 0.1, 0.041, 0.006);
      seam.rotation.z = i * 0.12;
      hat.add(seam);
    }

    // Panic cues: large eyes, raised brows, sweat, and flailing hands.
    const sweat = mesh(head, new THREE.SphereGeometry(0.075, 18, 14), mat.sweat, [0.48, 0.52, 0.23], [0.72, 1.3, 0.55]);
    sweat.visible = false;
    const sweatSpark = mesh(head, new THREE.SphereGeometry(0.025, 12, 10), mat.glint, [0.46, 0.56, 0.27]);
    sweatSpark.visible = false;

    return {
      model,
      head,
      eyeL: eyeL.group,
      eyeR: eyeR.group,
      irisL: eyeL.iris,
      irisR: eyeR.iris,
      eyebrowLeft,
      eyebrowRight,
      smile,
      armWave,
      armRest,
      mouth: scaredMouth,
      sweat,
      sweatSpark,
    };
  }

  const rig = makeModel();

  function worldAt(clientX, clientY, z = 0) {
    const bounds = canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - bounds.left) / bounds.width) * 2 - 1,
      1 - ((clientY - bounds.top) / bounds.height) * 2,
    );
    raycaster.setFromCamera(ndc, camera);
    dragPlane.constant = -z;
    return raycaster.ray.intersectPlane(dragPlane, dragPoint.clone());
  }

  function projectToStage(point) {
    projected.copy(point).project(camera);
    const bounds = canvas.getBoundingClientRect();
    return {
      x: (projected.x + 1) * bounds.width / 2,
      y: (1 - projected.y) * bounds.height / 2,
    };
  }

  function updateHome() {
    if (!photo || !visual) return;
    const frame = photo.getBoundingClientRect();
    const stageBounds = visual.getBoundingClientRect();
    const x = frame.left - stageBounds.left + frame.width * 0.79;
    const y = frame.top - stageBounds.top + frame.height * 0.24;
    const mapped = worldAt(stageBounds.left + x, stageBounds.top + y, 0);
    if (mapped) home.copy(mapped);
  }

  function resize() {
    if (!renderer) return;
    const width = Math.max(visual.clientWidth, 1);
    const height = Math.max(visual.clientHeight, 1);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    outline.setSize(width, height);
    updateHome();
  }

  function setScared(value) {
    scared = value;
    rig.smile.visible = !value;
    rig.mouth.visible = value;
    rig.sweat.visible = value;
    rig.sweatSpark.visible = value;
    rig.eyeL.scale.y = rig.eyeR.scale.y = value ? 1.3 : 1;
    rig.eyebrowLeft.position.y = rig.eyebrowLeft.userData.restY + (value ? 0.08 : 0);
    rig.eyebrowRight.position.y = rig.eyebrowRight.userData.restY + (value ? 0.08 : 0);
    if (value) {
      armWave.rotation.z = -0.72;
      armRest.rotation.z = 0.72;
    }
    hitbox.setAttribute("aria-label", value ? "Scared pirate assistant, release to drop" : "Talk with Gautam’s assistant; drag to move");
  }

  function setSpeech(open) {
    speechOpen = open;
    stage.classList.toggle("is-talking", open);
    hitbox.setAttribute("aria-expanded", String(open));
    bubble.setAttribute("aria-hidden", String(!open));
  }

  function updateHitbox() {
    const bounds = canvas.getBoundingClientRect();
    const crown = rig.model.localToWorld(new THREE.Vector3(0, 0.38, 0));
    const center = projectToStage(crown);
    const compact = bounds.width < 680;
    const width = compact ? 106 : 142;
    const height = compact ? 166 : 218;
    hitbox.style.width = `${width}px`;
    hitbox.style.height = `${height}px`;
    hitbox.style.pointerEvents = model.visible ? "auto" : "none";
    hitbox.style.left = `${center.x}px`;
    hitbox.style.top = `${center.y}px`;

    const messagePoint = projectToStage(rig.model.localToWorld(new THREE.Vector3(0.2, 1.74, 0.05)));
    const left = Math.max(8, Math.min(bounds.width - 225, messagePoint.x + 20));
    const top = Math.max(8, Math.min(bounds.height - 62, messagePoint.y - 35));
    bubble.style.left = `${left}px`;
    bubble.style.top = `${top}px`;
  }

  function updatePointer(event) {
    const bounds = visual.getBoundingClientRect();
    pointer.set(
      THREE.MathUtils.clamp(((event.clientX - bounds.left) / bounds.width - 0.5) * 2, -1, 1),
      THREE.MathUtils.clamp((0.5 - (event.clientY - bounds.top) / bounds.height) * 2, -1, 1),
    );
  }

  function onPointerDown(event) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    pointerDown = true;
    dragged = false;
    startX = event.clientX;
    startY = event.clientY;
    dragOffset = null;
    hitbox.setPointerCapture?.(event.pointerId);
    setScared(true);
  }

  function onPointerMove(event) {
    updatePointer(event);
    if (!pointerDown) return;
    if (!dragged && Math.hypot(event.clientX - startX, event.clientY - startY) < 6) return;
    if (!dragged) {
      dragged = true;
      setSpeech(false);
      stage.classList.add("is-dragging");
      const current = worldAt(event.clientX, event.clientY, 0);
      dragOffset = current ? model.position.clone().sub(current) : new THREE.Vector3();
      hitbox.focus({ preventScroll: true });
    }
    const next = worldAt(event.clientX, event.clientY, 0);
    if (next) {
      target.copy(next).add(dragOffset);
      const viewHeight = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
      const viewWidth = viewHeight * camera.aspect;
      target.x = THREE.MathUtils.clamp(target.x, -viewWidth * 0.48, viewWidth * 0.48);
      target.y = THREE.MathUtils.clamp(target.y, -viewHeight * 0.5 + 0.45, viewHeight * 0.48);
      model.position.lerp(target, 0.72);
    }
    event.preventDefault();
  }

  function beginDrop() {
    pointerDown = false;
    if (!dragged) {
      setScared(false);
      return;
    }
    dragged = false;
    ignoreClickUntil = Date.now() + 450;
    stage.classList.remove("is-dragging");
    setScared(true);
    dropStart = performance.now();
    dropVelocity = 0.5;
    setSpeech(false);
    window.clearTimeout(returnTimer);
    returnTimer = window.setTimeout(() => {
      updateHome();
      rig.model.visible = true;
      rig.model.scale.setScalar(rootScale * 0.72);
      rig.model.position.set(home.x, home.y + 0.55, 0);
      rig.model.rotation.set(0, 0.2, -0.2);
      returnFrom = rig.model.position.clone();
      returnStart = performance.now();
      setScared(false);
    }, 2000);
  }

  function onPointerUp() {
    if (pointerDown) beginDrop();
  }

  function onWindowPointerMove(event) {
    if (pointerDown) onPointerMove(event);
    else if (visual.matches(":hover")) updatePointer(event);
  }

  function onWindowPointerUp() {
    if (pointerDown) beginDrop();
  }

  function onPointerCancel() {
    if (pointerDown) beginDrop();
  }

  function onClick(event) {
    if (Date.now() < ignoreClickUntil) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    setSpeech(!speechOpen);
  }

  function onOutsidePointerDown(event) {
    if (!stage.contains(event.target)) setSpeech(false);
  }

  function onKeyDown(event) {
    if (event.key === "Escape") setSpeech(false);
  }

  function draw(time) {
    animationFrame = requestAnimationFrame(draw);
    if (!visible || time - lastFrame < 1000 / 48) return;
    const dt = Math.min((time - (lastFrame || time)) / 1000, 0.04);
    lastFrame = time;
    idleTime += dt;
    updateHome();

    const pulse = reduceMotion ? 0 : Math.sin(idleTime * 2.4) * 0.035;
    if (!pointerDown && !dragged && !dropStart && !returnStart) {
      model.position.lerp(home, 0.09);
      model.position.y += pulse * 0.04;
      model.rotation.y += (pointer.x * 0.12 - model.rotation.y) * 0.07;
      model.rotation.x += (-pointer.y * 0.065 - model.rotation.x) * 0.07;
      model.rotation.z += (Math.sin(idleTime * 0.85) * 0.028 - model.rotation.z) * 0.06;
      head.rotation.y += (pointer.x * 0.2 - head.rotation.y) * 0.11;
      head.rotation.x += (-pointer.y * 0.12 + Math.sin(idleTime * 1.2) * 0.025 - head.rotation.x) * 0.1;
      armWave.rotation.z = Math.sin(idleTime * 2.8) * 0.5 - 0.14;
      armWave.rotation.x = Math.sin(idleTime * 1.8) * 0.12;
      armRest.rotation.z = Math.sin(idleTime * 1.4) * 0.025;
      const blink = reduceMotion ? 1 : 1 - Math.max(0, 1 - Math.abs(((idleTime + 1.1) % 4.1) - 0.1) / 0.12);
      eyeLeft.scale.y = eyeRight.scale.y = scared ? 1.18 : blink;
      rig.irisL.position.x = 0.012 + pointer.x * 0.025;
      rig.irisR.position.x = 0.012 + pointer.x * 0.025;
      rig.eyebrowLeft.position.y = rig.eyebrowLeft.userData.restY + pointer.y * 0.015;
      rig.eyebrowRight.position.y = rig.eyebrowRight.userData.restY + pointer.y * 0.015;
    }

    if (pointerDown && !dragged) {
      model.rotation.z = Math.sin(idleTime * 30) * 0.035;
      armWave.rotation.z = Math.sin(idleTime * 22) * 0.2 - 0.4;
      rig.eyebrowLeft.position.y = rig.eyebrowLeft.userData.restY + 0.08;
      rig.eyebrowRight.position.y = rig.eyebrowRight.userData.restY + 0.08;
    }

    if (dropStart) {
      const elapsed = (time - dropStart) / 1000;
      dropVelocity -= 5.6 * dt;
      model.position.y += dropVelocity * dt;
      model.position.x += Math.sin(elapsed * 16) * dt * 0.5;
      model.rotation.z += (Math.sin(elapsed * 19) * 0.7 - model.rotation.z) * 0.16;
      model.rotation.x += (Math.cos(elapsed * 14) * 0.3 - model.rotation.x) * 0.12;
      armWave.rotation.z = -0.8 + Math.sin(elapsed * 22) * 0.7;
      armRest.rotation.z = 0.8 + Math.cos(elapsed * 19) * 0.6;
      rig.eyebrowLeft.position.y = rig.eyebrowLeft.userData.restY + 0.08;
      rig.eyebrowRight.position.y = rig.eyebrowRight.userData.restY + 0.08;
      const viewHeight = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
      const floor = -viewHeight * 0.5 + 0.53;
      if (model.position.y < floor && dropVelocity < 0) {
        model.position.y = floor;
        dropVelocity = Math.abs(dropVelocity) * 0.28;
      }
      if (elapsed > 1.25) model.visible = false;
      if (elapsed > 1.75) dropStart = 0;
    }

    if (returnStart) {
      const progress = Math.min((time - returnStart) / 900, 1);
      const ease = 1 + 2.2 * Math.pow(progress - 1, 3) + 1.2 * Math.pow(progress - 1, 2);
      model.position.lerpVectors(returnFrom, home, ease);
      model.scale.setScalar(rootScale * (0.72 + 0.28 * Math.min(progress * 1.2, 1)));
      model.rotation.z = -0.2 * (1 - progress) + Math.sin(progress * Math.PI * 3) * 0.09 * (1 - progress);
      armWave.rotation.z = -0.15 + Math.sin(idleTime * 2.8) * 0.3;
      if (progress >= 1) {
        model.position.copy(home);
        model.rotation.copy(homeRotation);
        model.scale.setScalar(rootScale);
        returnStart = 0;
      }
    }

    model.updateMatrixWorld(true);
    updateHitbox();
    outline.render(scene, camera);
  }

  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    outline = new OutlineEffect(renderer, { defaultThickness: 0.003, defaultColor: [0.13, 0.07, 0.09], defaultAlpha: 0.72 });

    scene.add(new THREE.HemisphereLight(0xd6e7ff, 0x362137, 2.0));
    const key = new THREE.DirectionalLight(0xffebd0, 3.1);
    key.position.set(-3.5, 5, 7);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x66d7ff, 2.3);
    rim.position.set(4, 2, -4);
    scene.add(rim);
    const warmFill = new THREE.PointLight(0xff684f, 12, 5);
    warmFill.position.set(-1.3, 0.1, 2.6);
    scene.add(warmFill);

    model.scale.setScalar(rootScale);
    model.rotation.copy(homeRotation);
    model.add(head);
    // The head is attached once to the root after its local features are created.
    resize();
    model.position.copy(home);

    hitbox.addEventListener("pointerdown", onPointerDown);
    hitbox.addEventListener("pointerup", onPointerUp);
    hitbox.addEventListener("pointercancel", onPointerCancel);
    hitbox.addEventListener("click", onClick);
    window.addEventListener("pointermove", onWindowPointerMove, { passive: false });
    window.addEventListener("pointerup", onWindowPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
    visual.addEventListener("pointerleave", () => { pointer.set(0, 0); }, { passive: true });
    document.addEventListener("pointerdown", onOutsidePointerDown);
    document.addEventListener("keydown", onKeyDown);

    if ("ResizeObserver" in window) {
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(visual);
      resizeObserver.observe(photo);
    } else {
      window.addEventListener("resize", resize, { passive: true });
    }
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) outline.render(scene, camera);
    }, { rootMargin: "100px" }).observe(visual);
    animationFrame = requestAnimationFrame(draw);

    window.addEventListener("pagehide", () => {
      cancelAnimationFrame(animationFrame);
      window.clearTimeout(returnTimer);
      resizeObserver?.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onWindowPointerMove);
      window.removeEventListener("pointerup", onWindowPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
      hitbox.removeEventListener("pointerdown", onPointerDown);
      hitbox.removeEventListener("pointerup", onPointerUp);
      hitbox.removeEventListener("pointercancel", onPointerCancel);
      hitbox.removeEventListener("click", onClick);
      document.removeEventListener("pointerdown", onOutsidePointerDown);
      document.removeEventListener("keydown", onKeyDown);
      toonRamp.dispose();
      renderer?.dispose();
      scene.traverse((object) => {
        object.geometry?.dispose();
        if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
        else object.material?.dispose();
      });
      Object.values(mat).forEach((material) => material.dispose());
    }, { once: true });
  } catch (error) {
    console.info("3D pirate companion unavailable on this device.", error);
    renderer?.dispose();
    canvas.remove();
    hitbox.remove();
  }
}
