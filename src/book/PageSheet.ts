import * as THREE from 'three';

/**
 * High-Subdivision Deformable Double-Sided Page / Hardcover Sheet (64 × 40 segments)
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
  private readonly edgeMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | null = null;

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
  private readonly edgePos: THREE.BufferAttribute | null = null;
  private readonly perimeterIndices: number[] = [];

  private lastTurn = -1;
  private lastVel = -999;
  private lastPeel = -999;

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
      metalness: this.isCover ? 0.06 : 0.01,
      side: THREE.FrontSide,
    });

    const backMat = new THREE.MeshStandardMaterial({
      map: opts.backTexture,
      roughness: this.isCover ? 0.74 : roughness,
      metalness: 0.01,
      side: THREE.FrontSide,
    });

    this.frontMesh = new THREE.Mesh(frontGeo, frontMat);
    this.backMesh = new THREE.Mesh(backGeo, backMat);
    this.frontMesh.castShadow = true;
    this.frontMesh.receiveShadow = true;
    this.backMesh.castShadow = true;
    this.backMesh.receiveShadow = true;

    this.group.add(this.frontMesh, this.backMesh);

    // Solid rim band around hardcover boards so cover thickness reads cleanly in 3D
    if (this.isCover) {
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
        color: opts.edgeColor ?? 0x0b0b0d,
        roughness: 0.8,
        metalness: 0.08,
        side: THREE.DoubleSide,
      });

      this.edgeMesh = new THREE.Mesh(edgeGeo, edgeMat);
      this.edgeMesh.castShadow = true;
      this.edgeMesh.receiveShadow = true;
      this.group.add(this.edgeMesh);
    }

    this.update(0, 0, 0, true);
  }

  public setTextures(front: THREE.Texture, back: THREE.Texture): void {
    this.frontMesh.material.map = front;
    this.backMesh.material.map = back;
    this.frontMesh.material.needsUpdate = true;
    this.backMesh.material.needsUpdate = true;
  }

  public update(turnProgress: number, velocity = 0, peelBias = 0, force = false): void {
    const t = clamp(turnProgress, 0, 1);
    const vel = clamp(velocity, -2.2, 2.2);

    if (
      !force &&
      Math.abs(t - this.lastTurn) < 0.00015 &&
      Math.abs(vel - this.lastVel) < 0.002 &&
      Math.abs(peelBias - this.lastPeel) < 0.002
    ) {
      return;
    }

    this.lastTurn = t;
    this.lastVel = vel;
    this.lastPeel = peelBias;

    const thetaBase = t * Math.PI;
    const curl = Math.sin(thetaBase);
    const cols = this.segX + 1;
    const rows = this.segZ + 1;
    const total = cols * rows;

    const fArr = this.frontPos.array as Float32Array;
    const bArr = this.backPos.array as Float32Array;

    for (let i = 0; i < total; i++) {
      const u = this.restU[i];
      const v = this.restV[i];
      const r = this.restR[i];
      const z0 = this.restZ[i];

      let xMid: number;
      let yMid: number;
      let nx: number;
      let ny: number;

      if (this.isCover) {
        // Rigid architectural hardcover board with subtle 0.04 hinge flex
        const theta = clamp(thetaBase - curl * u * 0.035, 0, Math.PI);
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        xMid = r * cosT;
        yMid = Math.max(0, r * sinT);
        nx = -sinT;
        ny = cosT;
      } else {
        // Organic S-curve paper flex + diagonal corner wave + resting spine-rise gutter
        const cornerWave = (v - 0.5) * peelBias * 0.24 + (1 - v) * 0.045;
        const lagAngle =
          curl *
          (Math.sin(u * Math.PI) * 0.22 - u * u * 0.14 - vel * u * 0.09 + cornerWave * u);

        const theta = clamp(thetaBase + lagAngle, 0.0005 * curl, Math.PI - 0.0005 * curl);
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);

        // Spec S-curve paper arch + resting gutter rise near center spine
        const paperArch =
          (Math.sin(u * Math.PI) * 0.65 - u * u * 0.22) * curl +
          vel * Math.sin(u * Math.PI) * 0.06 * curl;
        const restGutter = Math.sin(u * Math.PI * 0.85) * 0.06 * (1 - curl);

        xMid = r * cosT - sinT * paperArch * 0.18;
        const rawY = r * sinT + paperArch * 0.62 + restGutter;
        yMid = Math.max(restGutter * 0.35, rawY);

        nx = -sinT;
        ny = cosT;
      }

      const i3 = i * 3;
      fArr[i3] = xMid + nx * this.halfThick;
      fArr[i3 + 1] = yMid + ny * this.halfThick;
      fArr[i3 + 2] = z0;

      bArr[i3] = xMid - nx * this.halfThick;
      bArr[i3 + 1] = yMid - ny * this.halfThick;
      bArr[i3 + 2] = z0;
    }

    this.frontPos.needsUpdate = true;
    this.backPos.needsUpdate = true;
    this.frontMesh.geometry.computeVertexNormals();
    this.backMesh.geometry.computeVertexNormals();

    if (this.edgeMesh && this.edgePos) {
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
  }

  public dispose(): void {
    this.frontMesh.geometry.dispose();
    this.frontMesh.material.dispose();
    this.backMesh.geometry.dispose();
    this.backMesh.material.dispose();
    if (this.edgeMesh) {
      this.edgeMesh.geometry.dispose();
      this.edgeMesh.material.dispose();
    }
  }
}
