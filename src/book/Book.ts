import * as THREE from 'three';
import { PageSheet } from './PageSheet';
import type { BookTextureSet } from './spreadRenderers';
import type { BookScrollController, BookTimelineState } from './useBookScroll';
import { STAGE_STOPS } from './useBookScroll';

/**
 * 3D Hardcover Portfolio Book Assembly + Direct Pointer Drag-to-Peel & Click-to-Flip
 *
 * Physical geometry & resting dimensions:
 * - Page leaf size: 2.38 × 1.68 world units (matches 2048 × 1440 aspect = 1.42:1)
 * - Hardcover boards: slightly overhanging 2.43 × 1.74 matte obsidian (#0B0B0D, roughness 0.78)
 * - Spine hinge strip: width 0.24 with subtle articulated crease & layered paper-block edges
 * - Centering choreography:
 *   * Closed Front (`progress = 0`): spine at `x = -1.21` -> closed book centered at `x = 0`
 *   * Open Spreads (`0.085..0.93`): spine at `x = +0.34` -> open 4.86w spread sits cleanly right of desk props
 *   * Closed End (`progress = 1`): spine at `x = +1.21` -> closed book (flipped left of spine) centered at `x = 0`!
 */

const PAGE_W = 2.38;
const PAGE_H = 1.68;
const COVER_W = 2.43;
const COVER_H = 1.74;

const BASE_DESK_Y = 0.024;
const LAYER_STEP_Y = 0.011; // Clean vertical stack separation across 8 turning layers (0..7)

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};

function createPaperStackEdgeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  for (let y = 0; y < 256; y++) {
    const band = y % 6;
    if (band < 4) {
      const shade = 224 + Math.round(Math.sin(y * 0.7) * 8);
      ctx.fillStyle = `rgb(${shade}, ${shade}, ${shade + 4})`;
    } else {
      ctx.fillStyle = '#23232A';
    }
    ctx.fillRect(0, y, 64, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  return tex;
}

export class HardcoverBook {
  public readonly root = new THREE.Group();

  private readonly frontCover: PageSheet;
  private readonly innerSheets: PageSheet[] = [];
  private readonly backCover: PageSheet;

  private readonly spineMesh: THREE.Mesh;
  private readonly gutterShadowMesh: THREE.Mesh;
  private readonly rightPaperBlock: THREE.Mesh;
  private readonly leftPaperBlock: THREE.Mesh;
  private readonly stackEdgeTex: THREE.CanvasTexture;

  private peelBias = 0;
  private targetPeelBias = 0;

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNDC = new THREE.Vector2();
  private readonly deskPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.06);
  private readonly hitPoint = new THREE.Vector3();

  private cleanupPointer: (() => void) | null = null;

  constructor(private textures: BookTextureSet) {
    // Layer 0: Front Cover
    this.frontCover = new PageSheet({
      width: COVER_W,
      height: COVER_H,
      segX: 40,
      segZ: 28,
      frontTexture: textures.frontCoverOuter,
      backTexture: textures.frontCoverInner,
      isCover: true,
      thickness: 0.032,
      roughness: 0.78,
      edgeColor: 0x0b0b0d,
    });
    this.root.add(this.frontCover.group);

    // Layers 1..6: Six high-subdivision (64 × 40) curved double-sided paper leaves
    for (let i = 0; i < 6; i++) {
      const sheet = new PageSheet({
        width: PAGE_W,
        height: PAGE_H,
        segX: 64,
        segZ: 40,
        frontTexture: textures.sheets[i].front,
        backTexture: textures.sheets[i].back,
        isCover: false,
        thickness: 0.0024,
        roughness: 0.65,
      });
      this.innerSheets.push(sheet);
      this.root.add(sheet.group);
    }

    // Layer 7: Back Cover
    this.backCover = new PageSheet({
      width: COVER_W,
      height: COVER_H,
      segX: 40,
      segZ: 28,
      frontTexture: textures.backCoverInner,
      backTexture: textures.backCoverOuter,
      isCover: true,
      thickness: 0.032,
      roughness: 0.78,
      edgeColor: 0x0b0b0d,
    });
    this.root.add(this.backCover.group);

    // Spine hinge strip (`width: 0.24`)
    const spineGeo = new THREE.CylinderGeometry(0.072, 0.072, COVER_H, 24, 1, false, 0, Math.PI);
    spineGeo.rotateZ(Math.PI * 0.5);
    spineGeo.rotateX(Math.PI * 0.5);
    spineGeo.scale(1.65, 0.52, 1);
    const spineMat = new THREE.MeshStandardMaterial({
      color: 0x0b0b0d,
      roughness: 0.8,
      metalness: 0.06,
    });
    this.spineMesh = new THREE.Mesh(spineGeo, spineMat);
    this.spineMesh.castShadow = true;
    this.spineMesh.receiveShadow = true;
    this.spineMesh.position.set(0, BASE_DESK_Y + 0.035, 0);
    this.root.add(this.spineMesh);

    // Layered paper-block stack edges (#E5E5EA / #1C1C21 alternating stripes) on right & left stacks
    this.stackEdgeTex = createPaperStackEdgeTexture();
    const blockMat = new THREE.MeshStandardMaterial({
      map: this.stackEdgeTex,
      roughness: 0.75,
      metalness: 0.02,
    });
    const blockGeo = new THREE.BoxGeometry(PAGE_W - 0.03, 0.056, PAGE_H - 0.03);
    this.rightPaperBlock = new THREE.Mesh(blockGeo, blockMat);
    this.leftPaperBlock = new THREE.Mesh(blockGeo, blockMat);
    this.rightPaperBlock.castShadow = true;
    this.rightPaperBlock.receiveShadow = true;
    this.leftPaperBlock.castShadow = true;
    this.leftPaperBlock.receiveShadow = true;
    this.root.add(this.rightPaperBlock, this.leftPaperBlock);

    // Soft ambient-occlusion spine gutter shadow strip over open pages
    const gutterCanvas = document.createElement('canvas');
    gutterCanvas.width = 256;
    gutterCanvas.height = 32;
    const gctx = gutterCanvas.getContext('2d')!;
    const grad = gctx.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.36, 'rgba(0,0,0,0.12)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0.42)');
    grad.addColorStop(0.64, 'rgba(0,0,0,0.12)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 256, 32);

    const gutterTex = new THREE.CanvasTexture(gutterCanvas);
    const gutterMat = new THREE.MeshBasicMaterial({
      map: gutterTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    });
    const gutterGeo = new THREE.PlaneGeometry(0.46, PAGE_H - 0.02);
    gutterGeo.rotateX(-Math.PI * 0.5);
    this.gutterShadowMesh = new THREE.Mesh(gutterGeo, gutterMat);
    this.gutterShadowMesh.renderOrder = 4;
    this.root.add(this.gutterShadowMesh);
  }

  private computeLayerY(layerIdx: number, turn: number): number {
    // 8 layers: 0 = FrontCover, 1..6 = InnerSheets, 7 = BackCover
    // On right stack (turn = 0): layer 0 is highest (7 * step), layer 7 is lowest (0 * step)
    // On left stack (turn = 1): layer 0 is lowest (0 * step), layer 7 is highest (7 * step)
    const yRight = BASE_DESK_Y + (7 - layerIdx) * LAYER_STEP_Y;
    const yLeft = BASE_DESK_Y + layerIdx * LAYER_STEP_Y;
    return lerp(yRight, yLeft, smooth(turn));
  }

  public update(state: BookTimelineState): void {
    this.peelBias += (this.targetPeelBias - this.peelBias) * 0.16;

    // Update dynamic canvas spreads only when active subProgress moves
    this.textures.updateDynamicSpreads(state.spreadSubProgress, state.activeStage);

    // Center closed book at start (`x = -1.21`) and end (`x = +1.21`), open book offset right (`x = +0.34`)
    const openAmount = clamp(state.frontCoverTurn - state.backCoverTurn, 0, 1);
    const closedStartX = -COVER_W * 0.5;
    const openSpineX = 0.34;
    const closedEndX = COVER_W * 0.5;

    let spineX: number;
    if (state.progress < 0.5) {
      spineX = lerp(closedStartX, openSpineX, smooth(state.frontCoverTurn));
    } else {
      spineX = lerp(openSpineX, closedEndX, smooth(state.backCoverTurn));
    }
    const spineZ = lerp(0.18, 0.04, openAmount);

    this.root.position.set(spineX, 0, spineZ);

    // Layer 0: Front Cover
    this.frontCover.group.position.y = this.computeLayerY(0, state.frontCoverTurn);
    this.frontCover.update(state.frontCoverTurn, state.velocity, 0);

    // Layers 1..6: Inner Curved Sheets
    let turnedCount = 0;
    for (let i = 0; i < 6; i++) {
      const turn = state.sheetTurns[i];
      turnedCount += turn;
      const sheet = this.innerSheets[i];
      sheet.group.position.y = this.computeLayerY(i + 1, turn);
      sheet.update(turn, state.velocity, this.peelBias);
    }

    // Layer 7: Back Cover
    this.backCover.group.position.y = this.computeLayerY(7, state.backCoverTurn);
    this.backCover.update(state.backCoverTurn, state.velocity, 0);

    // Dynamic layered paper-block thickness shifting from Right stack to Left stack
    const rightRatio = clamp((6 - turnedCount) / 6, 0, 1);
    const leftRatio = clamp(turnedCount / 6, 0, 1);

    this.rightPaperBlock.visible = rightRatio > 0.04 && state.backCoverTurn < 0.96;
    const rightScaleY = Math.max(0.08, rightRatio);
    this.rightPaperBlock.scale.set(1, rightScaleY, 1);
    this.rightPaperBlock.position.set(
      (PAGE_W - 0.03) * 0.5,
      BASE_DESK_Y + LAYER_STEP_Y + 0.028 * rightScaleY,
      0
    );

    this.leftPaperBlock.visible = leftRatio > 0.04 && state.frontCoverTurn > 0.04;
    const leftScaleY = Math.max(0.08, leftRatio);
    this.leftPaperBlock.scale.set(1, leftScaleY, 1);
    this.leftPaperBlock.position.set(
      -(PAGE_W - 0.03) * 0.5,
      BASE_DESK_Y + LAYER_STEP_Y + 0.028 * leftScaleY,
      0
    );

    // Spine hinge & dynamic gutter ambient occlusion
    this.spineMesh.position.y = BASE_DESK_Y + 0.042;
    this.gutterShadowMesh.visible = openAmount > 0.15;
    (this.gutterShadowMesh.material as THREE.MeshBasicMaterial).opacity = openAmount * 0.78;
    this.gutterShadowMesh.position.set(0, BASE_DESK_Y + 8 * LAYER_STEP_Y + 0.012, 0);
  }

  public bindPointerInteractions(
    domEl: HTMLElement,
    camera: THREE.Camera,
    scrollCtrl: BookScrollController
  ): void {
    this.cleanupPointer?.();

    let isDragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragStartProgress = 0;
    let movedPx = 0;
    let activePointerId = -1;

    const projectToBookLocal = (clientX: number, clientY: number) => {
      const rect = domEl.getBoundingClientRect();
      this.pointerNDC.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      this.pointerNDC.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      this.raycaster.setFromCamera(this.pointerNDC, camera);
      if (!this.raycaster.ray.intersectPlane(this.deskPlane, this.hitPoint)) {
        return null;
      }
      const localX = this.hitPoint.x - this.root.position.x;
      const localZ = this.hitPoint.z - this.root.position.z;
      return { localX, localZ, rectWidth: rect.width };
    };

    const isInsideBookBounds = (localX: number, localZ: number, state: BookTimelineState): boolean => {
      if (Math.abs(localZ) > COVER_H * 0.54) return false;
      if (state.activeStage === 0) {
        return localX >= -0.12 && localX <= COVER_W + 0.12;
      }
      if (state.activeStage === 7) {
        return localX >= -COVER_W - 0.12 && localX <= 0.12;
      }
      return localX >= -COVER_W - 0.12 && localX <= COVER_W + 0.12;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const state = scrollCtrl.getState();
      const hit = projectToBookLocal(e.clientX, e.clientY);
      if (!hit || !isInsideBookBounds(hit.localX, hit.localZ, state)) return;

      isDragging = true;
      activePointerId = e.pointerId;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      dragStartProgress = scrollCtrl.getRawProgress();
      movedPx = 0;
      this.targetPeelBias = clamp(hit.localZ / (PAGE_H * 0.5), -1, 1);
      domEl.style.cursor = 'grabbing';
      try {
        domEl.setPointerCapture(e.pointerId);
      } catch {
        // ignore synthetic pointer events
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const state = scrollCtrl.getState();
      const hit = projectToBookLocal(e.clientX, e.clientY);

      if (!isDragging || e.pointerId !== activePointerId) {
        if (hit && isInsideBookBounds(hit.localX, hit.localZ, state)) {
          domEl.style.cursor = 'grab';
          // Subtle corner hover anticipation near page outer edges
          const nearOuter = Math.abs(hit.localX) > PAGE_W * 0.65;
          this.targetPeelBias = nearOuter ? clamp(hit.localZ / (PAGE_H * 0.5), -0.6, 0.6) : 0;
        } else {
          domEl.style.cursor = 'default';
          this.targetPeelBias = 0;
        }
        return;
      }

      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      movedPx = Math.hypot(dx, dy);

      if (movedPx > 5) {
        const spanPx = Math.max(260, (hit?.rectWidth ?? window.innerWidth) * 0.36);
        // Dragging right -> left (dx < 0) peels the right page forward (+progress)
        const progressDelta = (-dx / spanPx) * 0.155;
        scrollCtrl.setTargetProgress(dragStartProgress + progressDelta);
        if (hit) {
          this.targetPeelBias = clamp(hit.localZ / (PAGE_H * 0.5), -1, 1);
        }
      }
    };

    const finishPointer = (e: PointerEvent) => {
      if (!isDragging || e.pointerId !== activePointerId) return;
      isDragging = false;
      activePointerId = -1;
      this.targetPeelBias = 0;
      domEl.style.cursor = 'grab';
      try {
        domEl.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }

      const state = scrollCtrl.getState();
      const hit = projectToBookLocal(e.clientX, e.clientY);

      if (movedPx <= 7 && hit) {
        // 1. Check Clickable Table of Contents rows on Spread 1 Left Page (`activeStage === 1`, `localX < 0`)
        if (state.activeStage === 1 && hit.localX < -0.08 && hit.localX > -PAGE_W) {
          // Canvas Y in [0..1440]: localZ in [-PAGE_H/2..+PAGE_H/2] maps directly to canvasY = (localZ/PAGE_H + 0.5) * 1440
          const canvasY = (hit.localZ / PAGE_H + 0.5) * 1440;
          const rowIdx = Math.floor((canvasY - 392) / 166);
          if (rowIdx >= 0 && rowIdx < 5 && canvasY >= 392 && canvasY <= 392 + 5 * 166) {
            scrollCtrl.jumpToChapter(rowIdx + 1);
            return;
          }
        }

        // 2. Closed front cover -> open to Spread 1; Closed end cover -> reopen or rewind to start
        if (state.activeStage === 0) {
          scrollCtrl.setTargetProgress(STAGE_STOPS[1]);
          return;
        }
        if (state.activeStage === 7) {
          scrollCtrl.setTargetProgress(STAGE_STOPS[0]);
          return;
        }

        // 3. Click right page to flip forward, click left page to flip backward
        if (hit.localX >= 0) {
          scrollCtrl.stepSpread(1);
        } else {
          scrollCtrl.stepSpread(-1);
        }
        return;
      }

      // Snap partial drag peel cleanly to nearest stage stop if released mid-turn
      const curTarget = scrollCtrl.getRawProgress();
      const dragDelta = curTarget - dragStartProgress;
      if (Math.abs(dragDelta) > 0.032) {
        if (dragDelta > 0) {
          const nextStop = STAGE_STOPS.find((s) => s > dragStartProgress + 0.03) ?? 1;
          scrollCtrl.setTargetProgress(nextStop);
        } else {
          let prevStop = 0;
          for (const s of STAGE_STOPS) {
            if (s < dragStartProgress - 0.03) prevStop = s;
          }
          scrollCtrl.setTargetProgress(prevStop);
        }
      }
    };

    domEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', finishPointer);
    window.addEventListener('pointercancel', finishPointer);

    this.cleanupPointer = () => {
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', finishPointer);
      window.removeEventListener('pointercancel', finishPointer);
    };
  }

  public dispose(): void {
    this.cleanupPointer?.();
    this.frontCover.dispose();
    this.innerSheets.forEach((s) => s.dispose());
    this.backCover.dispose();
    this.spineMesh.geometry.dispose();
    (this.spineMesh.material as THREE.Material).dispose();
    this.gutterShadowMesh.geometry.dispose();
    const gMat = this.gutterShadowMesh.material as THREE.MeshBasicMaterial;
    gMat.map?.dispose();
    gMat.dispose();
    this.rightPaperBlock.geometry.dispose();
    (this.rightPaperBlock.material as THREE.Material).dispose();
    this.stackEdgeTex.dispose();
  }
}
