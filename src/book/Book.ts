import * as THREE from 'three';
import { PageSheet } from './PageSheet';
import { BOOK_BRIEF_FRAME, BOOK_FILM_FRAME } from './layout';
import type { BookTextureSet } from './spreadRenderers';
import type { BookScrollController, BookTimelineState } from './useBookScroll';

export const COVER_WIDTH = 2.46;
export const COVER_HEIGHT = 1.74;
const PAGE_WIDTH = 2.40;
const PAGE_HEIGHT = 1.68;
const BOARD_Y = 0.026;
const BOARD_THICKNESS = 0.039;
const INSIDE_BACK_COVER_Y = BOARD_Y + BOARD_THICKNESS / 2;
const PAGE_STEP = 0.006;

function createPaperEdgeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  for (let y = 0; y < canvas.height; y++) {
    ctx.fillStyle = y % 10 < 2 ? '#b5a892' : y % 4 === 0 ? '#dfd4bb' : '#eae0c9';
    ctx.fillRect(0, y, canvas.width, 1);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export class HardcoverBook {
  readonly root = new THREE.Group();
  private readonly frontCover: PageSheet;
  private readonly backCover: PageSheet;
  private readonly sheets: PageSheet[];
  private readonly rightStack: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>;
  private readonly leftStack: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>;
  private readonly spine: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial>;
  private readonly paperEdge = createPaperEdgeTexture();
  private cleanupPointer?: () => void;
  private peel = 0;
  private targetPeel = 0;

  constructor(textures: BookTextureSet) {
    const cover = (frontTexture: THREE.Texture, backTexture: THREE.Texture) => new PageSheet({
      width: COVER_WIDTH,
      height: COVER_HEIGHT,
      segX: 32,
      segZ: 24,
      frontTexture,
      backTexture,
      isCover: true,
      thickness: BOARD_THICKNESS,
      edgeColor: 0x19232a,
    });

    this.frontCover = cover(textures.frontCoverOuter, textures.frontCoverInner);
    this.backCover = cover(textures.backCoverInner, textures.backCoverOuter);
    this.backCover.group.position.y = BOARD_Y;
    this.sheets = textures.sheets.map(({ front, back }) => new PageSheet({
      width: PAGE_WIDTH,
      height: PAGE_HEIGHT,
      segX: 42,
      segZ: 26,
      frontTexture: front,
      backTexture: back,
    }));

    const stackGeometry = new THREE.BoxGeometry(PAGE_WIDTH - 0.08, 1, PAGE_HEIGHT - 0.08);
    const stackMaterial = new THREE.MeshStandardMaterial({ map: this.paperEdge, roughness: 0.93 });
    this.rightStack = new THREE.Mesh(stackGeometry, stackMaterial);
    this.leftStack = new THREE.Mesh(stackGeometry, stackMaterial);

    const spineGeometry = new THREE.CylinderGeometry(0.052, 0.052, COVER_HEIGHT - 0.025, 24);
    spineGeometry.rotateX(Math.PI / 2);
    spineGeometry.scale(0.69, 1.5, 1);
    const spineMaterial = new THREE.MeshStandardMaterial({ color: 0x1d282f, roughness: 0.95 });
    this.spine = new THREE.Mesh(spineGeometry, spineMaterial);
    this.spine.position.set(0, BOARD_Y + BOARD_THICKNESS / 2, 0);

    for (const part of [this.spine, this.leftStack, this.rightStack]) {
      part.castShadow = part.receiveShadow = true;
    }
    this.root.add(
      this.frontCover.group,
      ...this.sheets.map((sheet) => sheet.group),
      this.backCover.group,
      this.spine,
      this.leftStack,
      this.rightStack
    );
  }

  update(state: BookTimelineState) {
    const { frontCoverTurn, sheetTurns, velocity } = state;
    const sheetCount = this.sheets.length;
    const pageBase = INSIDE_BACK_COVER_Y;
    const fullHeight = pageBase + sheetCount * PAGE_STEP + BOARD_THICKNESS / 2;
    this.root.position.x = (frontCoverTurn - 1) * COVER_WIDTH / 2;
    this.peel += (this.targetPeel - this.peel) * 0.2;

    this.frontCover.group.position.y = THREE.MathUtils.lerp(fullHeight, BOARD_Y, frontCoverTurn);
    this.frontCover.update(frontCoverTurn);

    const turned = Math.floor(Math.max(0, state.progress - 1));
    const flex = frontCoverTurn;
    this.spine.position.y = pageBase - flex * 0.052;
    this.sheets.forEach((sheet, index) => {
      const turn = sheetTurns[index];
      const leftExposed = index >= turned - 1 && turn > 0;
      const rightExposed = index <= turned + 1 && turn < 1;
      sheet.group.visible = leftExposed || rightExposed;
      if (!sheet.group.visible) return;
      sheet.group.position.y = pageBase + THREE.MathUtils.lerp(sheetCount - index, index + 1, turn) * PAGE_STEP;
      sheet.update(turn, velocity, this.peel, flex);
    });

    const setStack = (stack: typeof this.rightStack, count: number, direction: number) => {
      const thickness = count * PAGE_STEP;
      stack.visible = count > 0.5;
      stack.scale.y = Math.max(PAGE_STEP, thickness);
      stack.position.set(direction * PAGE_WIDTH / 2, pageBase + thickness / 2, 0);
    };
    const leftCount = sheetTurns.reduce((sum, turn) => sum + turn, 0);
    setStack(this.leftStack, Math.floor(leftCount), -1);
    setStack(this.rightStack, Math.floor(sheetCount - leftCount), 1);
  }

  projectCoverFrame(camera: THREE.Camera, viewportWidth: number, viewportHeight: number, side: 'brief' | 'film') {
    const { left, top, width, height } = side === 'brief' ? BOOK_BRIEF_FRAME : BOOK_FILM_FRAME;
    const offset = side === 'brief' ? -1 : 0;
    const project = (u: number, v: number) => this.root.localToWorld(new THREE.Vector3(
      (offset + u) * COVER_WIDTH,
      INSIDE_BACK_COVER_Y,
      (v - 0.5) * COVER_HEIGHT
    )).project(camera);

    const origin = project(left, top);
    const corner = project(left + width, top + height);
    return new DOMRectReadOnly(
      (origin.x + 1) * viewportWidth / 2,
      (1 - origin.y) * viewportHeight / 2,
      (corner.x - origin.x) * viewportWidth / 2,
      (origin.y - corner.y) * viewportHeight / 2
    );
  }

  bindPointerInteractions(canvas: HTMLCanvasElement, camera: THREE.Camera, scroll: BookScrollController) {
    const raycaster = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.06);
    const ndc = new THREE.Vector2();
    const point = new THREE.Vector3();
    let drag: { id: number; x: number; y: number; stage: number; offset: number; moved: boolean } | undefined;

    const hitBook = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      ndc.set(
        (event.clientX - rect.left) / rect.width * 2 - 1,
        1 - (event.clientY - rect.top) / rect.height * 2
      );
      raycaster.setFromCamera(ndc, camera);
      if (!raycaster.ray.intersectPlane(plane, point)) return false;
      point.sub(this.root.position);
      const { frontCoverTurn } = scroll.getState();
      const leftEdge = -COVER_WIDTH * frontCoverTurn - 0.1;
      const rightEdge = COVER_WIDTH + 0.1;
      return point.x >= leftEdge && point.x <= rightEdge && Math.abs(point.z) <= COVER_HEIGHT * 0.56;
    };

    const down = (event: PointerEvent) => {
      if (event.button !== 0 || !event.isPrimary || !hitBook(event)) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, stage: scroll.getTarget(), offset: 0, moved: false };
      this.targetPeel = point.z / (PAGE_HEIGHT / 2);
      canvas.setPointerCapture(event.pointerId);
      canvas.style.cursor = 'grabbing';
    };
    const move = (event: PointerEvent) => {
      if (!drag) {
        canvas.style.cursor = hitBook(event) ? 'grab' : '';
        return;
      }
      if (event.pointerId !== drag.id) return;
      const x = drag.x - event.clientX;
      const y = drag.y - event.clientY;
      const distance = event.pointerType === 'touch' && Math.abs(y) > Math.abs(x) ? y : x;
      if (drag.moved || Math.hypot(x, y) > 7) {
        drag.moved = true;
        const span = THREE.MathUtils.clamp(canvas.clientWidth * 0.4, 110, 265);
        const turn = THREE.MathUtils.clamp(distance / span, -1, 1);
        drag.offset = scroll.dragTo(drag.stage + turn) - drag.stage;
      }
    };
    const finish = (event: PointerEvent) => {
      if (event.pointerId !== drag?.id) return;
      const start = drag;
      drag = undefined;
      this.targetPeel = 0;
      canvas.style.cursor = '';
      const { progress } = scroll.getState();
      if (event.type !== 'pointerup') {
        scroll.setTarget(start.stage);
      } else if (start.moved) {
        const direction = Math.abs(start.offset) >= 0.18 ? Math.sign(start.offset) : 0;
        scroll.setTarget(start.stage + direction);
      } else if (hitBook(event) && Math.abs(start.stage - progress) < 0.5) {
        if (start.stage === 0) scroll.step(1);
        else scroll.step(point.x >= 0 ? 1 : -1);
      } else {
        scroll.setTarget(start.stage);
      }
    };

    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', finish);
    canvas.addEventListener('pointercancel', finish);
    canvas.addEventListener('lostpointercapture', finish);
    this.cleanupPointer = () => {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', finish);
      canvas.removeEventListener('pointercancel', finish);
      canvas.removeEventListener('lostpointercapture', finish);
      canvas.style.cursor = '';
    };
  }

  dispose() {
    this.cleanupPointer?.();
    this.frontCover.dispose();
    this.backCover.dispose();
    this.sheets.forEach((sheet) => sheet.dispose());
    this.spine.geometry.dispose();
    this.spine.material.dispose();
    this.rightStack.geometry.dispose();
    this.rightStack.material.dispose();
    this.paperEdge.dispose();
  }
}
