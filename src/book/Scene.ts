import * as THREE from 'three';
import type { PortfolioProject } from '../sections/ServicesStack';
import { COVER_HEIGHT, COVER_WIDTH, HardcoverBook } from './Book';
import { createBookTextureSet } from './spreadRenderers';
import {
  createBookScrollController,
  type BookTimelineState,
} from './useBookScroll';

export interface BookDeskSceneController {
  setProject: (project: PortfolioProject, stage: number) => number;
  goToStage: (stage: number) => void;
  setBriefMode: (open: boolean) => void;
  getStage: () => number;
  step: (direction: 1 | -1) => void;
  pause: () => void;
  resume: () => void;
}

function createDeskGrainTextures(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cctx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;

  const cImg = cctx.createImageData(size, size);
  const rImg = rctx.createImageData(size, size);

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < size * size; i++) {
    const n = (rand() - 0.5) * 10;
    const baseR = Math.max(12, Math.min(34, Math.round(20 + n)));
    const baseG = Math.max(12, Math.min(34, Math.round(20 + n)));
    const baseB = Math.max(14, Math.min(38, Math.round(22 + n)));

    const idx = i * 4;
    cImg.data[idx] = baseR;
    cImg.data[idx + 1] = baseG;
    cImg.data[idx + 2] = baseB;
    cImg.data[idx + 3] = 255;

    const roughVal = Math.round(215 + (rand() - 0.5) * 28);
    rImg.data[idx] = roughVal;
    rImg.data[idx + 1] = roughVal;
    rImg.data[idx + 2] = roughVal;
    rImg.data[idx + 3] = 255;
  }

  cctx.putImageData(cImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(14, 10);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(14, 10);

  return { map, roughnessMap };
}

function createSoftShadowBlobTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.58)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}

function createKnurledBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);

  ctx.strokeStyle = '#E5E5E5';
  ctx.lineWidth = 2;
  for (let i = -128; i < 256; i += 8) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 128, 128);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i + 128, 0);
    ctx.lineTo(i, 128);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  return tex;
}

function buildDeskProps(shadowBlobTex: THREE.Texture): {
  group: THREE.Group;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // ── 1. Minimalist Circular Wireless Charging Puck / Coaster (`x: -3.3, z: -0.95`) ──
  const puckGroup = new THREE.Group();
  puckGroup.position.set(-3.3, 0, -0.95);

  const puckShadowGeo = new THREE.PlaneGeometry(1.18, 1.18);
  puckShadowGeo.rotateX(-Math.PI * 0.5);
  const puckShadowMat = new THREE.MeshBasicMaterial({
    map: shadowBlobTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const puckShadow = new THREE.Mesh(puckShadowGeo, puckShadowMat);
  puckShadow.position.set(0.03, 0.002, 0.03);
  puckGroup.add(puckShadow);

  // Matte anodized dark-gray circular body
  const puckBodyGeo = new THREE.CylinderGeometry(0.45, 0.465, 0.052, 64);
  const puckBodyMat = new THREE.MeshStandardMaterial({
    color: 0x1e2026,
    roughness: 0.68,
    metalness: 0.32,
  });
  const puckBody = new THREE.Mesh(puckBodyGeo, puckBodyMat);
  puckBody.position.y = 0.026;
  puckBody.castShadow = true;
  puckBody.receiveShadow = true;
  puckGroup.add(puckBody);

  // Machined silver chamfered outer ring
  const ringGeo = new THREE.TorusGeometry(0.446, 0.011, 20, 72);
  ringGeo.rotateX(Math.PI * 0.5);
  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xd8dce3,
    roughness: 0.22,
    metalness: 0.92,
  });
  const chamferRing = new THREE.Mesh(ringGeo, silverMat);
  chamferRing.position.y = 0.052;
  puckGroup.add(chamferRing);

  // Subtle center alignment cross / micro-ring
  const innerPadGeo = new THREE.CylinderGeometry(0.39, 0.39, 0.004, 56);
  const innerPadMat = new THREE.MeshStandardMaterial({
    color: 0x17181d,
    roughness: 0.84,
    metalness: 0.08,
  });
  const innerPad = new THREE.Mesh(innerPadGeo, innerPadMat);
  innerPad.position.y = 0.053;
  puckGroup.add(innerPad);

  const centerPipGeo = new THREE.RingGeometry(0.038, 0.048, 32);
  centerPipGeo.rotateX(-Math.PI * 0.5);
  const centerPipMat = new THREE.MeshBasicMaterial({
    color: 0x525663,
    transparent: true,
    opacity: 0.65,
  });
  const centerPip = new THREE.Mesh(centerPipGeo, centerPipMat);
  centerPip.position.y = 0.056;
  puckGroup.add(centerPip);

  group.add(puckGroup);
  disposables.push(
    puckShadowGeo,
    puckShadowMat,
    puckBodyGeo,
    puckBodyMat,
    ringGeo,
    silverMat,
    innerPadGeo,
    innerPadMat,
    centerPipGeo,
    centerPipMat
  );

  // ── 2. Brushed Aluminum Mechanical Pencil (`x: -3.2, z: 0.4`, diagonal `-32°`) ──
  const pencilGroup = new THREE.Group();
  pencilGroup.position.set(-3.2, 0.038, 0.4);
  pencilGroup.rotation.y = THREE.MathUtils.degToRad(-32);

  // Soft elongated contact shadow under pencil
  const penShadowGeo = new THREE.PlaneGeometry(0.24, 2.05);
  penShadowGeo.rotateX(-Math.PI * 0.5);
  const penShadowMat = new THREE.MeshBasicMaterial({
    map: shadowBlobTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.68,
  });
  const penShadow = new THREE.Mesh(penShadowGeo, penShadowMat);
  penShadow.position.set(0.025, -0.035, 0.02);
  pencilGroup.add(penShadow);

  const brushedAlumMat = new THREE.MeshStandardMaterial({
    color: 0xcfd4dc,
    roughness: 0.27,
    metalness: 0.89,
  });

  // Hexagonal architectural barrel along local Z axis
  const barrelGeo = new THREE.CylinderGeometry(0.034, 0.034, 1.12, 6);
  barrelGeo.rotateX(Math.PI * 0.5);
  const barrel = new THREE.Mesh(barrelGeo, brushedAlumMat);
  barrel.position.z = -0.1;
  barrel.castShadow = true;
  barrel.receiveShadow = true;
  pencilGroup.add(barrel);

  // Knurled cylindrical metallic grip section
  const knurlTex = createKnurledBumpTexture();
  const knurlMat = new THREE.MeshStandardMaterial({
    color: 0xb8bec8,
    roughness: 0.42,
    metalness: 0.85,
    bumpMap: knurlTex,
    bumpScale: 0.008,
  });
  const gripGeo = new THREE.CylinderGeometry(0.0355, 0.0355, 0.42, 32);
  gripGeo.rotateX(Math.PI * 0.5);
  const grip = new THREE.Mesh(gripGeo, knurlMat);
  grip.position.z = 0.67;
  grip.castShadow = true;
  pencilGroup.add(grip);

  // Tapered nose cone + fine drafting sleeve + graphite point
  const coneGeo = new THREE.CylinderGeometry(0.009, 0.035, 0.19, 28);
  coneGeo.rotateX(-Math.PI * 0.5);
  const cone = new THREE.Mesh(coneGeo, silverMat);
  cone.position.z = 0.975;
  cone.castShadow = true;
  pencilGroup.add(cone);

  const sleeveGeo = new THREE.CylinderGeometry(0.0045, 0.006, 0.075, 16);
  sleeveGeo.rotateX(Math.PI * 0.5);
  const sleeve = new THREE.Mesh(sleeveGeo, silverMat);
  sleeve.position.z = 1.105;
  pencilGroup.add(sleeve);

  const graphiteMat = new THREE.MeshStandardMaterial({
    color: 0x22242a,
    roughness: 0.5,
    metalness: 0.35,
  });
  const leadGeo = new THREE.ConeGeometry(0.0042, 0.03, 12);
  leadGeo.rotateX(Math.PI * 0.5);
  const lead = new THREE.Mesh(leadGeo, graphiteMat);
  lead.position.z = 1.155;
  pencilGroup.add(lead);

  // Rear plunger cap + dark hardness indicator ring
  const indicatorGeo = new THREE.CylinderGeometry(0.033, 0.033, 0.05, 24);
  indicatorGeo.rotateX(Math.PI * 0.5);
  const indicator = new THREE.Mesh(indicatorGeo, graphiteMat);
  indicator.position.z = -0.685;
  pencilGroup.add(indicator);

  const capGeo = new THREE.CylinderGeometry(0.029, 0.031, 0.14, 24);
  capGeo.rotateX(Math.PI * 0.5);
  const cap = new THREE.Mesh(capGeo, silverMat);
  cap.position.z = -0.78;
  cap.castShadow = true;
  pencilGroup.add(cap);

  // Precision pocket clip on top (+Y)
  const clipBandGeo = new THREE.CylinderGeometry(0.037, 0.037, 0.06, 24);
  clipBandGeo.rotateX(Math.PI * 0.5);
  const clipBand = new THREE.Mesh(clipBandGeo, silverMat);
  clipBand.position.z = -0.52;
  pencilGroup.add(clipBand);

  const clipArmGeo = new THREE.BoxGeometry(0.018, 0.008, 0.38);
  const clipArm = new THREE.Mesh(clipArmGeo, silverMat);
  clipArm.position.set(0, 0.044, -0.35);
  clipArm.castShadow = true;
  pencilGroup.add(clipArm);

  group.add(pencilGroup);
  disposables.push(
    penShadowGeo,
    penShadowMat,
    brushedAlumMat,
    barrelGeo,
    knurlTex,
    knurlMat,
    gripGeo,
    coneGeo,
    sleeveGeo,
    graphiteMat,
    leadGeo,
    indicatorGeo,
    capGeo,
    clipBandGeo,
    clipArmGeo
  );

  return {
    group,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

export function createBookDeskScene(
  hostEl: HTMLElement,
  initialProject: PortfolioProject,
  initialStage: number,
  onStageChange: (stage: number) => void,
  onFilmFrame: (frame: DOMRectReadOnly | null) => void,
  onBriefFrame: (frame: DOMRectReadOnly | null) => void,
  onFirstFrame: () => void
): BookDeskSceneController {
  const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
  const maxDpr = coarsePointer ? 1.5 : 2;

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'book3d-webgl-canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  hostEl.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x141416);

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 40);
  camera.up.set(0, 0, -1);

  // ── Studio Lighting Rig ──
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x64606a, 1.42);
  scene.add(hemiLight);

  // Soft studio key light from above and to the left
  const keyLight = new THREE.DirectionalLight(0xfff8eb, 1.23);
  keyLight.position.set(-3.2, 10.5, -1.8);
  keyLight.castShadow = true;
  const shadowRes = coarsePointer ? 1024 : 2048;
  keyLight.shadow.mapSize.set(shadowRes, shadowRes);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 18;
  keyLight.shadow.camera.left = -4.8;
  keyLight.shadow.camera.right = 4.5;
  keyLight.shadow.camera.top = 3.2;
  keyLight.shadow.camera.bottom = -3.2;
  keyLight.shadow.bias = -0.00025;
  keyLight.shadow.normalBias = 0.012;
  keyLight.shadow.radius = 3.5;
  scene.add(keyLight);

  // Subtle rim fill from top-right (`[5, 7, 4]`)
  const rimLight = new THREE.DirectionalLight(0xe4edff, 0.52);
  rimLight.position.set(5, 7, 4);
  scene.add(rimLight);

  // ── Architectural Matte Desk (`#141416` with micro-noise grain) ──
  const deskTextures = createDeskGrainTextures();
  const deskGeo = new THREE.PlaneGeometry(24, 18);
  deskGeo.rotateX(-Math.PI * 0.5);
  const deskMat = new THREE.MeshStandardMaterial({
    map: deskTextures.map,
    roughnessMap: deskTextures.roughnessMap,
    roughness: 0.88,
    metalness: 0.05,
  });
  const deskMesh = new THREE.Mesh(deskGeo, deskMat);
  deskMesh.receiveShadow = true;
  scene.add(deskMesh);

  // Soft contact shadow cushion directly beneath the hardcover book
  const shadowBlobTex = createSoftShadowBlobTexture();
  const bookShadowGeo = new THREE.PlaneGeometry(3.2, 2.25);
  bookShadowGeo.rotateX(-Math.PI * 0.5);
  const bookShadowMat = new THREE.MeshBasicMaterial({
    map: shadowBlobTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.75,
  });
  const bookContactShadow = new THREE.Mesh(bookShadowGeo, bookShadowMat);
  bookContactShadow.position.set(0, 0.003, 0.16);
  scene.add(bookContactShadow);

  // ── Minimalist Left Desk Props ──
  const deskProps = buildDeskProps(shadowBlobTex);
  deskProps.group.position.x = -0.08;
  scene.add(deskProps.group);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  let needsRender = true;
  const makeTextures = (project: PortfolioProject) => createBookTextureSet(project, maxAniso, () => {
    needsRender = true;
  });
  let currentProject = initialProject;
  let textures = makeTextures(currentProject);
  let book = new HardcoverBook(textures);
  scene.add(book.root);

  const scroll = createBookScrollController(renderer.domElement, textures.sheets.length);
  book.bindPointerInteractions(renderer.domElement, camera, scroll);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const descentDuration = 0.55;
  const coverDelay = 0.4;
  let descentTime = descentDuration;
  let autoOpen = false;
  let briefAmount = 0;
  let briefRequested = false;
  let frameWidth = 1;
  let frameHeight = 1;

  const startEdition = (stage: number) => {
    autoOpen = stage === 1 && !reducedMotion.matches;
    descentTime = autoOpen ? 0 : descentDuration;
    briefAmount = 0;
    briefRequested = false;
    scroll.reset(textures.sheets.length, autoOpen ? 0 : stage);
    return scroll.getState().activeStage;
  };

  const updateCamera = (state: BookTimelineState, descent: number, brief: number) => {
    const open = state.frontCoverTurn;
    const filmStage = textures.sheets.length + 1;
    const filmFocus = THREE.MathUtils.smoothstep(state.progress, filmStage - 0.85, filmStage - 0.07);
    const singlePage = frameWidth < 760 && frameWidth / frameHeight < 1.5;
    const normalFocus = singlePage ? 1 : filmFocus;
    const focus = THREE.MathUtils.lerp(normalFocus, 1, brief);
    const openWidth = THREE.MathUtils.lerp(COVER_WIDTH * 2, COVER_WIDTH + 0.12, focus);
    const bookWidth = THREE.MathUtils.lerp(COVER_WIDTH, openWidth, open);
    const margin = THREE.MathUtils.lerp(0.72, 0.15, focus);
    const movingLeaf = state.sheetTurns.find((turn) => turn > 0 && turn < 1) ?? 0;
    const coverLift = Math.sin(Math.PI * open) ** 2 * 0.78;
    const lift = Math.max(coverLift, Math.sin(Math.PI * movingLeaf) ** 2) * (1 - filmFocus);
    const minimumHeight = THREE.MathUtils.lerp(COVER_HEIGHT + 0.64, COVER_HEIGHT + 0.28, brief);
    const worldHeight = Math.max((bookWidth + margin) / camera.aspect, minimumHeight) + 0.56 * lift + descent * 0.54;
    const distance = worldHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    const centerX = COVER_WIDTH * 0.5 * open * THREE.MathUtils.lerp(normalFocus, -1, brief);
    const centerZ = -0.24 * descent + 0.07 * brief;
    const pitch = (0.194 - 0.084 * lift) * (1 - Math.max(filmFocus, brief));
    camera.position.set(centerX, distance * Math.cos(pitch), centerZ + distance * Math.sin(pitch));
    camera.lookAt(centerX, 0, centerZ);
    deskProps.group.visible = !singlePage && (COVER_HEIGHT + 0.64) * camera.aspect > 6.15;
  };

  const resize = () => {
    frameWidth = Math.max(1, hostEl.clientWidth);
    frameHeight = Math.max(1, hostEl.clientHeight);
    renderer.setSize(frameWidth, frameHeight, false);
    camera.aspect = frameWidth / frameHeight;
    camera.updateProjectionMatrix();
    needsRender = true;
  };
  const observer = new ResizeObserver(resize);
  observer.observe(hostEl);
  resize();

  let rafId = 0;
  let paused = false;
  let lastTime = performance.now();
  let lastProgress = -1;
  let lastStage = startEdition(initialStage);
  let briefFrameVisible = false;
  let firstFrame = true;

  const animate = (now: number) => {
    rafId = window.requestAnimationFrame(animate);
    const dt = THREE.MathUtils.clamp((now - lastTime) / 1000, 0, 0.05);
    lastTime = now;

    const previousDescent = descentTime;
    const previousBrief = briefAmount;
    descentTime = reducedMotion.matches ? descentDuration : Math.min(descentDuration, descentTime + dt);
    if (autoOpen && (descentTime >= coverDelay || scroll.getTarget() !== 0)) {
      if (scroll.getTarget() === 0) scroll.setTarget(1);
      autoOpen = false;
    }

    const state = scroll.tick(dt, reducedMotion.matches);
    const briefTarget = briefRequested && scroll.getTarget() === 1 && state.progress === 1 ? 1 : 0;
    briefAmount = reducedMotion.matches
      ? briefTarget
      : THREE.MathUtils.clamp(briefAmount + (briefTarget ? 1 : -1) * dt / 0.66, 0, 1);
    if (briefAmount !== previousBrief || previousDescent !== descentTime) needsRender = true;
    if (textures.updateVideos(state.progress, paused || reducedMotion.matches)) needsRender = true;

    if (needsRender || lastProgress !== state.progress) {
      const descent = 1 - THREE.MathUtils.smootherstep(descentTime, 0, descentDuration);
      const brief = THREE.MathUtils.smootherstep(briefAmount, 0, 1);
      const turnBack = !reducedMotion.matches && briefTarget && state.progress === 1
        ? Math.sin(Math.PI * briefAmount) ** 2 * 0.15
        : 0;
      const pose = turnBack ? { ...state, frontCoverTurn: 1 - turnBack } : state;
      book.update(pose);
      book.root.position.y = descent * 0.47;
      book.root.position.z = -0.72 * descent + 0.07 * brief;
      book.root.rotation.y = -0.12 * descent;
      updateCamera(pose, descent, brief);

      bookContactShadow.position.set(0, 0.003, book.root.position.z + 0.08);
      bookContactShadow.scale.set(1 + state.frontCoverTurn * 0.85 + descent * 0.16, 1, 1 + descent * 0.13);
      bookShadowMat.opacity = 0.75 - 0.39 * descent;
      renderer.render(scene, camera);
      if (firstFrame) {
        firstFrame = false;
        onFirstFrame();
      }

      const filmStage = textures.sheets.length + 1;
      const filmVisible = scroll.getTarget() === filmStage && state.progress >= filmStage - 0.012 && briefAmount === 0;
      onFilmFrame(filmVisible ? book.projectCoverFrame(camera, frameWidth, frameHeight, 'film') : null);
      const showBrief = briefTarget === 1 && briefAmount === 1 && state.progress === 1;
      if (showBrief || briefFrameVisible) {
        onBriefFrame(showBrief ? book.projectCoverFrame(camera, frameWidth, frameHeight, 'brief') : null);
      }
      briefFrameVisible = showBrief;
      lastProgress = state.progress;
      needsRender = false;
    }

    if (lastStage !== state.activeStage && Math.abs(state.progress - scroll.getTarget()) < 0.08) {
      lastStage = state.activeStage;
      onStageChange(lastStage);
    }
  };
  rafId = window.requestAnimationFrame(animate);

  return {
    setProject(project, stage) {
      if (project !== currentProject) {
        currentProject = project;
        scene.remove(book.root);
        book.dispose();
        textures.dispose();
        textures = makeTextures(project);
        book = new HardcoverBook(textures);
        scene.add(book.root);
        book.bindPointerInteractions(renderer.domElement, camera, scroll);
      }
      lastStage = startEdition(stage);
      needsRender = true;
      return lastStage;
    },
    goToStage(stage) {
      autoOpen = false;
      scroll.setTarget(stage);
    },
    step(direction) {
      autoOpen = false;
      scroll.step(direction);
    },
    setBriefMode(open) {
      briefRequested = open;
      needsRender = true;
    },
    getStage: () => scroll.getState().activeStage,
    pause() {
      paused = true;
      textures.pauseVideos();
      window.cancelAnimationFrame(rafId);
    },
    resume() {
      if (!paused) return;
      paused = false;
      lastTime = performance.now();
      resize();
      rafId = window.requestAnimationFrame(animate);
    },
  };
}
