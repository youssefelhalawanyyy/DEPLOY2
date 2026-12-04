import * as THREE from 'three';
import type { PortfolioProject } from '../sections/ServicesStack';
import { BOOK_FILM_FRAME, BOOK_MARK_SRC } from './layout';

export interface BookTextureSet {
  frontCoverOuter: THREE.CanvasTexture;
  frontCoverInner: THREE.CanvasTexture;
  sheets: Array<{ front: THREE.CanvasTexture; back: THREE.CanvasTexture }>;
  backCoverInner: THREE.CanvasTexture;
  backCoverOuter: THREE.CanvasTexture;
  updateVideos: (progress: number, pausedOrReduced: boolean) => boolean;
  pauseVideos: () => void;
  dispose: () => void;
}

const WIDTH = 1600;
const HEIGHT = 1130;
const MARGIN = 74;
const INK = '#17212a';
const MUTED = '#505b62';
const PAPER = '#f6f2e8';
const SERIF = 'Georgia, serif';
const SANS = 'system-ui, sans-serif';

function text(
  ctx: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  size: number,
  color = INK,
  font = SANS,
  weight = 400,
  maxWidth = WIDTH - 2 * MARGIN
) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = color;
  ctx.fillText(value, x, y, maxWidth);
}

function paragraph(
  ctx: CanvasRenderingContext2D,
  content: string,
  y: number,
  size: number,
  width: number,
  font = SANS,
  color = MUTED
) {
  ctx.font = `400 ${size}px ${font}`;
  ctx.fillStyle = color;
  let line = '';
  for (const word of content.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) {
      ctx.fillText(line, MARGIN, y);
      y += size * 1.25;
      line = word;
    } else {
      line = next;
    }
  }
  if (line) ctx.fillText(line, MARGIN, y);
  return y;
}

export function createBookTextureSet(
  project: PortfolioProject,
  maxAnisotropy: number,
  onImageReady: () => void
): BookTextureSet {
  const surfaces: THREE.CanvasTexture[] = [];
  const images: HTMLImageElement[] = [];
  const videoPlates: Array<{
    index: number;
    video: HTMLVideoElement;
    drawFrame: (source: CanvasImageSource, naturalW: number, naturalH: number) => void;
  }> = [];
  const scale = window.matchMedia('(pointer: coarse)').matches ? 0.8 : 1;

  const surface = (draw: (ctx: CanvasRenderingContext2D) => void) => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(WIDTH * scale);
    canvas.height = Math.round(HEIGHT * scale);
    const ctx = canvas.getContext('2d')!;
    ctx.scale(scale, scale);
    draw(ctx);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(16, maxAnisotropy);
    surfaces.push(texture);
    return { ctx, texture };
  };

  const fiberTile = document.createElement('canvas');
  fiberTile.width = fiberTile.height = 128;
  const fiber = fiberTile.getContext('2d')!;
  let seed = 93;
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 3200; i++) {
    fiber.fillStyle = i % 3 ? 'rgba(79, 57, 31, .055)' : 'rgba(255, 255, 255, .6)';
    fiber.fillRect(random() * 128, random() * 128, 0.5 + random(), 0.75);
  }
  const grain = fiber.createPattern(fiberTile, 'repeat');

  const paper = (ctx: CanvasRenderingContext2D, side: 'left' | 'right', folio?: string) => {
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    if (grain) {
      ctx.fillStyle = grain;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
    }
    const gutter = side === 'left'
      ? ctx.createLinearGradient(WIDTH, 0, WIDTH - 135, 0)
      : ctx.createLinearGradient(0, 0, 135, 0);
    gutter.addColorStop(0, 'rgba(60, 40, 21, .25)');
    gutter.addColorStop(0.35, 'rgba(60, 40, 21, .07)');
    gutter.addColorStop(1, 'rgba(60, 40, 21, 0)');
    ctx.fillStyle = gutter;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    if (!folio) return;
    ctx.fillStyle = '#cec7b8';
    ctx.fillRect(MARGIN, 1015, WIDTH - 2 * MARGIN, 2);
    text(ctx, 'DEPLOY STUDIO', MARGIN, 1071, 25, MUTED, SANS, 650);
    ctx.textAlign = 'right';
    text(ctx, folio, WIDTH - MARGIN, 1071, 25, MUTED);
    ctx.textAlign = 'left';
  };

  const cover = (back: boolean) => surface((ctx) => {
    ctx.fillStyle = '#18232b';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    for (let x = 0; x < WIDTH; x += 4) {
      ctx.fillStyle = x % 12 === 0 ? '#303a40' : '#202b32';
      ctx.fillRect(x, 0, 1, HEIGHT);
    }
    ctx.fillStyle = 'rgba(0, 0, 0, .16)';
    for (let y = 0; y < HEIGHT; y += 4) ctx.fillRect(0, y, WIDTH, 2);

    ctx.strokeStyle = '#697177';
    ctx.lineWidth = 2;
    ctx.strokeRect(55, 52, WIDTH - 110, HEIGHT - 104);
    ctx.textAlign = 'center';
    text(ctx, 'DEPLOY STUDIO', WIDTH / 2, 411, 31, '#d0be96', SANS, 700);
    text(ctx, back ? 'Selected work' : project.tabTitle, WIDTH / 2, 622, 102, '#f2e6ca', SERIF);
    text(ctx, back ? 'We build, you lead.' : project.tabSub, WIDTH / 2, 727, 38, '#d9c8a4');
    ctx.textAlign = 'left';
  });

  const frontCover = cover(false);
  const backCover = cover(true);

  const frontCoverInner = surface((ctx) => {
    paper(ctx, 'left', 'Project overview');
    text(ctx, project.statusPill, MARGIN, 125, 33, MUTED, SANS, 650);
    const titleBottom = paragraph(ctx, project.title, 245, 79, 1440, SERIF, INK);
    const summaryBottom = paragraph(ctx, project.summary, titleBottom + 95, 43, 1350);
    text(ctx, 'The challenge', MARGIN, summaryBottom + 110, 45, INK, SERIF);
    paragraph(ctx, project.challenge, summaryBottom + 180, 37, 1350);
  }).texture;

  const overview = surface((ctx) => {
    paper(ctx, 'right', 'Project overview');
    text(ctx, 'Inside the project', MARGIN, 126, 65, INK, SERIF);
    project.metrics.forEach(({ value, label }, index) => {
      const x = MARGIN + index * 365;
      text(ctx, value, x, 226, 49, INK, SANS, 650, 345);
      text(ctx, label, x, 275, 28, MUTED, SANS, 400, 345);
    });
    project.features.forEach(({ title, detail }, index) => {
      const y = 370 + index * 118;
      text(ctx, title, MARGIN, y, 34, INK, SANS, 650);
      paragraph(ctx, detail, y + 41, 29, 1440);
    });
    paragraph(ctx, project.stack.join('  ·  '), 900, 30, 1440);
  }).texture;

  const screenPages = project.screens.map((screen, index) => {
    const folio = `${index + 1} / ${project.screens.length}`;
    const left = surface((ctx) => {
      paper(ctx, 'left', folio);
      text(ctx, project.tabTitle, MARGIN, 127, 37, MUTED);
      text(ctx, screen.tag, MARGIN, 352, 34, '#36566c', SANS, 650);
      const titleBottom = paragraph(ctx, screen.label, 465, 90, 1400, SERIF, INK);
      paragraph(ctx, screen.caption, titleBottom + 100, 46, 1280);
    }).texture;

    const right = surface((ctx) => {
      paper(ctx, 'right', folio);
      text(ctx, screen.label, MARGIN, 106, 49, INK, SERIF);
      if (screen.videoSrc) {
        ctx.textAlign = 'right';
        text(ctx, '● LIVE SCROLL REEL', WIDTH - MARGIN, 102, 24, '#2c5b4c', SANS, 700, 360);
        ctx.textAlign = 'left';
      }
    });

    const drawMediaPlate = (source: CanvasImageSource, naturalW: number, naturalH: number, withShadow: boolean) => {
      const { ctx, texture } = right;
      const frameHeight = 825;
      const ratio = Math.min((WIDTH - 2 * MARGIN) / Math.max(1, naturalW), frameHeight / Math.max(1, naturalH));
      const w = naturalW * ratio;
      const h = naturalH * ratio;
      const x = (WIDTH - w) / 2;
      const y = 150 + (frameHeight - h) / 2;

      if (withShadow) {
        ctx.save();
        ctx.shadowColor = 'rgba(28, 25, 21, .22)';
        ctx.shadowBlur = 20 * scale;
        ctx.shadowOffsetY = 5 * scale;
        ctx.fillStyle = '#fff';
        ctx.fillRect(x, y, w, h);
        ctx.restore();
      }
      ctx.drawImage(source, x, y, w, h);
      ctx.strokeStyle = 'rgba(24, 24, 24, .22)';
      ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
      texture.needsUpdate = true;
    };

    const image = new Image();
    image.decoding = 'async';
    image.onload = () => {
      drawMediaPlate(image, image.naturalWidth, image.naturalHeight, true);
      onImageReady();
    };
    image.onerror = () => {
      if (!screen.videoSrc) {
        text(right.ctx, 'Image unavailable', MARGIN, 560, 45, MUTED);
        right.texture.needsUpdate = true;
        onImageReady();
      }
    };
    image.src = screen.src;
    images.push(image);

    if (screen.videoSrc) {
      const video = document.createElement('video');
      video.crossOrigin = 'anonymous';
      video.muted = true;
      video.defaultMuted = true;
      video.loop = true;
      video.playsInline = true;
      video.width = 1600;
      video.height = 1000;
      video.preload = index === 0 ? 'auto' : 'metadata';
      video.setAttribute('muted', '');
      video.setAttribute('playsinline', '');
      video.setAttribute('loop', '');
      let shadowDrawn = false;
      const drawVideo = (src: CanvasImageSource, nw: number, nh: number) => {
        drawMediaPlate(src, nw, nh, !shadowDrawn);
        shadowDrawn = true;
      };
      video.addEventListener('loadeddata', () => {
        drawVideo(video, video.videoWidth || 1600, video.videoHeight || 1000);
        onImageReady();
      });
      video.src = screen.videoSrc;
      videoPlates.push({
        index,
        video,
        drawFrame: drawVideo,
      });
    }
    return { left, right: right.texture };
  });

  const filmNotes = surface((ctx) => {
    paper(ctx, 'left', project.film.label);
    text(ctx, project.tabTitle, MARGIN, 163, 38, MUTED);
    paragraph(ctx, project.film.label, 515, 94, 1400, SERIF, INK);
    text(ctx, project.film.duration, MARGIN, 622, 42, MUTED);
  });
  const filmPage = surface((ctx) => {
    paper(ctx, 'right', project.film.duration);
    text(ctx, project.film.label, MARGIN, 112, 49, INK, SERIF);
    const { left, top, width, height } = BOOK_FILM_FRAME;
    const gradient = ctx.createLinearGradient(0, HEIGHT * top, WIDTH, HEIGHT * (top + height));
    gradient.addColorStop(0, '#233748');
    gradient.addColorStop(1, '#0f161e');
    ctx.fillStyle = gradient;
    ctx.fillRect(left * WIDTH, top * HEIGHT, width * WIDTH, height * HEIGHT);
  });

  const mark = new Image();
  mark.decoding = 'async';
  mark.onload = () => {
    for (const { ctx, texture } of [frontCover, backCover]) {
      ctx.drawImage(mark, WIDTH / 2 - 103, 148, 206, 206);
      texture.needsUpdate = true;
    }
    onImageReady();
  };
  images.push(mark);
  mark.src = BOOK_MARK_SRC;

  return {
    frontCoverOuter: frontCover.texture,
    frontCoverInner,
    sheets: [overview, ...screenPages.map((page) => page.right)].map((front, index) => ({
      front,
      back: screenPages[index]?.left ?? filmNotes.texture,
    })),
    backCoverInner: filmPage.texture,
    backCoverOuter: backCover.texture,
    updateVideos(progress: number, pausedOrReduced: boolean) {
      let updated = false;
      for (const plate of videoPlates) {
        const targetStage = plate.index + 2;
        const exposed = !pausedOrReduced && Math.abs(progress - targetStage) <= 1.05;
        if (exposed) {
          if (plate.video.paused) {
            void plate.video.play().catch(() => {});
          }
          if (!plate.video.paused && plate.video.readyState >= 2) {
            plate.drawFrame(
              plate.video,
              plate.video.videoWidth || 1600,
              plate.video.videoHeight || 1000
            );
            updated = true;
          }
        } else if (!plate.video.paused) {
          plate.video.pause();
        }
      }
      return updated;
    },
    pauseVideos() {
      for (const plate of videoPlates) {
        if (!plate.video.paused) plate.video.pause();
      }
    },
    dispose() {
      for (const image of images) image.onload = image.onerror = null;
      for (const plate of videoPlates) {
        plate.video.pause();
        plate.video.removeAttribute('src');
        plate.video.load();
      }
      for (const texture of surfaces) texture.dispose();
    },
  };
}
