import * as THREE from 'three';
import type { PortfolioProject } from '../sections/ServicesStack';

/**
 * High-DPI Procedural + Project-Screenshot Spread Renderers
 *
 * Desktop resolution: 2048 × 1440 (1.422:1 architectural monograph aspect)
 * Coarse/mobile resolution: 1366 × 960 (prevents mobile WebGL VRAM exhaustion while staying crisp)
 *
 * Physical Page Mapping across the Hardcover Book:
 * - Front Cover Outer  : Obsidian matte cover + centered crisp white DEPLOY/@deploystudio mark
 * - Front Cover Inner  : Spread 1 Left  — "Contents" (clickable 01..05 index + subProgress highlight)
 * - Sheet 0 Front      : Spread 1 Right — "RECIPE FOR LIGHTING" (obsidian studio rim light + hero plate)
 * - Sheet 0 Back       : Spread 2 Left  — "See Beyond What’s Unclear" (deep cosmic nebula + architecture)
 * - Sheet 1 Front      : Spread 2 Right — "A New Era of Visual Intelligence" (cobalt/cyan iris HUD scanner)
 * - Sheet 1 Back       : Spread 3 Left  — "A PIECE OF ART. A PIECE OF ENGINEERING." (isometric module + callouts)
 * - Sheet 2 Front      : Spread 3 Right — 2-step morph: "All buttons you love are now alive" -> "Customize everything..." + 3x3 LED deck
 * - Sheet 2 Back       : Spread 4 Left  — "Web3-less cloud storage" (daylight #F4F5F8 + electric-blue box + wireframe expand)
 * - Sheet 3 Front      : Spread 4 Right — "New Features. Zero Friction." (dark glassmorphic storage & vault cards)
 * - Sheet 3 Back       : Spread 5A Left — "Every layer tells a story" (aerial topographic contours + production plate)
 * - Sheet 4 Front      : Spread 5A Right— "Enter New Places Without Starting Over" (warm sandstone monolith + live plate)
 * - Sheet 4 Back       : Spread 5B Left — "Everything Ready · Before You Land" (complete screen contact sheet + specs)
 * - Sheet 5 Front      : Spread 5B Right— "HYPER ZERO" (full-bleed white monumental Swiss closing sheet)
 * - Sheet 5 Back       : Final Endpaper Left (@deploystudio colophon)
 * - Back Cover Inner   : Final Endpaper Right (matte obsidian / warm endpaper)
 * - Back Cover Outer   : Matte obsidian back cover (faces up when book closes at progress = 1!)
 */

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};

export interface BookTextureSet {
  frontCoverOuter: THREE.CanvasTexture;
  frontCoverInner: THREE.CanvasTexture;
  sheets: Array<{
    front: THREE.CanvasTexture;
    back: THREE.CanvasTexture;
  }>;
  backCoverInner: THREE.CanvasTexture;
  backCoverOuter: THREE.CanvasTexture;
  updateDynamicSpreads: (subProgress: [number, number, number, number, number, number], activeStage: number) => void;
  setProject: (project: PortfolioProject) => void;
  dispose: () => void;
}

interface PageSurface {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  lastSub: number;
}

const SANS = "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
const MONO = "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace";

function wrapParagraph(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 6
): number {
  const words = text.split(/\s+/);
  let line = '';
  let curY = y;
  let lines = 0;

  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      lines++;
      if (lines >= maxLines) {
        ctx.fillText(line.replace(/[.,;:\s]+$/, '') + '…', x, curY);
        return curY + lineHeight;
      }
      ctx.fillText(line, x, curY);
      line = words[i];
      curY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, curY);
    curY += lineHeight;
  }
  return curY;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawScreenImageContained(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | undefined,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  frameBg = '#090B10'
) {
  ctx.save();
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.fillStyle = frameBg;
  ctx.fill();
  ctx.clip();

  if (img && img.complete && img.naturalWidth > 0) {
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const scale = Math.max(w / iw, h / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = x + (w - dw) * 0.5;
    const dy = y;
    ctx.drawImage(img, dx, dy, dw, dh);
  } else {
    // Sleek procedural placeholder skeleton while image decodes
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, '#0f172a');
    g.addColorStop(1, '#090d16');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
}

function drawPageGrainAndGutter(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  side: 'left' | 'right',
  isDark: boolean
) {
  // Realistic spine crease ambient occlusion shadow along inner margin
  const gutterW = W * 0.085;
  const gx0 = side === 'left' ? W - gutterW : 0;
  const gx1 = side === 'left' ? W : gutterW;
  const grad = ctx.createLinearGradient(gx0, 0, gx1, 0);
  if (side === 'left') {
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.72, isDark ? 'rgba(0,0,0,0.22)' : 'rgba(12,12,18,0.06)');
    grad.addColorStop(1, isDark ? 'rgba(0,0,0,0.58)' : 'rgba(12,12,18,0.22)');
  } else {
    grad.addColorStop(0, isDark ? 'rgba(0,0,0,0.58)' : 'rgba(12,12,18,0.22)');
    grad.addColorStop(0.28, isDark ? 'rgba(0,0,0,0.22)' : 'rgba(12,12,18,0.06)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(gx0, 0, gutterW, H);

  // Outer page edge subtle paper bevel highlight
  ctx.fillStyle = isDark ? 'rgba(255,255,255,0.045)' : 'rgba(255,255,255,0.65)';
  if (side === 'left') ctx.fillRect(0, 0, 3, H);
  else ctx.fillRect(W - 3, 0, 3, H);
}

function drawBrandEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string,
  accentColor = '#22C1EC'
) {
  ctx.save();
  ctx.translate(cx, cy);
  // Crisp geometric D + upward launch vector emblem
  ctx.strokeStyle = color;
  ctx.lineWidth = size * 0.13;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const r = size * 0.46;
  ctx.beginPath();
  ctx.moveTo(-r * 0.72, -r);
  ctx.lineTo(-r * 0.05, -r);
  ctx.arc(-r * 0.05, 0, r, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.lineTo(-r * 0.72, r);
  ctx.closePath();
  ctx.stroke();

  // Diagonal arrow launch cut
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = size * 0.14;
  ctx.beginPath();
  ctx.moveTo(-r * 0.45, r * 0.45);
  ctx.lineTo(r * 0.78, -r * 0.78);
  ctx.moveTo(r * 0.22, -r * 0.78);
  ctx.lineTo(r * 0.78, -r * 0.78);
  ctx.lineTo(r * 0.78, -r * 0.22);
  ctx.stroke();
  ctx.restore();
}

export function createBookTextureSet(
  initialProject: PortfolioProject,
  maxAnisotropy: number,
  onAsyncImageReady?: () => void
): BookTextureSet {
  const isCoarse = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
  const W = isCoarse ? 1366 : 2048;
  const H = isCoarse ? 960 : 1440;
  const S = W / 2048; // Unified scale factor relative to 2048x1440 master coordinate space
  const aniso = Math.min(16, Math.max(1, maxAnisotropy));

  const makeSurface = (): PageSurface => {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = aniso;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = true;
    return { canvas, ctx, texture, lastSub: -999 };
  };

  const frontCoverOuter = makeSurface();
  const frontCoverInner = makeSurface();
  const sheetSurfaces = Array.from({ length: 6 }, () => ({
    front: makeSurface(),
    back: makeSurface(),
  }));
  const backCoverInner = makeSurface();
  const backCoverOuter = makeSurface();

  let project = initialProject;
  const imageCache = new Map<string, HTMLImageElement>();

  // Deterministic starfield points for Spread 2 Left
  const stars = Array.from({ length: 190 }, (_, i) => ({
    x: ((i * 7919 + 104729) % 10000) / 10000,
    y: ((i * 6271 + 54881) % 10000) / 10000,
    r: 0.7 + ((i * 31) % 24) * 0.08,
    a: 0.18 + ((i * 17) % 75) * 0.01,
  }));

  const getImg = (src: string | undefined): HTMLImageElement | undefined => {
    if (!src) return undefined;
    let img = imageCache.get(src);
    if (!img) {
      img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        invalidateAll();
        onAsyncImageReady?.();
      };
      img.src = src;
      imageCache.set(src, img);
    }
    return img;
  };

  // =========================================================================
  // COVER RENDERERS (Obsidian #0B0B0D Linen + Centered White @deploystudio Mark)
  // =========================================================================
  const drawCoverOuter = (surf: PageSurface, isBackCover: boolean) => {
    const { ctx } = surf;
    ctx.save();
    ctx.scale(S, S);

    // Matte obsidian-black linen base
    ctx.fillStyle = '#0B0B0D';
    ctx.fillRect(0, 0, 2048, 1440);

    // Subtle woven book-cloth micro-texture lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.016)';
    ctx.lineWidth = 1;
    for (let y = 0; y < 1440; y += 6) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(2048, y);
      ctx.stroke();
    }
    for (let x = 0; x < 2048; x += 8) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 1440);
      ctx.stroke();
    }

    // Subtle debossed blind-frame border
    roundRectPath(ctx, 84, 78, 2048 - 168, 1440 - 156, 18);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.065)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Spine hinge groove shadow (left side on front cover, right side on back cover when closed)
    const grooveX = isBackCover ? 2048 - 76 : 56;
    const gGrad = ctx.createLinearGradient(grooveX - 18, 0, grooveX + 18, 0);
    gGrad.addColorStop(0, 'rgba(0,0,0,0)');
    gGrad.addColorStop(0.5, 'rgba(0,0,0,0.68)');
    gGrad.addColorStop(1, 'rgba(255,255,255,0.05)');
    ctx.fillStyle = gGrad;
    ctx.fillRect(grooveX - 18, 0, 36, 1440);

    // Centered crisp white horizontal emblem + wordmark
    const centerY = 690;
    drawBrandEmblem(ctx, 835, centerY, 54, '#FAFAFA', '#22C1EC');

    ctx.fillStyle = '#FAFAFA';
    ctx.font = `600 46px ${SANS}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText('@deploystudio', 884, centerY + 2);

    // Whisper-quiet edition stamp below center lockup
    ctx.fillStyle = 'rgba(250, 250, 250, 0.42)';
    ctx.font = `500 20px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText(
      isBackCover
        ? 'WE BUILD, YOU LEAD  ·  100% CODE OWNERSHIP'
        : `${project.tabNum}  ·  ${project.tabTitle.toUpperCase()}`,
      1024,
      centerY + 76
    );

    ctx.fillStyle = 'rgba(250, 250, 250, 0.22)';
    ctx.font = `500 17px ${MONO}`;
    ctx.fillText('ARCHITECTURAL SOFTWARE MONOGRAPH  ·  2026', 1024, 1308);

    ctx.restore();
    surf.texture.needsUpdate = true;
  };

  // =========================================================================
  // SPREAD 1 LEFT: TABLE OF CONTENTS (Warm Alabaster #F5F5F7)
  // =========================================================================
  const drawSpread1Left = (surf: PageSurface, sub: number) => {
    const { ctx } = surf;
    ctx.save();
    ctx.scale(S, S);

    ctx.fillStyle = '#F5F5F7';
    ctx.fillRect(0, 0, 2048, 1440);

    // Top studio running header
    ctx.fillStyle = '#71717A';
    ctx.font = `500 21px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`MONOGRAPH ${project.tabNum}  —  ${project.tabTitle.toUpperCase()}`, 136, 128);

    ctx.fillStyle = '#A1A1AA';
    ctx.textAlign = 'right';
    ctx.fillText('INDEX  /  01—05', 1900, 128);

    // Minimalist "Contents" headline
    ctx.fillStyle = '#0A0A0C';
    ctx.textAlign = 'left';
    ctx.font = `600 92px ${SANS}`;
    ctx.fillText('Contents', 132, 268);

    ctx.fillStyle = '#52525B';
    ctx.font = `400 27px ${SANS}`;
    ctx.fillText('Click any chapter row to flip directly to that spread.', 136, 326);

    const chapters = [
      { num: '01', title: 'Overview & Lighting Recipe', sub: `${project.tabTitle} · Hero Architecture`, page: '02' },
      { num: '02', title: 'Visual & AI Intelligence', sub: 'Telemetry Scanner & Core Thesis', page: '04' },
      { num: '03', title: 'Art & Precision Engineering', sub: 'Subsystems & Interactive 3×3 Control Deck', page: '06' },
      { num: '04', title: 'Zero-Friction Cloud Stack', sub: 'Modular Vaults & Production Workflow', page: '08' },
      { num: '05', title: 'Spatial Plates & Hyper Zero', sub: `All ${project.screens.length} Production Screens`, page: '10' },
    ];

    const startY = 408;
    const rowH = 166;
    const activeFloat = sub * 4; // Smoothly glides highlight down 0 -> 4 during Phase A scroll

    // Sliding highlight pill driven by intra-spread scroll
    const pillY = startY + activeFloat * rowH + 14;
    roundRectPath(ctx, 116, pillY, 1796, rowH - 22, 18);
    ctx.fillStyle = 'rgba(37, 99, 235, 0.075)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(37, 99, 235, 0.28)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Left active indicator bar
    roundRectPath(ctx, 116, pillY + 22, 6, rowH - 66, 3);
    ctx.fillStyle = '#2563EB';
    ctx.fill();

    chapters.forEach((ch, idx) => {
      const y = startY + idx * rowH;
      const dist = Math.abs(activeFloat - idx);
      const emphasis = clamp01(1 - dist);

      // Top hairline rule
      ctx.strokeStyle = 'rgba(10, 10, 12, 0.11)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(132, y);
      ctx.lineTo(1900, y);
      ctx.stroke();

      // Chapter number
      ctx.fillStyle = emphasis > 0.45 ? '#2563EB' : '#71717A';
      ctx.font = `600 28px ${MONO}`;
      ctx.textAlign = 'left';
      ctx.fillText(ch.num, 152, y + 74);

      // Chapter title + subtitle
      const shiftX = emphasis * 14;
      ctx.fillStyle = '#0A0A0C';
      ctx.font = `${emphasis > 0.45 ? 600 : 500} 38px ${SANS}`;
      ctx.fillText(ch.title, 250 + shiftX, y + 68);

      ctx.fillStyle = '#6E6E77';
      ctx.font = `400 24px ${SANS}`;
      ctx.fillText(ch.sub, 250 + shiftX, y + 112);

      // Right page folio + arrow
      ctx.fillStyle = emphasis > 0.45 ? '#0A0A0C' : '#A1A1AA';
      ctx.font = `500 25px ${MONO}`;
      ctx.textAlign = 'right';
      ctx.fillText(`P. ${ch.page}  ↗`, 1876, y + 78);
    });

    // Bottom hairline + studio footer
    ctx.strokeStyle = 'rgba(10, 10, 12, 0.11)';
    ctx.beginPath();
    ctx.moveTo(132, startY + 5 * rowH);
    ctx.lineTo(1900, startY + 5 * rowH);
    ctx.stroke();

    ctx.fillStyle = '#71717A';
    ctx.font = `500 20px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText('DEPLOY SOFTWARE ENGINEERING  ·  WE BUILD, YOU LEAD', 136, 1346);
    ctx.textAlign = 'right';
    ctx.fillText('01', 1896, 1346);

    drawPageGrainAndGutter(ctx, 2048, 1440, 'left', false);
    ctx.restore();
    surf.texture.needsUpdate = true;
  };

  // =========================================================================
  // SPREAD 1 RIGHT: "RECIPE FOR LIGHTING" (Obsidian #0A0A0C + Warm Amber Rim)
  // =========================================================================
  const drawSpread1Right = (surf: PageSurface, sub: number) => {
    const { ctx } = surf;
    ctx.save();
    ctx.scale(S, S);

    ctx.fillStyle = '#0A0A0C';
    ctx.fillRect(0, 0, 2048, 1440);

    // Warm amber-orange volumetric studio rim bloom (parallax shifts with subProgress!)
    const bloomX = lerp(1360, 1520, sub);
    const bloomY = lerp(760, 640, sub);
    const amber = ctx.createRadialGradient(bloomX, bloomY, 40, bloomX, bloomY, 820);
    amber.addColorStop(0, 'rgba(255, 148, 46, 0.46)');
    amber.addColorStop(0.36, 'rgba(234, 88, 12, 0.22)');
    amber.addColorStop(0.72, 'rgba(124, 45, 18, 0.08)');
    amber.addColorStop(1, 'rgba(10, 10, 12, 0)');
    ctx.fillStyle = amber;
    ctx.fillRect(0, 0, 2048, 1440);

    // Top metadata row
    ctx.fillStyle = '#F59E0B';
    ctx.font = `600 21px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText(`01  ·  ${project.statusPill}`, 144, 128);

    ctx.fillStyle = 'rgba(250, 250, 250, 0.48)';
    ctx.textAlign = 'right';
    ctx.fillText('STUDIO SPEC  ·  5600K / AMBER RIM', 1904, 128);

    // Editorial title "RECIPE FOR LIGHTING" + project headline
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FAFAFA';
    ctx.font = `700 68px ${SANS}`;
    ctx.fillText('RECIPE FOR LIGHTING', 144, 244);

    ctx.fillStyle = 'rgba(250, 250, 250, 0.78)';
    ctx.font = `400 28px ${SANS}`;
    wrapParagraph(ctx, project.summary, 144, 306, 1180, 40, 3);

    // Technical KPI metadata strip on right
    project.metrics.slice(0, 4).forEach((m, i) => {
      const mx = 1410 + (i % 2) * 255;
      const my = 216 + Math.floor(i / 2) * 104;
      ctx.fillStyle = '#FAFAFA';
      ctx.font = `700 38px ${SANS}`;
      ctx.fillText(m.value, mx, my);
      ctx.fillStyle = 'rgba(250, 250, 250, 0.48)';
      ctx.font = `500 18px ${MONO}`;
      ctx.fillText(m.label.toUpperCase().slice(0, 18), mx, my + 28);
    });

    // Moody studio dark glass hardware bezel framing the hero screen with glowing amber rim
    const frameX = 144;
    const frameY = lerp(476, 456, sub);
    const frameW = 1760;
    const frameH = 790;

    ctx.save();
    ctx.shadowColor = 'rgba(249, 115, 22, 0.36)';
    ctx.shadowBlur = 55;
    roundRectPath(ctx, frameX - 6, frameY - 6, frameW + 12, frameH + 12, 28);
    const rimGrad = ctx.createLinearGradient(frameX, frameY, frameX + frameW, frameY + frameH);
    rimGrad.addColorStop(0, 'rgba(255, 255, 255, 0.18)');
    rimGrad.addColorStop(0.5, 'rgba(251, 146, 60, 0.55)');
    rimGrad.addColorStop(1, 'rgba(234, 88, 12, 0.85)');
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.restore();

    const heroImg = getImg(project.screens[0]?.src);
    drawScreenImageContained(ctx, heroImg, frameX, frameY, frameW, frameH, 24, '#07080B');

    // Specular diagonal glass reflection across the dark hardware plate
    const sheenX = lerp(-260, 420, sub);
    const sheen = ctx.createLinearGradient(frameX + sheenX, frameY, frameX + sheenX + 680, frameY + frameH);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.5, 'rgba(255, 210, 160, 0.08)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.save();
    roundRectPath(ctx, frameX, frameY, frameW, frameH, 24);
    ctx.clip();
    ctx.fillStyle = sheen;
    ctx.fillRect(frameX, frameY, frameW, frameH);
    ctx.restore();

    // Bottom caption
    ctx.fillStyle = 'rgba(250, 250, 250, 0.52)';
    ctx.font = `500 20px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText(
      `PLATE 01  ·  ${(project.screens[0]?.label || project.tabTitle).toUpperCase()}`,
      144,
      1346
    );
    ctx.textAlign = 'right';
    ctx.fillText('02', 1904, 1346);

    drawPageGrainAndGutter(ctx, 2048, 1440, 'right', true);
    ctx.restore();
    surf.texture.needsUpdate = true;
  };

  // =========================================================================
  // SPREAD 2 LEFT: "See Beyond What’s Unclear" (Deep Cosmic Starfield)
  // =========================================================================
  const drawSpread2Left = (surf: PageSurface, sub: number) => {
    const { ctx } = surf;
    ctx.save();
    ctx.scale(S, S);

    ctx.fillStyle = '#05060B';
    ctx.fillRect(0, 0, 2048, 1440);

    // Deep cosmic sapphire/indigo nebula clouds
    const neb = ctx.createRadialGradient(640, 560, 30, 740, 620, 920);
    neb.addColorStop(0, 'rgba(37, 99, 235, 0.24)');
    neb.addColorStop(0.45, 'rgba(6, 182, 212, 0.09)');
    neb.addColorStop(1, 'rgba(5, 6, 11, 0)');
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, 2048, 1440);

    // Crisp starfield with subtle scroll twinkle/drift
    for (const st of stars) {
      const sx = st.x * 2048;
      const sy = ((st.y * 1440 - sub * 36 + 1440) % 1440);
      ctx.fillStyle = `rgba(226, 242, 255, ${st.a})`;
      ctx.beginPath();
      ctx.arc(sx, sy, st.r * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#38BDF8';
    ctx.font = `600 21px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText('02  ·  PERCEPTION & ARCHITECTURE', 136, 128);

    // Crisp white headline "See Beyond What’s Unclear"
    ctx.fillStyle = '#FAFAFA';
    ctx.font = `600 84px ${SANS}`;
    ctx.fillText('See Beyond', 136, 258);
    ctx.fillStyle = '#93C5FD';
    ctx.fillText('What’s Unclear', 136, 352);

    // Secondary screen preview floating cleanly in cosmic space
    const scr1 = project.screens[1] ?? project.screens[0];
    const cardY = lerp(430, 408, sub);
    drawScreenImageContained(ctx, getImg(scr1?.src), 136, cardY, 1740, 660, 22, '#080B14');
    roundRectPath(ctx, 136, cardY, 1740, 660, 22);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Bottom-left technical caption
    ctx.fillStyle = 'rgba(250, 250, 250, 0.85)';
    ctx.font = `500 26px ${SANS}`;
    wrapParagraph(
      ctx,
      `AI-driven perception engine & operational clarity — ${project.challenge}`,
      136,
      1156,
      1680,
      38,
      3
    );

    ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
    ctx.font = `500 20px ${MONO}`;
    ctx.fillText(`PLATE 02  ·  ${(scr1?.label || '').toUpperCase()}`, 136, 1346);
    ctx.textAlign = 'right';
    ctx.fillText('03', 1896, 1346);

    drawPageGrainAndGutter(ctx, 2048, 1440, 'left', true);
    ctx.restore();
    surf.texture.needsUpdate = true;
  };

  // =========================================================================
  // SPREAD 2 RIGHT: Biometric Iris / Optical HUD Scanner (#050609)
  // =========================================================================
  const drawSpread2Right = (surf: PageSurface, sub: number) => {
    const { ctx } = surf;
    ctx.save();
    ctx.scale(S, S);

    ctx.fillStyle = '#050609';
    ctx.fillRect(0, 0, 2048, 1440);

    const cx = 1040;
    const cy = 690;

    // Radial cobalt/cyan optical glow
    const glow = ctx.createRadialGradient(cx, cy, 30, cx, cy, 620);
    glow.addColorStop(0, 'rgba(6, 182, 212, 0.36)');
    glow.addColorStop(0.42, 'rgba(37, 99, 235, 0.26)');
    glow.addColorStop(1, 'rgba(5, 6, 9, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 2048, 1440);

    // Top label "A New Era of Visual Intelligence"
    ctx.fillStyle = '#06B6D4';
    ctx.font = `600 21px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText('OPTICAL TELEMETRY  ·  LIVE SCAN', 144, 128);

    ctx.fillStyle = '#FAFAFA';
    ctx.font = `600 46px ${SANS}`;
    ctx.fillText('A New Era of Visual Intelligence', 144, 198);

    // Biometric Iris Fibers
    const baseIrisR = lerp(230, 268, sub);
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 120; i++) {
      const a = (i / 120) * Math.PI * 2 + sub * 0.28;
      const rIn = 86 + (i % 3) * 8;
      const rOut = baseIrisR - (i % 5) * 11;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(37, 99, 235, 0.62)' : 'rgba(6, 182, 212, 0.72)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
      ctx.lineTo(Math.cos(a) * rOut, Math.sin(a) * rOut);
      ctx.stroke();
    }

    // Deep pupil core + specular catchlight
    ctx.fillStyle = '#030407';
    ctx.beginPath();
    ctx.arc(0, 0, 84, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(-26, -26, 14, 0, Math.PI * 2);
    ctx.fill();

    // Expanding concentric HUD reticle rings (driven by subProgress!)
    const ringRadii = [
      baseIrisR + 34,
      baseIrisR + lerp(68, 128, sub),
      baseIrisR + lerp(112, 218, sub),
    ];
    ringRadii.forEach((rr, rIdx) => {
      ctx.strokeStyle = rIdx === 1 ? 'rgba(6, 182, 212, 0.65)' : 'rgba(37, 99, 235, 0.42)';
      ctx.lineWidth = rIdx === 1 ? 2.2 : 1.5;
      ctx.setLineDash(rIdx === 2 ? [10, 14] : []);
      ctx.beginPath();
      ctx.arc(0, 0, rr, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.setLineDash([]);

    // Degree tick marks around outer HUD ring
    const outerR = ringRadii[2] + 18;
    for (let t = 0; t < 36; t++) {
      const ang = (t / 36) * Math.PI * 2 - sub * 0.4;
      const len = t % 3 === 0 ? 16 : 8;
      ctx.strokeStyle = 'rgba(148, 226, 255, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * outerR, Math.sin(ang) * outerR);
      ctx.lineTo(Math.cos(ang) * (outerR + len), Math.sin(ang) * (outerR + len));
      ctx.stroke();
    }
    ctx.restore();

    // Sweeping cyan telemetry scanline across the biometric iris
    const scanY = lerp(310, 1070, sub);
    const scanGrad = ctx.createLinearGradient(340, scanY - 40, 340, scanY + 6);
    scanGrad.addColorStop(0, 'rgba(6, 182, 212, 0)');
    scanGrad.addColorStop(1, 'rgba(6, 182, 212, 0.24)');
    ctx.fillStyle = scanGrad;
    ctx.fillRect(360, scanY - 40, 1360, 46);
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(360, scanY);
    ctx.lineTo(1720, scanY);
    ctx.stroke();

    // Floating optical data nodes revealed as subProgress advances
    const nodeAlpha = smooth(sub * 1.35);
    const nodes = [
      { x: 210, y: 410, k: 'CORE', v: project.stack[0] || 'Real-Time' },
      { x: 1560, y: 390, k: 'ENGINE', v: project.stack[1] || 'TypeScript' },
      { x: 210, y: 980, k: 'SECURITY', v: project.stack[2] || 'Role Auth' },
      { x: 1560, y: 990, k: 'STATUS', v: project.metrics[0]?.value || 'LIVE' },
    ];
    ctx.save();
    ctx.globalAlpha = 0.25 + 0.75 * nodeAlpha;
    nodes.forEach((nd) => {
      roundRectPath(ctx, nd.x, nd.y, 310, 96, 14);
      ctx.fillStyle = 'rgba(12, 18, 32, 0.85)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(6, 182, 212, 0.42)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = '#06B6D4';
      ctx.font = `600 17px ${MONO}`;
      ctx.textAlign = 'left';
      ctx.fillText(nd.k, nd.x + 22, nd.y + 34);
      ctx.fillStyle = '#FAFAFA';
      ctx.font = `600 25px ${SANS}`;
      ctx.fillText(nd.v.slice(0, 20), nd.x + 22, nd.y + 70);
    });
    ctx.restore();

    ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.font = `500 20px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText('IRIS TELEMETRY  ·  PRECISION DIAGNOSTICS', 144, 1346);
    ctx.textAlign = 'right';
    ctx.fillText('04', 1904, 1346);

    drawPageGrainAndGutter(ctx, 2048, 1440, 'right', true);
    ctx.restore();
    surf.texture.needsUpdate = true;
  };

  // =========================================================================
  // SPREAD 3 LEFT: "A PIECE OF ART. A PIECE OF ENGINEERING." (#111114)
  // =========================================================================
  const drawSpread3Left = (surf: PageSurface, sub: number) => {
    const { ctx } = surf;
    ctx.save();
    ctx.scale(S, S);

    ctx.fillStyle = '#111114';
    ctx.fillRect(0, 0, 2048, 1440);

    // Subtle engineering dot-matrix grid
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    for (let gx = 140; gx < 1920; gx += 56) {
      for (let gy = 300; gy < 1260; gy += 56) {
        ctx.fillRect(gx, gy, 2, 2);
      }
    }

    ctx.fillStyle = '#60A5FA';
    ctx.font = `600 21px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText('03  ·  MODULAR ARCHITECTURE', 136, 126);

    ctx.fillStyle = '#FAFAFA';
    ctx.font = `700 58px ${SANS}`;
    ctx.fillText('A PIECE OF ART.', 136, 212);
    ctx.fillStyle = '#93C5FD';
    ctx.fillText('A PIECE OF ENGINEERING.', 136, 282);

    // Center Isometric 3D Hardware / Architecture Module Stack
    const cx = 1020;
    const cy = 770;
    const layers = [
      { dy: 130, col: '#181A22', rim: 'rgba(255,255,255,0.16)', h: 42 },
      { dy: 20, col: '#132038', rim: 'rgba(37,99,235,0.65)', h: 36 },
      { dy: -95, col: '#0D1320', rim: 'rgba(34,193,236,0.85)', h: 30 },
    ];

    const spreadLift = sub * 28;
    layers.forEach((ly, idx) => {
      const yOff = cy + ly.dy + (1 - idx) * spreadLift;
      const rx = 370;
      const ry = 185;

      // Extruded side walls
      ctx.beginPath();
      ctx.moveTo(cx - rx, yOff);
      ctx.lineTo(cx, yOff + ry);
      ctx.lineTo(cx + rx, yOff);
      ctx.lineTo(cx + rx, yOff + ly.h);
      ctx.lineTo(cx, yOff + ry + ly.h);
      ctx.lineTo(cx - rx, yOff + ly.h);
      ctx.closePath();
      ctx.fillStyle = '#0A0C12';
      ctx.fill();
      ctx.strokeStyle = ly.rim;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Top diamond face
      ctx.beginPath();
      ctx.moveTo(cx, yOff - ry);
      ctx.lineTo(cx + rx, yOff);
      ctx.lineTo(cx, yOff + ry);
      ctx.lineTo(cx - rx, yOff);
      ctx.closePath();
      ctx.fillStyle = ly.col;
      ctx.fill();
      ctx.strokeStyle = ly.rim;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Glowing core chip on top module
      if (idx === 2) {
        ctx.beginPath();
        ctx.moveTo(cx, yOff - 76);
        ctx.lineTo(cx + 150, yOff);
        ctx.lineTo(cx, yOff + 76);
        ctx.lineTo(cx - 150, yOff);
        ctx.closePath();
        ctx.fillStyle = 'rgba(37, 99, 235, 0.35)';
        ctx.fill();
        ctx.strokeStyle = '#38BDF8';
        ctx.stroke();
      }
    });

    // Vector Callout Lines (`strokeDashoffset` trace animation driven by `sub`)
    const drawP = smooth(sub * 1.25);
    const feats = project.features.slice(0, 4);
    const calloutAnchors = [
      { sx: cx - 190, sy: cy - 115, mx: 520, my: 440, ex: 140, align: 'left' as const },
      { sx: cx + 190, sy: cy - 95, mx: 1510, my: 440, ex: 1890, align: 'right' as const },
      { sx: cx - 220, sy: cy + 95, mx: 510, my: 1080, ex: 140, align: 'left' as const },
      { sx: cx + 220, sy: cy + 115, mx: 1520, my: 1080, ex: 1890, align: 'right' as const },
    ];

    feats.forEach((ft, i) => {
      const a = calloutAnchors[i];
      if (!a) return;
      ctx.save();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([700]);
      ctx.lineDashOffset = (1 - drawP) * 700;
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(a.mx, a.my);
      ctx.lineTo(a.ex, a.my);
      ctx.stroke();
      ctx.setLineDash([]);

      // Origin node dot
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(a.sx, a.sy, 6, 0, Math.PI * 2);
      ctx.fill();

      // Feature label fades in as callout line reaches outer margin
      ctx.globalAlpha = 0.2 + 0.8 * drawP;
      ctx.textAlign = a.align;
      ctx.fillStyle = '#FAFAFA';
      ctx.font = `600 26px ${SANS}`;
      ctx.fillText(ft.title.slice(0, 30), a.ex, a.my - 14);
      ctx.fillStyle = 'rgba(250,250,250,0.58)';
      ctx.font = `400 20px ${SANS}`;
      ctx.fillText(ft.detail.slice(0, 44) + (ft.detail.length > 44 ? '…' : ''), a.ex, a.my + 26);
      ctx.restore();
    });

    ctx.fillStyle = 'rgba(250, 250, 250, 0.45)';
    ctx.font = `500 20px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText('ISOMETRIC SUBSYSTEM SCHEMATIC', 136, 1346);
    ctx.textAlign = 'right';
    ctx.fillText('05', 1896, 1346);

    drawPageGrainAndGutter(ctx, 2048, 1440, 'left', true);
    ctx.restore();
    surf.texture.needsUpdate = true;
  };

  // =========================================================================
  // SPREAD 3 RIGHT: 2-Step Morph 3×3 Illuminated Tactile Control Deck (#111114)
  // =========================================================================
  const drawSpread3Right = (surf: PageSurface, sub: number) => {
    const { ctx } = surf;
    ctx.save();
    ctx.scale(S, S);

    ctx.fillStyle = '#111114';
    ctx.fillRect(0, 0, 2048, 1440);

    const morph = smooth((sub - 0.15) / 0.7);

    ctx.fillStyle = '#2563EB';
    ctx.font = `600 21px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText('TACTILE CONTROL DECK  ·  9 LIVE MODULES', 144, 126);

    // 2-Step Headline Cross-Morph
    ctx.save();
    ctx.globalAlpha = 1 - morph;
    ctx.fillStyle = '#FAFAFA';
    ctx.font = `600 58px ${SANS}`;
    ctx.fillText('All buttons you love are now alive', 144, 224 - morph * 22);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = morph;
    ctx.fillStyle = '#FAFAFA';
    ctx.font = `600 58px ${SANS}`;
    ctx.fillText('Customize everything to suit your needs', 144, 224 + (1 - morph) * 22);
    ctx.restore();

    // 3×3 Illuminated Macro-Pad: morphs from angled isometric projection (morph=0)
    // to crisp top-down illuminated grid (morph=1) with pulsing cobalt-blue LED switches!
    const labels = [
      ...(project.stack || []),
      'Live Sync',
      'Audit Log',
      'Cloud API',
      'Zero Lag',
      'Webhooks',
      '256-Bit',
      'CI / CD',
      'Telemetry',
      'DEPLOY',
    ].slice(0, 9);

    ctx.save();
    ctx.translate(1030, 785);
    // Isometric tilt at morph=0 -> flat top-down at morph=1
    const scaleY = lerp(0.64, 1.0, morph);
    const rot = lerp(-0.42, 0.0, morph);
    ctx.scale(1, scaleY);
    ctx.rotate(rot);

    // Anodized aluminum housing chassis
    roundRectPath(ctx, -470, -470, 940, 940, 56);
    ctx.fillStyle = '#18191E';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.stroke();

    const cell = 266;
    const gap = 28;
    const start = -((cell * 3 + gap * 2) * 0.5);

    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const idx = r * 3 + c;
        const kx = start + c * (cell + gap);
        const ky = start + r * (cell + gap);
        const isLit = idx === 4 || morph > 0.35;
        const glowAmt = idx === 4 ? 1 : smooth((morph - idx * 0.05) * 1.8);

        // LED switch well glow
        ctx.save();
        if (glowAmt > 0.05) {
          ctx.shadowColor = `rgba(37, 99, 235, ${(0.75 * glowAmt).toFixed(2)})`;
          ctx.shadowBlur = 34 * glowAmt;
        }
        roundRectPath(ctx, kx, ky, cell, cell, 32);
        ctx.fillStyle = isLit ? '#121D35' : '#131419';
        ctx.fill();
        ctx.lineWidth = 3.2;
        ctx.strokeStyle =
          glowAmt > 0.1
            ? `rgba(56, 189, 248, ${(0.35 + 0.65 * glowAmt).toFixed(2)})`
            : 'rgba(255,255,255,0.12)';
        ctx.stroke();
        ctx.restore();

        // Inner keycap top surface
        roundRectPath(ctx, kx + 18, ky + 16, cell - 36, cell - 38, 22);
        ctx.fillStyle = '#0D0E13';
        ctx.fill();

        // Keycap LED status dot + label
        ctx.fillStyle = glowAmt > 0.2 ? '#38BDF8' : '#52525B';
        ctx.beginPath();
        ctx.arc(kx + 44, ky + 46, 7, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FAFAFA';
        ctx.font = `600 22px ${SANS}`;
        ctx.textAlign = 'center';
        ctx.fillText(labels[idx].slice(0, 15), kx + cell * 0.5, ky + cell * 0.58);

        ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
        ctx.font = `500 16px ${MONO}`;
        ctx.fillText(`M0${idx + 1}`, kx + cell * 0.5, ky + cell * 0.76);
      }
    }
    ctx.restore();

    ctx.fillStyle = 'rgba(250, 250, 250, 0.45)';
    ctx.font = `500 20px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText(
      morph > 0.5 ? 'MODE: TOP-DOWN CONFIGURATOR' : 'MODE: ISOMETRIC HARDWARE VIEW',
      144,
      1346
    );
    ctx.textAlign = 'right';
    ctx.fillText('06', 1904, 1346);

    drawPageGrainAndGutter(ctx, 2048, 1440, 'right', true);
    ctx.restore();
    surf.texture.needsUpdate = true;
  };

  // =========================================================================
  // SPREAD 4 LEFT: "Web3-less cloud storage" (Clean Daylight #F4F5F8)
  // =========================================================================
  const drawSpread4Left = (surf: PageSurface, sub: number) => {
    const { ctx } = surf;
    ctx.save();
    ctx.scale(S, S);

    ctx.fillStyle = '#F4F5F8';
    ctx.fillRect(0, 0, 2048, 1440);

    ctx.fillStyle = '#2563EB';
    ctx.font = `600 21px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText('04  ·  CLOUD INFRASTRUCTURE', 136, 128);

    // Bold editorial headline with "Web3-less" framed inside crisp electric-blue (#2563EB) selection box
    ctx.font = `700 84px ${SANS}`;
    const boxText = 'Web3-less';
    const boxW = ctx.measureText(boxText).width + 44;

    roundRectPath(ctx, 128, 186, boxW, 114, 12);
    ctx.fillStyle = 'rgba(37, 99, 235, 0.09)';
    ctx.fill();
    ctx.strokeStyle = '#2563EB';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // 4 crisp selection corner handles on the #2563EB highlight box
    const corners = [
      [128, 186],
      [128 + boxW, 186],
      [128, 300],
      [128 + boxW, 300],
    ];
    corners.forEach(([hx, hy]) => {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(hx - 7, hy - 7, 14, 14);
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(hx - 7, hy - 7, 14, 14);
    });

    ctx.fillStyle = '#2563EB';
    ctx.fillText(boxText, 150, 272);
    ctx.fillStyle = '#0B0C10';
    ctx.fillText('cloud storage', 150 + boxW + 22, 272);

    ctx.fillStyle = '#52525B';
    ctx.font = `400 32px ${SANS}`;
    wrapParagraph(
      ctx,
      `At our core, we believe cloud software should feel effortless — ${project.title}`,
      136,
      368,
      1680,
      46,
      2
    );

    // Secondary architectural wireframe diagram expanding across lower half on scroll (`sub`)
    const expand = smooth(sub * 1.25);
    const diagY = 510;
    const diagH = lerp(520, 720, expand);

    roundRectPath(ctx, 136, diagY, 1744, diagH, 24);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.1)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Architectural wireframe grid + expanding nodes
    ctx.save();
    roundRectPath(ctx, 136, diagY, 1744, diagH, 24);
    ctx.clip();

    ctx.strokeStyle = 'rgba(37, 99, 235, 0.08)';
    ctx.lineWidth = 1.5;
    for (let x = 180; x < 1880; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, diagY);
      ctx.lineTo(x, diagY + diagH);
      ctx.stroke();
    }
    for (let y = diagY + 40; y < diagY + diagH; y += 64) {
      ctx.beginPath();
      ctx.moveTo(136, y);
      ctx.lineTo(1880, y);
      ctx.stroke();
    }

    const centerX = 1008;
    const centerY = diagY + diagH * 0.5;
    const spreadSpan = lerp(280, 560, expand);
    const hubs = [
      { x: centerX - spreadSpan, y: centerY - 120, lbl: 'EDGE CDN' },
      { x: centerX - spreadSpan, y: centerY + 120, lbl: 'AUTH 256-BIT' },
      { x: centerX + spreadSpan, y: centerY - 120, lbl: 'REALTIME DB' },
      { x: centerX + spreadSpan, y: centerY + 120, lbl: 'AUDIT VAULT' },
    ];

    hubs.forEach((hb) => {
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.lineTo(hb.x, hb.y);
      ctx.stroke();

      roundRectPath(ctx, hb.x - 130, hb.y - 42, 260, 84, 16);
      ctx.fillStyle = '#F8FAFC';
      ctx.fill();
      ctx.strokeStyle = '#2563EB';
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.font = `600 21px ${MONO}`;
      ctx.textAlign = 'center';
      ctx.fillText(hb.lbl, hb.x, hb.y + 8);
    });

    roundRectPath(ctx, centerX - 165, centerY - 58, 330, 116, 22);
    ctx.fillStyle = '#2563EB';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 26px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText('DEPLOY CORE', centerX, centerY + 9);
    ctx.restore();

    ctx.fillStyle = '#71717A';
    ctx.font = `500 20px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText('ZERO-FRICTION CLOUD TOPOLOGY', 136, 1346);
    ctx.textAlign = 'right';
    ctx.fillText('07', 1896, 1346);

    drawPageGrainAndGutter(ctx, 2048, 1440, 'left', false);
    ctx.restore();
    surf.texture.needsUpdate = true;
  };

  // =========================================================================
  // SPREAD 4 RIGHT: "New Features. Zero Friction." (Deep Dark #0C0D10 Vaults)
  // =========================================================================
  const drawSpread4Right = (surf: PageSurface, sub: number) => {
    const { ctx } = surf;
    ctx.save();
    ctx.scale(S, S);

    ctx.fillStyle = '#0C0D10';
    ctx.fillRect(0, 0, 2048, 1440);

    ctx.fillStyle = '#38BDF8';
    ctx.font = `600 21px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText('ENCRYPTED VAULTS  ·  PRODUCTION UI', 144, 128);

    ctx.fillStyle = '#FAFAFA';
    ctx.font = `700 66px ${SANS}`;
    ctx.fillText('New Features. Zero Friction.', 144, 226);

    // Two elevated production UI cards + 3 encrypted vault tiles staggering with `sub`
    const scrA = project.screens[2] ?? project.screens[0];
    const scrB = project.screens[3] ?? project.screens[1] ?? project.screens[0];

    const liftA = smooth(sub * 1.2) * 24;
    const liftB = smooth((sub - 0.15) * 1.2) * 32;

    drawScreenImageContained(ctx, getImg(scrA?.src), 144, 300 - liftA, 856, 540, 22, '#13151C');
    roundRectPath(ctx, 144, 300 - liftA, 856, 540, 22);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    ctx.stroke();

    drawScreenImageContained(ctx, getImg(scrB?.src), 1044, 326 - liftB, 856, 540, 22, '#13151C');
    roundRectPath(ctx, 1044, 326 - liftB, 856, 540, 22);
    ctx.strokeStyle = 'rgba(37,99,235,0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 3 Glassmorphic Encrypted Vault Tiles along lower band
    const vaults = [
      { k: 'VAULT 01', t: scrA?.label || 'Realtime Sync', m: project.metrics[0]?.value || '99.9%' },
      { k: 'VAULT 02', t: scrB?.label || 'Role Security', m: project.metrics[1]?.value || '256-Bit' },
      { k: 'VAULT 03', t: 'Zero-Downtime Edge', m: '100% Owned' },
    ];
    vaults.forEach((v, idx) => {
      const staggerLift = smooth((sub - idx * 0.12) * 1.4) * 26;
      const vx = 144 + idx * 600;
      const vy = 930 - staggerLift;
      roundRectPath(ctx, vx, vy, 556, 310, 24);
      ctx.fillStyle = 'rgba(22, 25, 34, 0.92)';
      ctx.fill();
      ctx.strokeStyle = idx === 1 ? 'rgba(56, 189, 248, 0.45)' : 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#38BDF8';
      ctx.font = `600 19px ${MONO}`;
      ctx.textAlign = 'left';
      ctx.fillText(v.k, vx + 34, vy + 58);

      ctx.fillStyle = '#FAFAFA';
      ctx.font = `700 44px ${SANS}`;
      ctx.fillText(v.m, vx + 34, vy + 148);

      ctx.fillStyle = 'rgba(250, 250, 250, 0.72)';
      ctx.font = `500 26px ${SANS}`;
      ctx.fillText(v.t.slice(0, 24), vx + 34, vy + 236);
    });

    ctx.fillStyle = 'rgba(250, 250, 250, 0.45)';
    ctx.font = `500 20px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText('MODULAR VAULT ENGINE  ·  AES-256', 144, 1346);
    ctx.textAlign = 'right';
    ctx.fillText('08', 1904, 1346);

    drawPageGrainAndGutter(ctx, 2048, 1440, 'right', true);
    ctx.restore();
    surf.texture.needsUpdate = true;
  };

  // =========================================================================
  // SPREAD 5A LEFT: "Every layer tells a story" (Aerial Topographic Contours)
  // =========================================================================
  const drawSpread5ALeft = (surf: PageSurface, sub: number) => {
    const { ctx } = surf;
    ctx.save();
    ctx.scale(S, S);

    // Deep coastal/terrain slate-teal atmospheric gradient
    const bg = ctx.createLinearGradient(0, 0, 2048, 1440);
    bg.addColorStop(0, '#0B1922');
    bg.addColorStop(0.55, '#122B38');
    bg.addColorStop(1, '#1E3A3A');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 2048, 1440);

    // Procedural aerial topographic elevation contour lines shifting on scroll
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.16)';
    ctx.lineWidth = 2;
    for (let ring = 0; ring < 18; ring++) {
      const rBase = 120 + ring * 82 + sub * 28;
      ctx.beginPath();
      for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.12) {
        const warp =
          Math.sin(a * 3 + ring * 0.35) * 44 +
          Math.cos(a * 5 - ring * 0.2) * 26;
        const px = 1180 + Math.cos(a) * (rBase + warp);
        const py = 820 + Math.sin(a) * ((rBase + warp) * 0.68);
        if (a === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Crisp white headline overlaid top-left
    ctx.fillStyle = 'rgba(250, 250, 250, 0.65)';
    ctx.font = `600 21px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText('05  ·  PRODUCTION LAYERS', 136, 128);

    ctx.fillStyle = '#FAFAFA';
    ctx.font = `700 82px ${SANS}`;
    ctx.fillText('Every layer', 136, 246);
    ctx.fillText('tells a story', 136, 338);

    const scr4 = project.screens[4] ?? project.screens[project.screens.length - 1];
    drawScreenImageContained(ctx, getImg(scr4?.src), 136, 430, 1740, 790, 24, '#081016');
    roundRectPath(ctx, 136, 430, 1740, 790, 24);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = 'rgba(250, 250, 250, 0.72)';
    ctx.font = `500 20px ${MONO}`;
    ctx.fillText(`PLATE 05  ·  ${(scr4?.label || '').toUpperCase()}`, 136, 1346);
    ctx.textAlign = 'right';
    ctx.fillText('09', 1896, 1346);

    drawPageGrainAndGutter(ctx, 2048, 1440, 'left', true);
    ctx.restore();
    surf.texture.needsUpdate = true;
  };

  // =========================================================================
  // SPREAD 5A RIGHT: "Enter New Places Without Starting Over" (Sandstone Warmth)
  // =========================================================================
  const drawSpread5ARight = (surf: PageSurface, sub: number) => {
    const { ctx } = surf;
    ctx.save();
    ctx.scale(S, S);

    // Minimalist warm architectural desert-limestone canvas
    const sand = ctx.createLinearGradient(0, 0, 0, 1440);
    sand.addColorStop(0, '#EFECE6');
    sand.addColorStop(1, '#DFD7C8');
    ctx.fillStyle = sand;
    ctx.fillRect(0, 0, 2048, 1440);

    // Warm desert sandstone monolith architectural geometry in background
    const sunX = lerp(1520, 1380, sub);
    const sunGrad = ctx.createRadialGradient(sunX, 480, 20, sunX, 480, 680);
    sunGrad.addColorStop(0, 'rgba(217, 119, 6, 0.22)');
    sunGrad.addColorStop(1, 'rgba(217, 119, 6, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, 2048, 1440);

    ctx.fillStyle = '#78716C';
    ctx.font = `600 21px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText('SEAMLESS MIGRATION  ·  ZERO DOWNTIME', 144, 128);

    ctx.fillStyle = '#1C1917';
    ctx.font = `600 68px ${SANS}`;
    ctx.fillText('Enter New Places', 144, 232);
    ctx.fillText('Without Starting Over', 144, 312);

    const scr5 = project.screens[5] ?? project.screens[0];
    drawScreenImageContained(ctx, getImg(scr5?.src), 144, 410, 1752, 810, 24, '#141210');
    roundRectPath(ctx, 144, 410, 1752, 810, 24);
    ctx.strokeStyle = 'rgba(28, 25, 23, 0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#57534E';
    ctx.font = `500 20px ${MONO}`;
    ctx.fillText(scr5?.caption.slice(0, 74) || project.summary.slice(0, 74), 144, 1346);
    ctx.textAlign = 'right';
    ctx.fillText('10', 1904, 1346);

    drawPageGrainAndGutter(ctx, 2048, 1440, 'right', false);
    ctx.restore();
    surf.texture.needsUpdate = true;
  };

  // =========================================================================
  // SPREAD 5B LEFT: "Everything Ready — Before You Land" (Complete Plate Index)
  // =========================================================================
  const drawSpread5BLeft = (surf: PageSurface, sub: number) => {
    const { ctx } = surf;
    ctx.save();
    ctx.scale(S, S);

    ctx.fillStyle = '#0E0F13';
    ctx.fillRect(0, 0, 2048, 1440);

    ctx.fillStyle = '#22C1EC';
    ctx.font = `600 21px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText('PRODUCTION HANDOFF  ·  COMPLETE EXHIBITION', 136, 128);

    ctx.fillStyle = '#FAFAFA';
    ctx.font = `700 72px ${SANS}`;
    ctx.fillText('Everything Ready', 136, 236);
    ctx.fillStyle = '#6E6E77';
    ctx.fillText('Before You Land', 136, 320);

    // 3×2 High-Res Contact Sheet of Project Screens
    const thumbs = project.screens.slice(0, 6);
    const cols = 3;
    const cw = 552;
    const ch = 340;
    const gx = 38;
    const gy = 64;

    thumbs.forEach((sc, idx) => {
      const c = idx % cols;
      const r = Math.floor(idx / cols);
      const tx = 136 + c * (cw + gx);
      const ty = 408 + r * (ch + gy) - smooth(sub) * 12;
      drawScreenImageContained(ctx, getImg(sc.src), tx, ty, cw, ch, 16, '#07080C');
      roundRectPath(ctx, tx, ty, cw, ch, 16);
      ctx.strokeStyle = 'rgba(255,255,255,0.15)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = '#A1A1AA';
      ctx.font = `500 18px ${MONO}`;
      ctx.textAlign = 'left';
      ctx.fillText(`0${idx + 1} · ${sc.label.slice(0, 22)}`, tx, ty + ch + 30);
    });

    ctx.fillStyle = 'rgba(250, 250, 250, 0.48)';
    ctx.font = `500 20px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText(`${project.screens.length} VERIFIED SCREENS  ·  100% CODE OWNERSHIP`, 136, 1346);
    ctx.textAlign = 'right';
    ctx.fillText('11', 1896, 1346);

    drawPageGrainAndGutter(ctx, 2048, 1440, 'left', true);
    ctx.restore();
    surf.texture.needsUpdate = true;
  };

  // =========================================================================
  // SPREAD 5B RIGHT: "HYPER ZERO" Full-Bleed White Editorial Closing Sheet
  // =========================================================================
  const drawSpread5BRight = (surf: PageSurface, sub: number) => {
    const { ctx } = surf;
    ctx.save();
    ctx.scale(S, S);

    ctx.fillStyle = '#FAFAFA';
    ctx.fillRect(0, 0, 2048, 1440);

    // Architectural Swiss grid hairlines
    ctx.strokeStyle = 'rgba(10, 10, 12, 0.08)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(144, 220);
    ctx.lineTo(1904, 220);
    ctx.moveTo(144, 1160);
    ctx.lineTo(1904, 1160);
    ctx.stroke();

    ctx.fillStyle = '#0A0A0C';
    ctx.font = `600 21px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText('DEPLOY STUDIO  ·  CLOSING PLATE', 144, 148);
    ctx.textAlign = 'right';
    ctx.fillText('WE BUILD, YOU LEAD', 1904, 148);

    // Monumental typographic "HYPER ZERO" lockup
    const scaleShift = lerp(0.96, 1.0, smooth(sub));
    ctx.save();
    ctx.translate(1024, 685);
    ctx.scale(scaleShift, scaleShift);
    ctx.fillStyle = '#0A0A0C';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 236px ${SANS}`;
    ctx.fillText('HYPER', 0, -118);
    ctx.fillText('ZERO', 0, 124);
    ctx.restore();

    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#52525B';
    ctx.font = `500 26px ${SANS}`;
    ctx.textAlign = 'left';
    ctx.fillText('Zero templates. Zero bottlenecks. Engineered to ship.', 144, 1242);

    ctx.fillStyle = '#2563EB';
    ctx.font = `600 24px ${MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText('deployegg@gmail.com  ↗', 1904, 1242);

    ctx.fillStyle = '#71717A';
    ctx.font = `500 20px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText('@deploystudio', 144, 1346);
    ctx.textAlign = 'right';
    ctx.fillText('12', 1904, 1346);

    drawPageGrainAndGutter(ctx, 2048, 1440, 'right', false);
    ctx.restore();
    surf.texture.needsUpdate = true;
  };

  // =========================================================================
  // FINAL ENDPAPERS (Sheet 5 Back + Back Cover Inner)
  // =========================================================================
  const drawEndpaperLeft = (surf: PageSurface) => {
    const { ctx } = surf;
    ctx.save();
    ctx.scale(S, S);

    ctx.fillStyle = '#F7F7F8';
    ctx.fillRect(0, 0, 2048, 1440);

    drawBrandEmblem(ctx, 910, 690, 48, '#0A0A0C', '#2563EB');
    ctx.fillStyle = '#0A0A0C';
    ctx.font = `600 40px ${SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('@deploystudio', 954, 692);

    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#71717A';
    ctx.font = `500 20px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText('COLOPHON  ·  WE BUILD, YOU LEAD  ·  DEPLOY SOFTWARE STUDIO', 1024, 766);

    drawPageGrainAndGutter(ctx, 2048, 1440, 'left', false);
    ctx.restore();
    surf.texture.needsUpdate = true;
  };

  const drawEndpaperRight = (surf: PageSurface) => {
    const { ctx } = surf;
    ctx.save();
    ctx.scale(S, S);
    ctx.fillStyle = '#121215';
    ctx.fillRect(0, 0, 2048, 1440);
    drawPageGrainAndGutter(ctx, 2048, 1440, 'right', true);
    ctx.restore();
    surf.texture.needsUpdate = true;
  };

  const invalidateAll = () => {
    frontCoverOuter.lastSub = -999;
    frontCoverInner.lastSub = -999;
    backCoverInner.lastSub = -999;
    backCoverOuter.lastSub = -999;
    sheetSurfaces.forEach((sh) => {
      sh.front.lastSub = -999;
      sh.back.lastSub = -999;
    });

    drawCoverOuter(frontCoverOuter, false);
    drawCoverOuter(backCoverOuter, true);
    drawEndpaperLeft(sheetSurfaces[5].back);
    drawEndpaperRight(backCoverInner);

    // Initial render of all spreads at sub = 0
    updateDynamicSpreads([0, 0, 0, 0, 0, 0], -1);
  };

  const updateIfDirty = (
    surf: PageSurface,
    sub: number,
    drawFn: (s: PageSurface, v: number) => void,
    force = false
  ) => {
    if (!force && Math.abs(surf.lastSub - sub) < 0.0025) return;
    surf.lastSub = sub;
    drawFn(surf, sub);
  };

  const updateDynamicSpreads = (
    sub: [number, number, number, number, number, number],
    activeStage: number
  ) => {
    const initAll = activeStage < 0;

    // Spread 1 (Front Cover Inner + Sheet 0 Front)
    if (initAll || activeStage <= 2) {
      updateIfDirty(frontCoverInner, sub[0], drawSpread1Left, initAll);
      updateIfDirty(sheetSurfaces[0].front, sub[0], drawSpread1Right, initAll);
    }
    // Spread 2 (Sheet 0 Back + Sheet 1 Front)
    if (initAll || (activeStage >= 1 && activeStage <= 3)) {
      updateIfDirty(sheetSurfaces[0].back, sub[1], drawSpread2Left, initAll);
      updateIfDirty(sheetSurfaces[1].front, sub[1], drawSpread2Right, initAll);
    }
    // Spread 3 (Sheet 1 Back + Sheet 2 Front)
    if (initAll || (activeStage >= 2 && activeStage <= 4)) {
      updateIfDirty(sheetSurfaces[1].back, sub[2], drawSpread3Left, initAll);
      updateIfDirty(sheetSurfaces[2].front, sub[2], drawSpread3Right, initAll);
    }
    // Spread 4 (Sheet 2 Back + Sheet 3 Front)
    if (initAll || (activeStage >= 3 && activeStage <= 5)) {
      updateIfDirty(sheetSurfaces[2].back, sub[3], drawSpread4Left, initAll);
      updateIfDirty(sheetSurfaces[3].front, sub[3], drawSpread4Right, initAll);
    }
    // Spread 5A (Sheet 3 Back + Sheet 4 Front)
    if (initAll || (activeStage >= 4 && activeStage <= 6)) {
      updateIfDirty(sheetSurfaces[3].back, sub[4], drawSpread5ALeft, initAll);
      updateIfDirty(sheetSurfaces[4].front, sub[4], drawSpread5ARight, initAll);
    }
    // Spread 5B (Sheet 4 Back + Sheet 5 Front)
    if (initAll || activeStage >= 5) {
      updateIfDirty(sheetSurfaces[4].back, sub[5], drawSpread5BLeft, initAll);
      updateIfDirty(sheetSurfaces[5].front, sub[5], drawSpread5BRight, initAll);
    }
  };

  // Kick off preload of active project's screens + initial paint
  project.screens.forEach((sc) => getImg(sc.src));
  invalidateAll();

  return {
    frontCoverOuter: frontCoverOuter.texture,
    frontCoverInner: frontCoverInner.texture,
    sheets: sheetSurfaces.map((s) => ({
      front: s.front.texture,
      back: s.back.texture,
    })),
    backCoverInner: backCoverInner.texture,
    backCoverOuter: backCoverOuter.texture,
    updateDynamicSpreads,
    setProject(nextProj: PortfolioProject) {
      project = nextProj;
      project.screens.forEach((sc) => getImg(sc.src));
      invalidateAll();
    },
    dispose() {
      frontCoverOuter.texture.dispose();
      frontCoverInner.texture.dispose();
      backCoverInner.texture.dispose();
      backCoverOuter.texture.dispose();
      sheetSurfaces.forEach((s) => {
        s.front.texture.dispose();
        s.back.texture.dispose();
      });
    },
  };
}
