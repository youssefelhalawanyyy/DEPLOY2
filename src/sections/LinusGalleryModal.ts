import { PORTFOLIO_PROJECTS, type PortfolioProject } from './ServicesStack';
import type { BookDeskSceneController } from '../book/Scene';
import type { BookTimelineState } from '../book/useBookScroll';
import { STAGE_STOPS } from '../book/useBookScroll';

export interface LinusGalleryController {
  openProject: (projectIdx: number) => void;
  close: () => void;
}

let supportsDisplayTransition: boolean | undefined;
function canTransitionDisplay(): boolean {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  supportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return supportsDisplayTransition;
}

function supportsTopLayerExit(): boolean {
  return Boolean(window.CSS?.supports?.('overlay', 'auto')) && canTransitionDisplay();
}

async function closeTopLayer(dialog: HTMLDialogElement): Promise<void> {
  if (!dialog.open) return;
  if (!supportsTopLayerExit()) {
    dialog.setAttribute('data-closing', '');
    const animations = dialog.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((r) => window.setTimeout(r, 420)),
      ]);
    }
    if (!dialog.hasAttribute('data-closing')) return;
    dialog.removeAttribute('data-closing');
  }
  if (dialog.open) dialog.close();
}

export function renderLinusGalleryModalHTML(): string {
  return `
    <dialog
      id="lr-project-dialog"
      class="lr-dialog book3d-dialog"
      aria-labelledby="book3d-editorial-l1"
    >
      <div class="book3d-shell" id="book3d-shell">
        <!-- Overhead Architectural Desk + 3D Hardcover Book WebGL Stage -->
        <div
          class="book3d-canvas-host"
          id="book3d-canvas-host"
          tabindex="0"
          role="region"
          aria-label="Interactive 3D portfolio book. Scroll, drag pages, or press Left and Right arrow keys to flip pages."
        ></div>

        <!-- Persistent Fixed HUD Overlay -->
        <header class="book3d-hud-top">
          <div class="book3d-hud-left">
            <button
              type="button"
              class="book3d-back-btn"
              data-lr-close
              aria-label="Back to main page"
            >
              <span aria-hidden="true">&larr;</span>
              <span>Back</span>
            </button>
            <span class="book3d-brand" aria-label="Deploy Studio">
              <span class="book3d-brand-mark" aria-hidden="true"></span>
              <span>@deploystudio</span>
            </span>
          </div>

          <nav class="book3d-edition-tabs" aria-label="Switch portfolio monograph">
            ${PORTFOLIO_PROJECTS.map(
              (p, idx) => `
              <button
                type="button"
                class="book3d-edition-pill ${idx === 0 ? 'is-active' : ''}"
                data-lr-switch="${idx}"
              >
                <span class="book3d-edition-num">${p.tabNum}</span>
                <span class="book3d-edition-label">${p.tabTitle}</span>
              </button>
            `
            ).join('')}
          </nav>

          <div class="book3d-hud-right">
            <button type="button" class="book3d-cta-pill" data-lr-start-project>
              Get in Touch
            </button>
            <button
              type="button"
              class="book3d-close-btn"
              data-lr-close
              aria-label="Close interactive portfolio"
            >
              &times;
            </button>
          </div>
        </header>

        <!-- Closed-State Editorial Header (Top-Left Above Closed Book) -->
        <div class="book3d-editorial-header" id="book3d-editorial-header">
          <h1 class="book3d-editorial-title">
            <span class="book3d-editorial-l1" id="book3d-editorial-l1">Interactive Portfolio</span>
            <span class="book3d-editorial-l2">that you can explore</span>
          </h1>
          <p class="book3d-editorial-sub">
            Click or drag pages to flip &bull; Scroll or use arrow keys to navigate
          </p>
        </div>

        <!-- Bottom Chapter Scrub, Step Controls & Project Walkthrough Links -->
        <footer class="book3d-hud-bottom">
          <div class="book3d-nav-dock" role="group" aria-label="Book page controls">
            <button
              type="button"
              class="book3d-step-btn"
              id="book3d-prev-btn"
              aria-label="Previous spread"
            >
              &lsaquo;
            </button>

            <div class="book3d-stage-dots" role="group" aria-label="Jump to spread">
              ${STAGE_STOPS.map(
                (_stop, sIdx) => `
                <button
                  type="button"
                  class="book3d-stage-dot ${sIdx === 0 ? 'is-active' : ''}"
                  data-book-stage="${sIdx}"
                  aria-label="${sIdx === 0 ? 'Front cover' : sIdx === 7 ? 'Closed back cover' : `Spread 0${sIdx}`}"
                ></button>
              `
              ).join('')}
            </div>

            <span class="book3d-stage-readout" id="book3d-stage-readout">Cover &middot; Closed</span>

            <button
              type="button"
              class="book3d-step-btn"
              id="book3d-next-btn"
              aria-label="Next spread"
            >
              &rsaquo;
            </button>
          </div>

          <div class="book3d-project-extras" id="book3d-project-extras"></div>
        </footer>

        <!-- Debounced polite live region for screen-reader spread announcements -->
        <div
          class="sr-only"
          id="book3d-live-status"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        ></div>

        <!-- Optional Inline Walkthrough Video Modal (for projects with MP4 walkthroughs) -->
        <dialog
          class="book3d-video-dialog"
          id="book3d-video-dialog"
          aria-labelledby="book3d-video-title"
        >
          <div class="book3d-video-backdrop" data-video-close></div>
          <div class="book3d-video-card">
            <div class="book3d-video-bar">
              <strong id="book3d-video-title">Product Walkthrough</strong>
              <button
                type="button"
                class="book3d-close-btn"
                data-video-close
                aria-label="Close walkthrough video"
              >
                &times;
              </button>
            </div>
            <video id="book3d-video-el" controls playsinline preload="metadata"></video>
          </div>
        </dialog>
      </div>
    </dialog>
  `;
}

export function initLinusGalleryModal(
  onRequestAudit: (triggerEl?: HTMLElement | null) => void
): LinusGalleryController {
  const dialog = document.getElementById('lr-project-dialog') as HTMLDialogElement | null;
  const canvasHost = document.getElementById('book3d-canvas-host');
  const editorialHeader = document.getElementById('book3d-editorial-header');
  const stageReadout = document.getElementById('book3d-stage-readout');
  const liveStatus = document.getElementById('book3d-live-status');
  const extrasHost = document.getElementById('book3d-project-extras');
  const videoDialog = document.getElementById('book3d-video-dialog') as HTMLDialogElement | null;
  const videoEl = document.getElementById('book3d-video-el') as HTMLVideoElement | null;
  const videoTitle = document.getElementById('book3d-video-title');

  if (!dialog || !canvasHost) {
    return { openProject: () => {}, close: () => {} };
  }

  let currentProjectIdx = 0;
  let sceneCtrl: BookDeskSceneController | null = null;
  let sceneBootPromise: Promise<BookDeskSceneController> | null = null;
  let announceTimer = 0;
  let lastAnnouncedStage = -1;

  const updateProjectUI = (project: PortfolioProject, normIdx: number) => {
    dialog.querySelectorAll<HTMLButtonElement>('[data-lr-switch]').forEach((btn) => {
      const bIdx = Number(btn.dataset.lrSwitch || '0');
      const active = bIdx === normIdx;
      btn.classList.toggle('is-active', active);
      if (active) {
        btn.setAttribute('aria-current', 'true');
      } else {
        btn.removeAttribute('aria-current');
      }
    });

    if (extrasHost) {
      const buttons: string[] = [];
      if (project.walkthrough) {
        buttons.push(`
          <button type="button" class="book3d-extra-pill" data-open-walkthrough>
            <span aria-hidden="true">&#9654;</span>
            <span>Walkthrough (${project.walkthrough.duration})</span>
          </button>
        `);
      }
      if (project.liveUrl) {
        buttons.push(`
          <a
            class="book3d-extra-pill"
            href="${project.liveUrl}"
            target="_blank"
            rel="noopener noreferrer"
          >
            <span>Live site</span>
            <span aria-hidden="true">&#8599;</span>
          </a>
        `);
      }
      extrasHost.innerHTML = buttons.join('');
    }
  };

  const syncHudFromBookState = (state: BookTimelineState) => {
    if (editorialHeader) {
      editorialHeader.classList.toggle('is-hidden', !state.isClosedState);
    }

    if (stageReadout) {
      stageReadout.textContent = state.stageLabel;
    }

    dialog.querySelectorAll<HTMLButtonElement>('[data-book-stage]').forEach((dot) => {
      const sIdx = Number(dot.dataset.bookStage || '0');
      dot.classList.toggle('is-active', sIdx === state.activeStage);
    });

    const prevBtn = document.getElementById('book3d-prev-btn') as HTMLButtonElement | null;
    const nextBtn = document.getElementById('book3d-next-btn') as HTMLButtonElement | null;
    if (prevBtn) prevBtn.disabled = state.activeStage <= 0 && state.progress < 0.01;
    if (nextBtn) nextBtn.disabled = state.activeStage >= 7 && state.progress > 0.99;

    if (state.activeStage !== lastAnnouncedStage) {
      lastAnnouncedStage = state.activeStage;
      window.clearTimeout(announceTimer);
      announceTimer = window.setTimeout(() => {
        if (liveStatus) {
          const proj = PORTFOLIO_PROJECTS[currentProjectIdx];
          liveStatus.textContent = `${proj.tabTitle} — ${state.stageLabel}`;
        }
      }, 360);
    }
  };

  const ensureScene = async (initialProj: PortfolioProject): Promise<BookDeskSceneController> => {
    if (sceneCtrl) return sceneCtrl;
    if (!sceneBootPromise) {
      sceneBootPromise = import('../book/Scene').then((mod) => {
        sceneCtrl = mod.createBookDeskScene(canvasHost, initialProj, syncHudFromBookState);
        return sceneCtrl;
      });
    }
    return sceneBootPromise;
  };

  const selectProject = async (idx: number) => {
    const count = PORTFOLIO_PROJECTS.length;
    const normIdx = ((idx % count) + count) % count;
    currentProjectIdx = normIdx;
    const project = PORTFOLIO_PROJECTS[normIdx];

    updateProjectUI(project, normIdx);

    if (sceneCtrl) {
      sceneCtrl.resume();
      sceneCtrl.setProject(project);
      syncHudFromBookState(sceneCtrl.getState());
    } else {
      const ctrl = await ensureScene(project);
      if (dialog.open) {
        ctrl.resume();
        ctrl.setProject(project);
        syncHudFromBookState(ctrl.getState());
      }
    }

    canvasHost.focus({ preventScroll: true });
  };

  const closeWalkthroughVideo = () => {
    if (videoEl) videoEl.pause();
    if (videoDialog?.open) videoDialog.close();
  };

  const openWalkthroughVideo = () => {
    const project = PORTFOLIO_PROJECTS[currentProjectIdx];
    if (!project?.walkthrough || !videoDialog || !videoEl) return;
    if (videoTitle) {
      videoTitle.textContent = `${project.tabTitle} — Walkthrough (${project.walkthrough.duration})`;
    }
    if (videoEl.getAttribute('src') !== project.walkthrough.src) {
      videoEl.src = project.walkthrough.src;
    }
    if (!videoDialog.open) videoDialog.showModal();
    void videoEl.play().catch(() => {});
  };

  const openProject = (idx: number) => {
    if (!dialog.open) {
      dialog.showModal();
    }
    void selectProject(idx);
  };

  const close = () => {
    closeWalkthroughVideo();
    window.clearTimeout(announceTimer);
    sceneCtrl?.pause();
    dialog.returnValue = '';
    void closeTopLayer(dialog);
  };

  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    if (videoDialog?.open) {
      closeWalkthroughVideo();
      return;
    }
    close();
  });

  dialog.addEventListener('close', () => {
    closeWalkthroughVideo();
    sceneCtrl?.pause();
    dialog.returnValue = '';
  });

  dialog.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    if (target.closest('[data-video-close]')) {
      closeWalkthroughVideo();
      return;
    }

    if (target.closest('[data-open-walkthrough]')) {
      openWalkthroughVideo();
      return;
    }

    if (target.closest('[data-lr-close]')) {
      close();
      return;
    }

    const switchBtn = target.closest<HTMLElement>('[data-lr-switch]');
    if (switchBtn) {
      const nextIdx = Number(switchBtn.dataset.lrSwitch || '0');
      void selectProject(nextIdx);
      return;
    }

    const stageDot = target.closest<HTMLElement>('[data-book-stage]');
    if (stageDot) {
      const sIdx = Number(stageDot.dataset.bookStage || '0');
      const stop = STAGE_STOPS[sIdx] ?? 0;
      sceneCtrl?.setTargetProgress(stop);
      return;
    }

    if (target.closest('#book3d-prev-btn')) {
      sceneCtrl?.stepSpread(-1);
      return;
    }

    if (target.closest('#book3d-next-btn')) {
      sceneCtrl?.stepSpread(1);
      return;
    }

    const startBtn = target.closest<HTMLElement>('[data-lr-start-project]');
    if (startBtn) {
      dialog.close();
      sceneCtrl?.pause();
      onRequestAudit(startBtn);
    }
  });

  document.querySelectorAll<HTMLElement>('[data-open-lr-project]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.openLrProject || '0');
      openProject(idx);
    });
  });

  return {
    openProject,
    close,
  };
}
