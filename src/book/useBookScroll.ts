/**
 * Unified Virtual Scroll, Spring Physics, Keyboard & Chapter Jump Controller
 *
 * Maps a continuous virtual scroll progress `target ∈ [0, 1]` (smoothed with a
 * physical damped spring `stiffness: 120, damping: 24, mass: 0.9`) across the
 * hardcover book's sequential lifecycle:
 *
 *   0.000 -> 0.085 : State 0 — Closed Book on desk -> Front Cover opens (0° -> 180°)
 *   0.085 -> 0.235 : Spread 1 — Contents & Recipe for Lighting
 *                      [0.085..0.165] Phase A intra-spread scroll (subProgress 0->1)
 *                      [0.165..0.235] Phase B physical 3D turn of Sheet 1
 *   0.235 -> 0.385 : Spread 2 — AI & Visual Intelligence
 *                      [0.235..0.315] Phase A intra-spread HUD iris scan (0->1)
 *                      [0.315..0.385] Phase B physical 3D turn of Sheet 2
 *   0.385 -> 0.545 : Spread 3 — Industrial Design & Tactile Controls
 *                      [0.385..0.475] Phase A 2-step callouts + 3x3 deck morph (0->1)
 *                      [0.475..0.545] Phase B physical 3D turn of Sheet 3
 *   0.545 -> 0.695 : Spread 4 — Cloud Infrastructure & Modular UI
 *                      [0.545..0.625] Phase A wireframe expand + vault elevation (0->1)
 *                      [0.625..0.695] Phase B physical 3D turn of Sheet 4
 *   0.695 -> 0.825 : Spread 5A — Spatial Landscapes ("Every layer tells a story")
 *                      [0.695..0.760] Phase A contour parallax (0->1)
 *                      [0.760..0.825] Phase B physical 3D turn of Sheet 5
 *   0.825 -> 0.930 : Spread 5B — Semi-Final Leaf & "HYPER ZERO" Closing Sheet
 *                      [0.825..0.880] Phase A contact-sheet & HYPER ZERO reveal (0->1)
 *                      [0.880..0.930] Phase B final endpaper turn of Sheet 6
 *   0.930 -> 1.000 : Final Closing — Hardcover closes smoothly (180° -> 0°),
 *                    book returns to centered resting state & headline fades back in.
 */

export interface BookTimelineState {
  progress: number;
  velocity: number;
  /** 0 = front cover closed on right, 1 = front cover open on left */
  frontCoverTurn: number;
  /** 6 inner double-sided paper sheets: 0 = resting right, 1 = flipped left */
  sheetTurns: [number, number, number, number, number, number];
  /** 0 = back cover open on right, 1 = back cover closed over stack on left */
  backCoverTurn: number;
  /** Sub-progress [0..1] for each spread's Phase A internal scroll animations */
  spreadSubProgress: [number, number, number, number, number, number];
  /** 0 = closed front, 1..6 = open spreads, 7 = closed end */
  activeStage: number;
  stageLabel: string;
  isClosedState: boolean;
}

export interface BookScrollController {
  getState: () => BookTimelineState;
  getRawProgress: () => number;
  setTargetProgress: (p: number, immediate?: boolean) => void;
  addDelta: (delta: number) => void;
  jumpToChapter: (chapterOneBased: number) => void;
  stepSpread: (dir: 1 | -1) => void;
  tick: (dt: number, reducedMotion: boolean) => BookTimelineState;
  destroy: () => void;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const invLerp = (a: number, b: number, v: number) => clamp01((v - a) / Math.max(0.0001, b - a));
const smooth = (t: number) => t * t * (3 - 2 * t);

// Exact scroll timeline anchors for instant chapter jumps & step navigation
export const STAGE_STOPS = [
  0.0,   // 0: Closed Front Cover
  0.105, // 1: Spread 1 — Contents & Recipe for Lighting
  0.255, // 2: Spread 2 — AI & Visual Intelligence
  0.405, // 3: Spread 3 — Industrial Engineering & 3x3 Deck
  0.565, // 4: Spread 4 — Web3-less Cloud & Modular Vaults
  0.715, // 5: Spread 5A — Every Layer Tells a Story
  0.845, // 6: Spread 5B — Everything Ready / HYPER ZERO
  1.0,   // 7: Closed Back/End State
];

const STAGE_LABELS = [
  'Cover · Closed',
  '01 · Contents & Lighting',
  '02 · Visual Intelligence',
  '03 · Art & Engineering',
  '04 · Cloud Architecture',
  '05 · Spatial Layers',
  '06 · Hyper Zero Finale',
  'Cover · Complete',
];

export function evaluateBookTimeline(pRaw: number, velocity = 0): BookTimelineState {
  const p = clamp01(pRaw);

  const frontCoverTurn = smooth(invLerp(0.008, 0.085, p));

  const sub1 = smooth(invLerp(0.088, 0.165, p));
  const turn1 = smooth(invLerp(0.165, 0.235, p));

  const sub2 = smooth(invLerp(0.238, 0.315, p));
  const turn2 = smooth(invLerp(0.315, 0.385, p));

  const sub3 = smooth(invLerp(0.388, 0.475, p));
  const turn3 = smooth(invLerp(0.475, 0.545, p));

  const sub4 = smooth(invLerp(0.548, 0.625, p));
  const turn4 = smooth(invLerp(0.625, 0.695, p));

  const sub5 = smooth(invLerp(0.698, 0.760, p));
  const turn5 = smooth(invLerp(0.760, 0.825, p));

  const sub6 = smooth(invLerp(0.828, 0.880, p));
  const turn6 = smooth(invLerp(0.880, 0.930, p));

  const backCoverTurn = smooth(invLerp(0.930, 0.994, p));

  let activeStage = 0;
  if (p < 0.055) activeStage = 0;
  else if (p < 0.205) activeStage = 1;
  else if (p < 0.355) activeStage = 2;
  else if (p < 0.515) activeStage = 3;
  else if (p < 0.665) activeStage = 4;
  else if (p < 0.795) activeStage = 5;
  else if (p < 0.945) activeStage = 6;
  else activeStage = 7;

  const isClosedState = p < 0.038 || p > 0.962;

  return {
    progress: p,
    velocity,
    frontCoverTurn,
    sheetTurns: [turn1, turn2, turn3, turn4, turn5, turn6],
    backCoverTurn,
    spreadSubProgress: [sub1, sub2, sub3, sub4, sub5, sub6],
    activeStage,
    stageLabel: STAGE_LABELS[activeStage] ?? STAGE_LABELS[0],
    isClosedState,
  };
}

export function createBookScrollController(
  hostEl: HTMLElement,
  onChange?: (state: BookTimelineState) => void
): BookScrollController {
  // Spring parameters from spec: stiffness: 120, damping: 24, mass: 0.9
  const STIFFNESS = 120;
  const DAMPING = 24;
  const MASS = 0.9;

  let targetP = 0;
  let currentP = 0;
  let velocity = 0;
  let touchLastY = 0;
  let touchLastX = 0;
  let touchTracking = false;

  const setTargetProgress = (next: number, immediate = false) => {
    targetP = clamp01(next);
    if (immediate) {
      currentP = targetP;
      velocity = 0;
    }
  };

  const addDelta = (delta: number) => {
    targetP = clamp01(targetP + delta);
  };

  // Chapters 1..5 map directly to Spreads 1..5
  const jumpToChapter = (chapterOneBased: number) => {
    const idx = Math.max(1, Math.min(6, Math.round(chapterOneBased)));
    targetP = STAGE_STOPS[idx];
  };

  const stepSpread = (dir: 1 | -1) => {
    const eps = 0.032;
    if (dir > 0) {
      // Advance first to end of current spread's Phase A if early, or next spread stop
      for (const stop of STAGE_STOPS) {
        if (stop > targetP + eps) {
          targetP = stop;
          return;
        }
      }
      targetP = 1;
    } else {
      for (let i = STAGE_STOPS.length - 1; i >= 0; i--) {
        if (STAGE_STOPS[i] < targetP - eps) {
          targetP = STAGE_STOPS[i];
          return;
        }
      }
      targetP = 0;
    }
  };

  const onWheel = (e: WheelEvent) => {
    if (e.ctrlKey) return;
    // Allow internal scrollable dialogs (like walkthrough video modal) to scroll normally
    const targetNode = e.target as HTMLElement | null;
    if (targetNode?.closest('[data-book-ignore-wheel]')) return;

    e.preventDefault();
    const rawDelta =
      Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    const norm = e.deltaMode === 1 ? rawDelta * 22 : e.deltaMode === 2 ? rawDelta * 320 : rawDelta;
    // Smooth Lenis-style virtual scroll sensitivity across the 7 book states
    addDelta(norm * 0.00024);
  };

  const onTouchStart = (e: TouchEvent) => {
    if (e.touches.length !== 1) return;
    const targetNode = e.target as HTMLElement | null;
    if (targetNode?.closest('button, a, video, [data-book-ignore-wheel]')) {
      touchTracking = false;
      return;
    }
    touchTracking = true;
    touchLastY = e.touches[0].clientY;
    touchLastX = e.touches[0].clientX;
  };

  const onTouchMove = (e: TouchEvent) => {
    if (!touchTracking || e.touches.length !== 1) return;
    const cy = e.touches[0].clientY;
    const cx = e.touches[0].clientX;
    const dy = touchLastY - cy;
    const dx = touchLastX - cx;
    touchLastY = cy;
    touchLastX = cx;
    // Vertical swipe scrolls timeline; horizontal swipe also flips intuitively
    const primary = Math.abs(dy) >= Math.abs(dx) ? dy : dx;
    addDelta(primary * 0.00085);
  };

  const onTouchEnd = () => {
    touchTracking = false;
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if ((e.target as HTMLElement | null)?.closest('video')) return;

    if (e.key === 'ArrowRight' || e.key === 'PageDown') {
      e.preventDefault();
      stepSpread(1);
    } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
      e.preventDefault();
      stepSpread(-1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      addDelta(0.055);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      addDelta(-0.055);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setTargetProgress(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setTargetProgress(1);
    }
  };

  hostEl.addEventListener('wheel', onWheel, { passive: false });
  hostEl.addEventListener('touchstart', onTouchStart, { passive: true });
  hostEl.addEventListener('touchmove', onTouchMove, { passive: true });
  hostEl.addEventListener('touchend', onTouchEnd, { passive: true });
  window.addEventListener('keydown', onKeyDown);

  let latestState = evaluateBookTimeline(0, 0);

  const tick = (dt: number, reducedMotion: boolean): BookTimelineState => {
    const clampedDt = Math.min(0.05, Math.max(0.001, dt));
    if (reducedMotion) {
      currentP = targetP;
      velocity = 0;
    } else {
      // Sub-stepped semi-implicit Euler integration for rock-solid spring stability
      const subSteps = 4;
      const h = clampedDt / subSteps;
      for (let s = 0; s < subSteps; s++) {
        const force = STIFFNESS * (targetP - currentP) - DAMPING * velocity;
        const acc = force / MASS;
        velocity += acc * h;
        currentP += velocity * h;
      }
      if (Math.abs(targetP - currentP) < 0.00008 && Math.abs(velocity) < 0.0004) {
        currentP = targetP;
        velocity = 0;
      }
    }

    currentP = clamp01(currentP);
    latestState = evaluateBookTimeline(currentP, velocity);
    onChange?.(latestState);
    return latestState;
  };

  return {
    getState: () => latestState,
    getRawProgress: () => targetP,
    setTargetProgress,
    addDelta,
    jumpToChapter,
    stepSpread,
    tick,
    destroy() {
      hostEl.removeEventListener('wheel', onWheel);
      hostEl.removeEventListener('touchstart', onTouchStart);
      hostEl.removeEventListener('touchmove', onTouchMove);
      hostEl.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', onKeyDown);
    },
  };
}
