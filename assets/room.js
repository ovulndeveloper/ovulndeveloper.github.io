/*
 * room.js — the OnionVuln 3D workstation.
 *
 * A small Three.js scene (vendored locally, MIT) with an orbit camera, a desk,
 * monitor, tower, keyboard, mouse and mug. Every texture is drawn in code on a
 * canvas; there are no image assets and no network requests.
 *
 * Motion is limited: only the fan and the dust drift, and both stop under
 * prefers-reduced-motion.
 */
import * as THREE from "./vendor/three/three.module.min.js";

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function createRoom({ canvas, labels, reducedMotion }) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance"
  });

  // Software renderers (CI, VMs, very old GPUs) get a cheaper frame.
  const gl = renderer.getContext();
  const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
  const rendererName = debugInfo ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)) : "";
  const softwareRenderer = /swiftshader|llvmpipe|software|basic render/i.test(rendererName);

  renderer.setPixelRatio(softwareRenderer ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.28;
  renderer.shadowMap.enabled = !softwareRenderer;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070404);
  scene.fog = new THREE.Fog(0x070404, 6.5, 15);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
  const target = new THREE.Vector3(0, 1.08, -0.05);
  const view = { radius: 4.15, theta: 0.3, phi: 1.3 };
  const home = { ...view };

  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

  function updateCamera() {
    camera.position.set(
      target.x + view.radius * Math.sin(view.phi) * Math.sin(view.theta),
      target.y + view.radius * Math.cos(view.phi),
      target.z + view.radius * Math.sin(view.phi) * Math.cos(view.theta)
    );
    camera.lookAt(target);
  }

  // ------------------------------------------------------------- textures
  function texture(width, height, draw) {
    const element = document.createElement("canvas");
    element.width = width;
    element.height = height;
    const context = element.getContext("2d");
    draw(context, width, height);
    const map = new THREE.CanvasTexture(element);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = maxAnisotropy;
    return map;
  }

  const screenMap = texture(1024, 592, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "#1f0c0c");
    grad.addColorStop(0.6, "#0c0404");
    grad.addColorStop(1, "#230808");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);

    g.fillStyle = "rgba(255,255,255,.035)";
    g.fillRect(0, 0, w, 52);
    g.fillStyle = "#c8433a";
    g.fillRect(34, 20, 13, 13);
    g.fillStyle = "#4a3636";
    g.fillRect(56, 20, 13, 13);
    g.fillRect(78, 20, 13, 13);
    g.font = "19px ui-monospace, monospace";
    g.fillStyle = "#8a7a73";
    g.fillText("ONIONVULN DISPLAY :: 1", 116, 33);

    g.font = "bold 150px Georgia, serif";
    g.fillStyle = "#efe9e1";
    g.fillText("OV", 40, 235);
    g.fillStyle = "#c8433a";
    g.fillText(".", 40 + g.measureText("OV").width, 235);

    g.font = "25px ui-monospace, monospace";
    g.fillStyle = "#9c8b84";
    [
      "> mount /dev/onion ......... OK",
      "> trackers ................. 0",
      "> mode ..................... defensive"
    ].forEach((line, index) => g.fillText(line, 44, 320 + index * 40));

    g.fillStyle = "#2a1717";
    g.fillRect(44, 470, 300, 10);
    g.fillStyle = "#c8433a";
    g.fillRect(44, 470, 210, 10);
    g.font = "16px ui-monospace, monospace";
    g.fillStyle = "#6f5f59";
    g.fillText("MEM 640K / NO TELEMETRY / ALL LOCAL", 44, 520);
  });

  const towerMap = texture(256, 512, (g, w, h) => {
    g.fillStyle = "#0d0808";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#2a1a1a";
    g.strokeRect(6, 6, w - 12, h - 12);

    g.font = "bold 42px Georgia, serif";
    g.fillStyle = "#efe9e1";
    g.fillText("OV", 24, 62);
    const ovWidth = g.measureText("OV").width;
    g.fillStyle = "#c8433a";
    g.fillText(".", 24 + ovWidth, 62);

    g.beginPath();
    g.arc(w - 32, 46, 5, 0, Math.PI * 2);
    g.fillStyle = "#c8433a";
    g.fill();

    [170, 330].forEach((cy) => {
      const glow = g.createRadialGradient(w / 2, cy, 4, w / 2, cy, 72);
      glow.addColorStop(0, "rgba(200,67,58,.5)");
      glow.addColorStop(1, "rgba(200,67,58,0)");
      g.fillStyle = glow;
      g.beginPath();
      g.arc(w / 2, cy, 72, 0, Math.PI * 2);
      g.fill();

      g.beginPath();
      g.arc(w / 2, cy, 58, 0, Math.PI * 2);
      g.strokeStyle = "#3a2828";
      g.stroke();

      for (let blade = 0; blade < 5; blade += 1) {
        g.save();
        g.translate(w / 2, cy);
        g.rotate((blade * Math.PI * 2) / 5);
        g.beginPath();
        g.moveTo(0, -10);
        g.quadraticCurveTo(26, -30, 52, -6);
        g.quadraticCurveTo(24, 8, 0, 10);
        g.closePath();
        g.fillStyle = "#1d1414";
        g.fill();
        g.restore();
      }

      g.beginPath();
      g.arc(w / 2, cy, 12, 0, Math.PI * 2);
      g.fillStyle = "#241818";
      g.fill();
    });

    for (let y = 410; y < 480; y += 12) {
      g.fillStyle = "#1e1212";
      g.fillRect(40, y, w - 80, 4);
    }
  });

  const keyMap = texture(512, 160, (g, w, h) => {
    g.fillStyle = "#140d0d";
    g.fillRect(0, 0, w, h);
    const rows = 5;
    const cols = 15;
    const keyW = 27;
    const keyH = 20;
    const gap = 4;
    const offsetX = (w - cols * (keyW + gap)) / 2;
    const offsetY = 12;
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const x = offsetX + col * (keyW + gap);
        const y = offsetY + row * (keyH + 6);
        g.beginPath();
        g.roundRect(x, y, keyW, keyH, 3);
        g.fillStyle = row === 4 && col > 2 && col < 12 ? "#241212" : "#1d1414";
        g.fill();
        g.strokeStyle = "#3a2a2a";
        g.stroke();
        if (col === 0 && (row === 0 || row === 4)) {
          g.fillStyle = "#c8433a";
          g.fillRect(x + 4, y + 4, 4, 4);
        }
      }
    }
  });

  const noteMap = texture(256, 192, (g, w, h) => {
    g.fillStyle = "#e9dfd2";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#c8433a";
    g.fillRect(0, 0, w, 7);
    g.font = "italic 38px Georgia, serif";
    g.fillStyle = "#1a1111";
    g.fillText("no", 22, 76);
    g.fillText("telemetry.", 22, 120);
    g.font = "18px ui-monospace, monospace";
    g.fillStyle = "#6b5b52";
    g.fillText("ever.", 22, 158);
  });

  const wallMap = texture(1024, 512, (g) => {
    g.font = "bold 430px Georgia, serif";
    g.lineWidth = 4;
    g.strokeStyle = "rgba(200,67,58,.22)";
    g.strokeText("OV.", 120, 380);
  });

  const rugMap = texture(512, 320, (g, w, h) => {
    g.fillStyle = "#1a0e0e";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#2e1a1a";
    g.lineWidth = 3;
    g.strokeRect(12, 12, w - 24, h - 24);
    g.strokeStyle = "#241414";
    g.strokeRect(26, 26, w - 52, h - 52);
  });

  // ------------------------------------------------------------ materials
  const matDesk = new THREE.MeshStandardMaterial({ color: 0x2a1a1a, roughness: 0.65, metalness: 0.1 });
  const matMetal = new THREE.MeshStandardMaterial({ color: 0x332828, roughness: 0.35, metalness: 0.8 });
  const matPlastic = new THREE.MeshStandardMaterial({ color: 0x160f0f, roughness: 0.55, metalness: 0.25 });
  const matDark = new THREE.MeshStandardMaterial({ color: 0x0e0909, roughness: 0.85, metalness: 0.2 });
  const matGlow = new THREE.MeshBasicMaterial({ color: 0xc8433a });

  function box(width, height, depth, material, x, y, z) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }

  // ---------------------------------------------------------------- room
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.MeshStandardMaterial({ color: 0x0d0808, roughness: 0.95 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const grid = new THREE.GridHelper(20, 40, 0x3a2424, 0x1a1111);
  grid.position.y = 0.002;
  scene.add(grid);

  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 6),
    new THREE.MeshStandardMaterial({ color: 0x0b0707, roughness: 1 })
  );
  wall.position.set(0, 2.6, -3);
  wall.receiveShadow = true;
  scene.add(wall);

  const decal = new THREE.Mesh(
    new THREE.PlaneGeometry(7, 3.5),
    new THREE.MeshBasicMaterial({ map: wallMap, transparent: true, depthWrite: false })
  );
  decal.position.set(0, 2.35, -2.98);
  scene.add(decal);

  const rug = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 2.9),
    new THREE.MeshStandardMaterial({ map: rugMap, roughness: 1 })
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.004, 0.3);
  rug.receiveShadow = true;
  scene.add(rug);

  // ---------------------------------------------------------------- desk
  box(3.5, 0.07, 1.45, matDesk, 0, 0.78, 0);
  box(0.06, 0.78, 1.25, matDesk, -1.6, 0.39, 0);
  box(0.06, 0.78, 1.25, matDesk, 1.6, 0.39, 0);
  box(3.3, 0.05, 0.05, matDark, 0, 0.4, -0.55);

  // ------------------------------------------------------------- monitor
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.025, 32), matMetal);
  base.position.set(0, 0.83, -0.36);
  base.castShadow = true;
  scene.add(base);

  box(0.06, 0.36, 0.06, matMetal, 0, 1.0, -0.4);
  box(1.5, 0.9, 0.05, matPlastic, 0, 1.42, -0.42);

  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(1.42, 0.82),
    new THREE.MeshBasicMaterial({ map: screenMap, toneMapped: false })
  );
  screen.position.set(0, 1.42, -0.394);
  scene.add(screen);

  const led = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), matGlow);
  led.position.set(0.68, 1.0, -0.39);
  scene.add(led);

  const note = new THREE.Mesh(
    new THREE.PlaneGeometry(0.2, 0.15),
    new THREE.MeshStandardMaterial({ map: noteMap, roughness: 0.9 })
  );
  note.position.set(-0.53, 1.65, -0.39);
  note.rotation.z = 0.04;
  scene.add(note);

  // --------------------------------------------------------------- tower
  box(0.34, 0.62, 0.5, matPlastic, 1.22, 1.125, -0.18);

  const towerFront = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 0.6),
    new THREE.MeshBasicMaterial({ map: towerMap, toneMapped: false })
  );
  towerFront.position.set(1.22, 1.125, 0.071);
  scene.add(towerFront);

  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.56),
    new THREE.MeshPhysicalMaterial({
      color: 0x5a1c18, transparent: true, opacity: 0.22,
      roughness: 0.15, metalness: 0.2, side: THREE.DoubleSide
    })
  );
  glass.position.set(1.049, 1.125, -0.18);
  glass.rotation.y = -Math.PI / 2;
  scene.add(glass);

  const innerGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.5), new THREE.MeshBasicMaterial({
    color: 0xc8433a, transparent: true, opacity: 0.28, side: THREE.DoubleSide
  }));
  innerGlow.position.set(1.06, 1.1, -0.18);
  innerGlow.rotation.y = -Math.PI / 2;
  scene.add(innerGlow);

  const fan = new THREE.Group();
  for (let blade = 0; blade < 5; blade += 1) {
    const pivot = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.012, 0.016), matMetal);
    mesh.position.x = 0.05;
    pivot.rotation.z = (blade * Math.PI * 2) / 5;
    pivot.add(mesh);
    fan.add(pivot);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 16), matMetal);
  hub.rotation.x = Math.PI / 2;
  fan.add(hub);
  fan.position.set(1.22, 1.2, 0.09);
  scene.add(fan);

  const fanRing = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.004, 8, 32), matMetal);
  fanRing.position.copy(fan.position);
  scene.add(fanRing);

  // ------------------------------------------------------------ keyboard
  box(0.82, 0.028, 0.26, matPlastic, 0, 0.835, 0.38);
  const keys = new THREE.Mesh(
    new THREE.PlaneGeometry(0.8, 0.24),
    new THREE.MeshBasicMaterial({ map: keyMap, toneMapped: false })
  );
  keys.rotation.x = -Math.PI / 2;
  keys.position.set(0, 0.851, 0.38);
  scene.add(keys);

  // --------------------------------------------------------------- mouse
  const mouse = new THREE.Mesh(new THREE.SphereGeometry(0.055, 24, 16), matMetal);
  mouse.scale.set(1, 0.55, 1.5);
  mouse.position.set(0.63, 0.87, 0.36);
  mouse.castShadow = true;
  scene.add(mouse);

  const wheel = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.008, 0.02), matGlow);
  wheel.position.set(0.63, 0.9, 0.32);
  scene.add(wheel);

  // ---------------------------------------------------------------- mug
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.1, 24), matDesk);
  mug.position.set(-0.72, 0.865, 0.34);
  mug.castShadow = true;
  scene.add(mug);

  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 8, 20, Math.PI), matDesk);
  handle.position.set(-0.667, 0.865, 0.34);
  handle.rotation.z = -Math.PI / 2;
  scene.add(handle);

  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.045, 24), new THREE.MeshBasicMaterial({ color: 0x1a0d0a }));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.set(-0.72, 0.916, 0.34);
  scene.add(coffee);

  // --------------------------------------------------------------- cables
  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.3, 0.85, 0.44),
    new THREE.Vector3(0.6, 0.83, 0.24),
    new THREE.Vector3(0.95, 0.84, 0.0),
    new THREE.Vector3(1.08, 0.9, -0.1)
  ]);
  scene.add(new THREE.Mesh(
    new THREE.TubeGeometry(cableCurve, 32, 0.007, 6, false),
    matDark
  ));

  const monitorCable = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.1, 0.82, -0.36),
    new THREE.Vector3(0.5, 0.8, -0.3),
    new THREE.Vector3(0.9, 0.82, -0.24),
    new THREE.Vector3(1.06, 0.86, -0.2)
  ]);
  scene.add(new THREE.Mesh(
    new THREE.TubeGeometry(monitorCable, 32, 0.007, 6, false),
    matDark
  ));

  // ---------------------------------------------------------------- dust
  const dustCount = 160;
  const dustGeometry = new THREE.BufferGeometry();
  const dustPositions = new Float32Array(dustCount * 3);
  for (let index = 0; index < dustCount; index += 1) {
    dustPositions[index * 3] = (Math.random() - 0.5) * 5;
    dustPositions[index * 3 + 1] = 0.3 + Math.random() * 2.4;
    dustPositions[index * 3 + 2] = -1.6 + Math.random() * 3.2;
  }
  dustGeometry.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
  const dust = new THREE.Points(
    dustGeometry,
    new THREE.PointsMaterial({
      color: 0xd9a441, size: 0.014, transparent: true, opacity: 0.32, depthWrite: false
    })
  );
  scene.add(dust);

  // --------------------------------------------------------------- lights
  scene.add(new THREE.HemisphereLight(0x7a4a44, 0x0a0505, 1.05));

  const key = new THREE.DirectionalLight(0xffd9c8, 2.9);
  key.position.set(2.6, 4.6, 3.4);
  key.castShadow = !softwareRenderer;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -4;
  key.shadow.camera.right = 4;
  key.shadow.camera.top = 4;
  key.shadow.camera.bottom = -4;
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 14;
  key.shadow.bias = -0.0005;
  scene.add(key);

  const towerLight = new THREE.PointLight(0xc8433a, 9, 3.2, 2);
  towerLight.position.set(1.22, 1.12, -0.1);
  scene.add(towerLight);

  const screenLight = new THREE.PointLight(0xee9a90, 4, 2.6, 2);
  screenLight.position.set(0, 1.4, -0.1);
  scene.add(screenLight);

  const rim = new THREE.PointLight(0x6b211d, 8, 5, 2);
  rim.position.set(-2.2, 2.2, -1.6);
  scene.add(rim);

  // -------------------------------------------------------------- anchors
  const anchors = {
    about: new THREE.Vector3(-0.53, 1.73, -0.37),
    projects: new THREE.Vector3(0, 1.42, -0.34),
    research: new THREE.Vector3(-0.72, 0.99, 0.34),
    terminal: new THREE.Vector3(1.22, 1.58, -0.18),
    links: new THREE.Vector3(0, 0.94, 0.38)
  };
  const labelElements = Array.from(labels).map((element) => ({
    element,
    id: element.getAttribute("data-anchor"),
    anchor: anchors[element.getAttribute("data-anchor")]
  })).filter((item) => item.anchor);

  const projected = new THREE.Vector3();
  function updateLabels() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    labelElements.forEach((item) => {
      projected.copy(item.anchor).project(camera);
      const visible = projected.z < 1;
      item.element.hidden = !visible;
      if (!visible) return;
      const x = (projected.x * 0.5 + 0.5) * width;
      const y = (-projected.y * 0.5 + 0.5) * height;
      item.element.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    });
  }

  // ---------------------------------------------------------- interaction
  const pointers = new Map();
  let lastX = 0;
  let lastY = 0;
  let pinch = 0;

  function pinchDistance() {
    const points = Array.from(pointers.values());
    return Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
  }

  canvas.addEventListener("pointerdown", (event) => {
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 1) {
      lastX = event.clientX;
      lastY = event.clientY;
    } else if (pointers.size === 2) {
      pinch = pinchDistance();
    }
  });

  canvas.addEventListener("pointermove", (event) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointers.size === 2) {
      const distance = pinchDistance();
      if (pinch) view.radius = clamp(view.radius * (pinch / distance), 2.5, 6.5);
      pinch = distance;
      return;
    }

    if (pointers.size !== 1) return;
    const dx = event.clientX - lastX;
    const dy = event.clientY - lastY;
    lastX = event.clientX;
    lastY = event.clientY;
    view.theta = clamp(view.theta - dx * 0.005, -0.9, 0.9);
    view.phi = clamp(view.phi - dy * 0.004, 1.02, 1.52);
    needsRender = true;
  });

  function release(event) {
    pointers.delete(event.pointerId);
    pinch = 0;
  }
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("lostpointercapture", release);

  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    view.radius = clamp(view.radius + event.deltaY * 0.0022, 2.5, 6.5);
    needsRender = true;
  }, { passive: false });

  function isTyping(element) {
    if (!element) return false;
    const tag = element.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || element.isContentEditable;
  }

  document.addEventListener("keydown", (event) => {
    if (isTyping(event.target)) return;
    const step = 0.12;
    if (event.key === "ArrowLeft") view.theta = clamp(view.theta + step, -0.9, 0.9);
    else if (event.key === "ArrowRight") view.theta = clamp(view.theta - step, -0.9, 0.9);
    else if (event.key === "ArrowUp") view.phi = clamp(view.phi - step * 0.6, 1.02, 1.52);
    else if (event.key === "ArrowDown") view.phi = clamp(view.phi + step * 0.6, 1.02, 1.52);
    else if (event.key === "+" || event.key === "=") view.radius = clamp(view.radius - 0.25, 2.5, 6.5);
    else if (event.key === "-") view.radius = clamp(view.radius + 0.25, 2.5, 6.5);
    else return;
    needsRender = true;
    event.preventDefault();
  });

  function resetView() {
    view.radius = home.radius;
    view.theta = home.theta;
    view.phi = home.phi;
    needsRender = true;
  }

  // ---------------------------------------------------------------- resize
  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Portrait screens need a wider field of view to keep the desk in frame.
    camera.fov = width < height ? 56 : 42;
    camera.updateProjectionMatrix();
    needsRender = true;
  }
  window.addEventListener("resize", resize);

  // ---------------------------------------------------------------- render
  const clock = new THREE.Clock();
  const animateScene = !reducedMotion && !softwareRenderer;
  let needsRender = true;
  let frameId = null;

  function frame() {
    frameId = requestAnimationFrame(frame);
    if (canvas.hidden) return;

    const delta = Math.min(clock.getDelta(), 0.05);
    if (animateScene) {
      fan.rotation.z -= delta * 2.4;
      const positions = dustGeometry.getAttribute("position");
      for (let index = 0; index < dustCount; index += 1) {
        let y = positions.getY(index) + delta * 0.03;
        if (y > 2.8) y = 0.3;
        positions.setY(index, y);
      }
      positions.needsUpdate = true;
      needsRender = true;
    }

    // On software renderers (and with reduced motion) the scene only redraws
    // when the camera moves, which keeps the page responsive.
    if (!needsRender) return;
    needsRender = false;

    updateCamera();
    updateLabels();
    renderer.render(scene, camera);
  }

  resize();
  updateCamera();
  frame();

  return {
    resetView,
    resize,
    dispose() {
      if (frameId) cancelAnimationFrame(frameId);
      window.removeEventListener("resize", resize);
      renderer.dispose();
    }
  };
}
