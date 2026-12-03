export interface BookTimelineState {
  progress: number;
  velocity: number;
  frontCoverTurn: number;
  sheetTurns: number[];
  activeStage: number;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function evaluateBookTimeline(progress: number, sheetCount: number, velocity = 0): BookTimelineState {
  const lastStage = sheetCount + 1;
  const p = clamp(progress, 0, lastStage);
  const cover = clamp(p, 0, 1);

  return {
    progress: p,
    velocity,
    frontCoverTurn: cover * cover * (3 - 2 * cover),
    sheetTurns: Array.from({ length: sheetCount }, (_, index) => clamp(p - index - 1, 0, 1)),
    activeStage: Math.round(p),
  };
}

export function createBookScrollController(host: HTMLElement, initialSheetCount: number) {
  let sheetCount = initialSheetCount;
  let target = 0;
  let progress = 0;
  let velocity = 0;
  let dragTarget: number | null = null;
  let animationStart = 0;
  let elapsed = 0;
  let duration = 0;
  let wheelDistance = 0;
  let lastWheelTime = -Infinity;
  let wheelTurned = false;
  let state = evaluateBookTimeline(0, sheetCount);

  const setTarget = (value: number) => {
    const next = clamp(Math.round(value), 0, sheetCount + 1);
    if (next === target && dragTarget === null) return;
    target = next;
    dragTarget = null;
    animationStart = progress;
    elapsed = 0;
    const distance = Math.abs(target - progress);
    duration = Math.min(1.45, 0.62 * Math.sqrt(distance) + 0.045 * distance);
  };

  const step = (direction: 1 | -1) => setTarget(target + direction);

  const dragTo = (value: number) => {
    dragTarget = clamp(value, 0, sheetCount + 1);
    return dragTarget;
  };

  const onWheel = (event: WheelEvent) => {
    if (event.ctrlKey) return;
    event.preventDefault();
    if (event.timeStamp - lastWheelTime > 160) {
      wheelDistance = 0;
      wheelTurned = false;
    }
    lastWheelTime = event.timeStamp;

    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    wheelDistance += delta * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 100 : 1);
    if (!wheelTurned && Math.abs(wheelDistance) >= 26) {
      step(wheelDistance > 0 ? 1 : -1);
      wheelTurned = true;
    }
  };
  host.addEventListener('wheel', onWheel, { passive: false });

  return {
    setTarget,
    dragTo,
    step,
    getTarget: () => target,
    getState: () => state,
    reset(nextSheetCount: number, stage = 0) {
      sheetCount = nextSheetCount;
      target = clamp(stage, 0, sheetCount + 1);
      dragTarget = null;
      elapsed = duration = 0;
      progress = target;
      velocity = 0;
      state = evaluateBookTimeline(progress, sheetCount);
    },
    tick(dt: number, reducedMotion: boolean) {
      const previous = progress;
      const delta = clamp(dt, 0, 0.05);
      if (reducedMotion) {
        progress = target;
      } else if (dragTarget !== null) {
        progress += (dragTarget - progress) * (1 - Math.exp(-delta * 25));
      } else if (elapsed < duration) {
        elapsed = Math.min(duration, elapsed + delta);
        const t = elapsed / duration;
        const ease = t * t * (3 - 2 * t);
        progress = animationStart + (target - animationStart) * ease;
      } else {
        progress = target;
      }
      velocity = !reducedMotion && delta > 0 ? (progress - previous) / delta : 0;
      state = evaluateBookTimeline(progress, sheetCount, velocity);
      return state;
    },
    destroy() {
      host.removeEventListener('wheel', onWheel);
    },
  };
}

export type BookScrollController = ReturnType<typeof createBookScrollController>;
