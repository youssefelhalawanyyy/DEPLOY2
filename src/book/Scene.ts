import * as THREE from 'three';
import type { PortfolioProject } from '../sections/ServicesStack';
import { HardcoverBook } from './Book';
import { createBookTextureSet, type BookTextureSet } from './spreadRenderers';
import {
  createBookScrollController,
  type BookScrollController,
  type BookTimelineState,
} from './useBookScroll';

/**
 * Overhead Architectural Desk WebGL Scene (`src/book/Scene.ts`)
 *
 * - Camera: Top-down `[0, 8.5, 0.35]` looking at `[0, 0, 0]`, `fov: 32`
 *   (adaptively pulls back on narrow/portrait screens so the open spread fits cleanly).
 * - Desk Surface: Matte `#141416` architectural surface with procedural micro-noise grain.
 * - Studio Lighting:
 *   * Key light `[-4, 9, -3]` warm-neutral `5600K` casting `PCFSoftShadowMap` (`2048 × 2048`)
 *   * Rim fill `[5, 7, 4]` cool-neutral studio fill
 *   * Soft contact shadows under the book, brushed aluminum mechanical pencil, and wireless puck
 * - Desk Props (Left of Open Book):
 *   * Brushed Aluminum Mechanical Pencil (`x: -3.2, z: 0.4`, diagonal `-32°`, knurled grip, pocket clip)
 *   * Minimalist Circular Wireless Charging Puck (`x: -3.3, z: -0.95`, anodized dark disc + silver chamfer ring)
 */

export interface BookDeskSceneController {
  setProject: (project: PortfolioProject) => void;
  jumpToChapter: (chapterOneBased: number) => void;
  stepSpread: (dir: 1 | -1) => void;
  setTargetProgress: (p: number, immediate?: boolean) => void;
  getState: () => BookTimelineState;
  pause: () => void;
  resume: () => void;
  dispose: () => void;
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
  onStateChange?: (state: BookTimelineState) => void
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
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'book3d-webgl-canvas';
  hostEl.innerHTML = '';
  hostEl.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x141416);

  const camera = new THREE.PerspectiveCamera(32, 16 / 10, 0.1, 40);
  camera.position.set(0, 8.5, 0.35);
  camera.lookAt(0, 0, 0);

  // ── Studio Lighting Rig ──
  const hemiLight = new THREE.HemisphereLight(0xf6f7fb, 0x1a1a20, 0.72);
  scene.add(hemiLight);

  // Soft studio key light from top-left (`[-4, 9, -3]`, warm-neutral `5600K`)
  const keyLight = new THREE.DirectionalLight(0xfffaf2, 2.05);
  keyLight.position.set(-4, 9, -3);
  keyLight.castShadow = true;
  const shadowRes = coarsePointer ? 1024 : 2048;
  keyLight.shadow.mapSize.set(shadowRes, shadowRes);
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 18;
  keyLight.shadow.camera.left = -4.8;
  keyLight.shadow.camera.right = 4.5;
  keyLight.shadow.camera.top = 3.2;
  keyLight.shadow.camera.bottom = -3.2;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.radius = 3.5;
  scene.add(keyLight);

  // Subtle rim fill from top-right (`[5, 7, 4]`)
  const rimLight = new THREE.DirectionalLight(0xdce6ff, 0.68);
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
  scene.add(deskProps.group);

  // ── High-DPI Spread Textures + 3D Hardcover Book ──
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  let needsRender = true;

  const textures: BookTextureSet = createBookTextureSet(initialProject, maxAniso, () => {
    needsRender = true;
  });

  const book = new HardcoverBook(textures);
  scene.add(book.root);

  const scrollCtrl: BookScrollController = createBookScrollController(hostEl, (st) => {
    needsRender = true;
    onStateChange?.(st);
  });

  book.bindPointerInteractions(renderer.domElement, camera, scrollCtrl);

  // ── Responsive Overhead Framing (keeps open book + props visible on narrow/mobile screens) ──
  const updateCameraAndSize = () => {
    const w = Math.max(1, hostEl.clientWidth || window.innerWidth);
    const h = Math.max(1, hostEl.clientHeight || window.innerHeight);
    renderer.setSize(w, h, false);

    const aspect = w / h;
    camera.aspect = aspect;

    if (aspect >= 1.38) {
      camera.fov = 32;
      camera.position.set(0, 8.5, 0.35);
      camera.lookAt(0, 0, 0);
      deskProps.group.visible = true;
    } else if (aspect >= 0.95) {
      // Tablet / narrow desktop: pull camera smoothly up so full 4.86w open spread stays framed
      const scale = 1.38 / aspect;
      camera.fov = 32;
      camera.position.set(0.18, 8.5 * scale, 0.35 * scale);
      camera.lookAt(0.18, 0, 0.04);
      deskProps.group.visible = aspect > 1.12;
    } else {
      // Mobile portrait: frame the open spread heroically across the width
      const scale = Math.min(2.35, 1.24 / Math.max(0.48, aspect));
      camera.fov = 35;
      camera.position.set(0.32, 8.2 * scale, 0.38 * scale);
      camera.lookAt(0.32, 0, 0.05);
      deskProps.group.visible = false;
    }

    camera.updateProjectionMatrix();
    needsRender = true;
  };

  const resizeObserver = new ResizeObserver(updateCameraAndSize);
  resizeObserver.observe(hostEl);
  updateCameraAndSize();

  // ── Render Loop (60–120fps during motion, sleeps cleanly when spring settles) ──
  let rafId = 0;
  let paused = false;
  let lastTime = performance.now();
  let lastStage = -1;
  let lastClosed = true;

  const animate = (now: number) => {
    if (paused) return;
    rafId = window.requestAnimationFrame(animate);

    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const prevProgress = scrollCtrl.getState().progress;
    const state = scrollCtrl.tick(dt, reducedMotion);

    const moving =
      Math.abs(state.progress - prevProgress) > 0.00004 ||
      Math.abs(state.velocity) > 0.0004 ||
      Math.abs(scrollCtrl.getRawProgress() - state.progress) > 0.0002;

    if (moving || needsRender) {
      book.update(state);

      // Keep soft contact shadow anchored & scaled to open vs closed book footprint
      const openAmt = Math.max(0, Math.min(1, state.frontCoverTurn - state.backCoverTurn));
      bookContactShadow.position.x = book.root.position.x + (1 - openAmt) * (state.progress < 0.5 ? 1.2 : -1.2);
      bookContactShadow.position.z = book.root.position.z + 0.04;
      bookContactShadow.scale.set(1 + openAmt * 0.78, 1, 1);

      renderer.render(scene, camera);
      needsRender = false;

      if (state.activeStage !== lastStage || state.isClosedState !== lastClosed) {
        lastStage = state.activeStage;
        lastClosed = state.isClosedState;
        onStateChange?.(state);
      }
    }
  };

  // Emit initial closed state immediately
  onStateChange?.(scrollCtrl.getState());
  rafId = window.requestAnimationFrame(animate);

  return {
    setProject: (project: PortfolioProject) => {
      textures.setProject(project);
      scrollCtrl.setTargetProgress(0, false);
      needsRender = true;
    },
    jumpToChapter: (chapterOneBased: number) => {
      scrollCtrl.jumpToChapter(chapterOneBased);
      needsRender = true;
    },
    stepSpread: (dir: 1 | -1) => {
      scrollCtrl.stepSpread(dir);
      needsRender = true;
    },
    setTargetProgress: (p: number, immediate?: boolean) => {
      scrollCtrl.setTargetProgress(p, immediate);
      needsRender = true;
    },
    getState: () => scrollCtrl.getState(),
    pause: () => {
      paused = true;
      window.cancelAnimationFrame(rafId);
    },
    resume: () => {
      if (!paused) return;
      paused = false;
      lastTime = performance.now();
      needsRender = true;
      rafId = window.requestAnimationFrame(animate);
    },
    dispose: () => {
      paused = true;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      scrollCtrl.destroy();
      book.dispose();
      textures.dispose();
      deskProps.dispose();
      deskGeo.dispose();
      deskMat.dispose();
      deskTextures.map.dispose();
      deskTextures.roughnessMap.dispose();
      bookShadowGeo.dispose();
      bookShadowMat.dispose();
      shadowBlobTex.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
