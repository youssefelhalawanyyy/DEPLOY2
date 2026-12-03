import * as THREE from 'three';

/**
 * Deformable double-sided page or hardcover board
 *
 * Local origin `(x = 0, y = 0, z = 0)` sits directly on the spine hinge crease.
 * - `turnProgress = 0` -> sheet rests on the right side (`+X`), Front texture facing `+Y`
 * - `turnProgress = 1` -> sheet rests on the left side (`-X`), Back texture facing `+Y`
 */

export interface PageSheetOptions {
  width: number;
  height: number;
  segX?: number;
  segZ?: number;
  frontTexture: THREE.Texture;
  backTexture: THREE.Texture;
  isCover?: boolean;
  thickness?: number;
  roughness?: number;
  edgeColor?: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export class PageSheet {
  public readonly group = new THREE.Group();
  public readonly frontMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  public readonly backMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private readonly edgeMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;

  private readonly width: number;
  private readonly height: number;
  private readonly segX: number;
  private readonly segZ: number;
  private readonly isCover: boolean;
  private readonly halfThick: number;

  private readonly restU: Float32Array;
  private readonly restV: Float32Array;
  private readonly restR: Float32Array;
  private readonly restZ: Float32Array;

  private readonly frontPos: THREE.BufferAttribute;
  private readonly backPos: THREE.BufferAttribute;
  private readonly edgePos: THREE.BufferAttribute;
  private readonly perimeterIndices: number[] = [];

  private lastTurn = -1;
  private lastVel = -999;
  private lastPeel = -999;
  private lastFlex = -1;

  constructor(opts: PageSheetOptions) {
    this.width = opts.width;
    this.height = opts.height;
    this.segX = opts.segX ?? 64;
    this.segZ = opts.segZ ?? 40;
    this.isCover = Boolean(opts.isCover);
    const thickness = opts.thickness ?? (this.isCover ? 0.032 : 0.0024);
    this.halfThick = thickness * 0.5;

    const cols = this.segX + 1;
    const rows = this.segZ + 1;
    const vertCount = cols * rows;

    this.restU = new Float32Array(vertCount);
    this.restV = new Float32Array(vertCount);
    this.restR = new Float32Array(vertCount);
    this.restZ = new Float32Array(vertCount);

    const frontPositions = new Float32Array(vertCount * 3);
    const backPositions = new Float32Array(vertCount * 3);
    const frontUVs = new Float32Array(vertCount * 2);
    const backUVs = new Float32Array(vertCount * 2);

    const cornerR = this.isCover ? 0.072 : 0.034;
    const halfH = this.height * 0.5;

    for (let iz = 0; iz < rows; iz++) {
      const vGrid = iz / this.segZ; // 0 = top (-Z), 1 = bottom (+Z)
      for (let ix = 0; ix < cols; ix++) {
        const idx = iz * cols + ix;
        const uRaw = ix / this.segX; // 0 = spine, 1 = outer right edge

        let x0 = uRaw * this.width;
        let z0 = (vGrid - 0.5) * this.height;

        // Geometric rounded outer corners (top-outer & bottom-outer)
        if (x0 > this.width - cornerR) {
          if (z0 < -halfH + cornerR) {
            const dx = x0 - (this.width - cornerR);
            const dz = z0 - (-halfH + cornerR);
            const d = Math.hypot(dx, dz);
            if (d > cornerR) {
              x0 = this.width - cornerR + (dx / d) * cornerR;
              z0 = -halfH + cornerR + (dz / d) * cornerR;
            }
          } else if (z0 > halfH - cornerR) {
            const dx = x0 - (this.width - cornerR);
            const dz = z0 - (halfH - cornerR);
            const d = Math.hypot(dx, dz);
            if (d > cornerR) {
              x0 = this.width - cornerR + (dx / d) * cornerR;
              z0 = halfH - cornerR + (dz / d) * cornerR;
            }
          }
        }

        const uEff = x0 / this.width;
        const vTex = 1 - (z0 / this.height + 0.5);

        this.restU[idx] = uEff;
        this.restV[idx] = vGrid;
        this.restR[idx] = x0;
        this.restZ[idx] = z0;

        frontUVs[idx * 2] = uEff;
        frontUVs[idx * 2 + 1] = vTex;

        // When flipped 180° around Z to the left page, uEff=1 sits on the far left (uv.x = 0)
        backUVs[idx * 2] = 1 - uEff;
        backUVs[idx * 2 + 1] = vTex;
      }
    }

    const frontIndices: number[] = [];
    const backIndices: number[] = [];

    for (let iz = 0; iz < this.segZ; iz++) {
      for (let ix = 0; ix < this.segX; ix++) {
        const a = iz * cols + ix;
        const b = a + 1;
        const c = a + cols;
        const d = c + 1;

        // Front faces +Y at turnProgress = 0 (Z × X = +Y)
        frontIndices.push(a, c, b, b, c, d);
        // Back faces -Y at turnProgress = 0 -> faces +Y at turnProgress = 1!
        backIndices.push(a, b, c, b, d, c);
      }
    }

    const frontGeo = new THREE.BufferGeometry();
    this.frontPos = new THREE.BufferAttribute(frontPositions, 3);
    this.frontPos.setUsage(THREE.DynamicDrawUsage);
    frontGeo.setAttribute('position', this.frontPos);
    frontGeo.setAttribute('uv', new THREE.BufferAttribute(frontUVs, 2));
    frontGeo.setIndex(frontIndices);

    const backGeo = new THREE.BufferGeometry();
    this.backPos = new THREE.BufferAttribute(backPositions, 3);
    this.backPos.setUsage(THREE.DynamicDrawUsage);
    backGeo.setAttribute('position', this.backPos);
    backGeo.setAttribute('uv', new THREE.BufferAttribute(backUVs, 2));
    backGeo.setIndex(backIndices);

    const roughness = opts.roughness ?? (this.isCover ? 0.78 : 0.66);

    const frontMat = new THREE.MeshStandardMaterial({
      map: opts.frontTexture,
      roughness,
      metalness: this.isCover ? 0.045 : 0,
      side: THREE.FrontSide,
    });

    const backMat = new THREE.MeshStandardMaterial({
      map: opts.backTexture,
      roughness: this.isCover ? 0.74 : roughness,
      metalness: 0,
      side: THREE.FrontSide,
    });

    this.frontMesh = new THREE.Mesh(frontGeo, frontMat);
    this.backMesh = new THREE.Mesh(backGeo, backMat);
    this.frontMesh.frustumCulled = false;
    this.backMesh.frustumCulled = false;
    this.frontMesh.castShadow = true;
    this.frontMesh.receiveShadow = true;
    this.backMesh.castShadow = true;
    this.backMesh.receiveShadow = true;

    this.group.add(this.frontMesh, this.backMesh);

    // Catch a thin highlight along the exposed edges of the leaf.
    // Top edge (left->right), Outer right edge (top->bottom), Bottom edge (right->left)
    for (let ix = 0; ix <= this.segX; ix++) this.perimeterIndices.push(ix);
    for (let iz = 1; iz <= this.segZ; iz++) this.perimeterIndices.push(iz * cols + this.segX);
    for (let ix = this.segX - 1; ix >= 0; ix--) this.perimeterIndices.push(this.segZ * cols + ix);

    const pCount = this.perimeterIndices.length;
    const edgePositions = new Float32Array(pCount * 2 * 3);
    const edgeIndices: number[] = [];
    for (let i = 0; i < pCount - 1; i++) {
      const topA = i * 2;
      const botA = topA + 1;
      const topB = (i + 1) * 2;
      const botB = topB + 1;
      edgeIndices.push(topA, botA, topB, topB, botA, botB);
    }

    const edgeGeo = new THREE.BufferGeometry();
    this.edgePos = new THREE.BufferAttribute(edgePositions, 3);
    this.edgePos.setUsage(THREE.DynamicDrawUsage);
    edgeGeo.setAttribute('position', this.edgePos);
    edgeGeo.setIndex(edgeIndices);

    const edgeMat = new THREE.MeshStandardMaterial({
      color: opts.edgeColor ?? (this.isCover ? 0x0b0b0d : 0xd8c7a8),
      roughness: this.isCover ? 0.8 : 0.92,
      metalness: this.isCover ? 0.08 : 0,
      side: THREE.DoubleSide,
    });

    this.edgeMesh = new THREE.Mesh(edgeGeo, edgeMat);
    this.edgeMesh.frustumCulled = false;
    this.edgeMesh.castShadow = this.isCover;
    this.edgeMesh.receiveShadow = true;
    this.group.add(this.edgeMesh);

    this.update(0);
  }

  public update(turnProgress: number, velocity = 0, peelBias = 0, flex = 0): void {
    const t = clamp(turnProgress, 0, 1);
    const rotating = t > 0 && t < 1;
    const vel = rotating ? clamp(velocity / 4, -1, 1) : 0;
    const corner = rotating ? peelBias : 0;

    if (
      Math.abs(t - this.lastTurn) < 0.00015 &&
      Math.abs(vel - this.lastVel) < 0.002 &&
      Math.abs(corner - this.lastPeel) < 0.002 &&
      Math.abs(flex - this.lastFlex) < 0.002
    ) {
      return;
    }

    this.lastTurn = t;
    this.lastVel = vel;
    this.lastPeel = corner;
    this.lastFlex = flex;

    const hingeAngle = t * Math.PI;
    const lift = rotating ? Math.sin(hingeAngle) : 0;
    const bend = Math.pow(lift, 0.78);
    const fold = 0.64 - 0.37 * lift;
    const edgeRoll = 1.76 * (1 - 2 * t) + 0.48 * Math.sin(2 * hingeAngle + 0.38);
    const settle = lift * lift * Math.sin(3 * hingeAngle) * (0.11 + 0.14 * Math.abs(vel));
    const cols = this.segX + 1;
    const rows = this.segZ + 1;
    const fArr = this.frontPos.array as Float32Array;
    const bArr = this.backPos.array as Float32Array;

    for (let row = 0; row < rows; row++) {
      let foldedX = 0;
      let foldedY = 0;
      let lastRadius = 0;
      let lastCos = Math.cos(hingeAngle);
      let lastSin = Math.sin(hingeAngle);

      for (let col = 0; col < cols; col++) {
        const i = row * cols + col;
        const u = this.restU[i];
        const v = this.restV[i];
        const radius = this.restR[i];
        let x: number;
        let y: number;
        let z = this.restZ[i];
        let cos: number;
        let sin: number;

        if (this.isCover) {
          const angle = hingeAngle - lift * u * 0.025;
          cos = Math.cos(angle);
          sin = Math.sin(angle);
          x = radius * cos;
          y = radius * sin;
        } else {
          const diagonal = (0.5 - v) * (0.23 - corner * 0.38);
          const foldStart = fold + diagonal * 0.5;
          const roll = clamp((u - foldStart) / (1 - foldStart), 0, 1);
          const outer = roll * roll * (3 - 2 * roll);
          const shoulder = Math.sin(Math.PI * u) * (edgeRoll * 0.2 + diagonal);
          const angle = clamp(
            hingeAngle + bend * (shoulder + outer * (edgeRoll + diagonal - vel * 0.23)) + outer * settle,
            0,
            Math.PI
          );
          cos = Math.cos(angle);
          sin = Math.sin(angle);

          // Integrate the tangent across each row so the leaf keeps its length as it curls.
          const segment = (radius - lastRadius) * 0.5;
          foldedX += segment * (lastCos + cos);
          foldedY += segment * (lastSin + sin);
          lastRadius = radius;
          lastCos = cos;
          lastSin = sin;
          const gutter = Math.sin(Math.PI * u) * 0.026 * (1 - lift) * flex;
          const edgeRipple = Math.sin(Math.PI * (v - 0.5)) * outer * lift * (0.029 + 0.046 * corner);
          x = foldedX;
          y = foldedY + gutter + edgeRipple;
          z += (v - 0.5) * outer * lift * 0.045;
        }

        const i3 = i * 3;
        fArr[i3] = x - sin * this.halfThick;
        fArr[i3 + 1] = y + cos * this.halfThick;
        fArr[i3 + 2] = z;
        bArr[i3] = x + sin * this.halfThick;
        bArr[i3 + 1] = y - cos * this.halfThick;
        bArr[i3 + 2] = z;
      }
    }

    this.frontPos.needsUpdate = true;
    this.backPos.needsUpdate = true;
    this.frontMesh.geometry.computeVertexNormals();
    this.backMesh.geometry.computeVertexNormals();

    const eArr = this.edgePos.array as Float32Array;
    const pLen = this.perimeterIndices.length;
    for (let p = 0; p < pLen; p++) {
      const srcIdx3 = this.perimeterIndices[p] * 3;
      const dstIdx6 = p * 6;
      eArr[dstIdx6] = fArr[srcIdx3];
      eArr[dstIdx6 + 1] = fArr[srcIdx3 + 1];
      eArr[dstIdx6 + 2] = fArr[srcIdx3 + 2];

      eArr[dstIdx6 + 3] = bArr[srcIdx3];
      eArr[dstIdx6 + 4] = bArr[srcIdx3 + 1];
      eArr[dstIdx6 + 5] = bArr[srcIdx3 + 2];
    }
    this.edgePos.needsUpdate = true;
    this.edgeMesh.geometry.computeVertexNormals();
  }

  public dispose(): void {
    this.frontMesh.geometry.dispose();
    this.frontMesh.material.dispose();
    this.backMesh.geometry.dispose();
    this.backMesh.material.dispose();
    this.edgeMesh.geometry.dispose();
    this.edgeMesh.material.dispose();
  }
}
