import { PORTFOLIO_PROJECTS, type PortfolioProject } from './ServicesStack';
import type { BookDeskSceneController } from '../book/Scene';
import { BOOK_MARK_SRC } from '../book/layout';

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
      aria-label="Portfolio case studies"
    >
      <div class="book3d-shell" id="book3d-shell">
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
            <span class="book3d-brand">
              <img class="book3d-brand-mark" src="${BOOK_MARK_SRC}" alt="Deploy Studio" width="30" height="30" />
              <span aria-hidden="true">@deploystudio</span>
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

          <select class="book3d-project-select" id="book3d-project-select" aria-label="Switch case study">
            ${PORTFOLIO_PROJECTS.map((project, index) =>
              `<option value="${index}">${project.tabNum} · ${project.tabTitle}</option>`
            ).join('')}
          </select>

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

        <!-- Overhead Architectural Desk + 3D Hardcover Book WebGL Stage -->
        <div
          class="book3d-canvas-host"
          id="book3d-canvas-host"
          tabindex="0"
          role="region"
          aria-label="Portfolio book. Scroll, drag pages, or use the Left and Right arrow keys to turn pages."
        >
          <div class="book3d-opening" aria-hidden="true">
            <img src="${BOOK_MARK_SRC}" alt="" width="54" height="54" />
          </div>
          <article class="book3d-reader" id="book3d-reader" aria-label="Case study page" tabindex="0"></article>
          <div class="book3d-film" id="book3d-film" hidden>
            <video id="book3d-video-el" controls loop muted playsinline preload="none" width="1600" height="1000"></video>
            <a class="book3d-film-error" id="book3d-film-error" hidden>Open video file</a>
          </div>
        </div>

        <footer class="book3d-hud-bottom" id="book3d-hud-bottom">
          <div class="book3d-page-caption">
            <strong id="book3d-stage-readout"></strong>
            <p id="book3d-page-caption"></p>
          </div>
          <div class="book3d-bottom-controls">
            <div class="book3d-nav-dock" role="group" aria-label="Book page controls">
              <button type="button" class="book3d-step-btn" id="book3d-prev-btn" aria-label="Previous page">
                <span aria-hidden="true">&larr;</span>
              </button>
              <select class="book3d-page-select" id="book3d-page-select" aria-label="Jump to page"></select>
              <button type="button" class="book3d-step-btn" id="book3d-next-btn" aria-label="Next page">
                <span aria-hidden="true">&rarr;</span>
              </button>
            </div>
            <div class="book3d-project-extras">
              <a class="book3d-extra-pill" id="book3d-full-image" target="_blank" rel="noopener noreferrer" hidden>
                Full-size image <span aria-hidden="true">&#8599;</span>
              </a>
              <button type="button" class="book3d-extra-pill" id="book3d-reader-toggle" aria-controls="book3d-reader" aria-pressed="false" hidden>Read brief</button>
              <div class="book3d-project-extras" id="book3d-project-extras"></div>
            </div>
          </div>
          <div class="sr-only" id="book3d-live-status" role="status"></div>
        </footer>

      </div>
    </dialog>
  `;
}

export function initLinusGalleryModal(
  onRequestAudit: (triggerEl?: HTMLElement | null) => void
): LinusGalleryController {
  const dialog = document.getElementById('lr-project-dialog') as HTMLDialogElement | null;
  const canvasHost = document.getElementById('book3d-canvas-host');
  const stageReadout = document.getElementById('book3d-stage-readout')!;
  const pageCaption = document.getElementById('book3d-page-caption')!;
  const pageSelect = document.querySelector<HTMLSelectElement>('#book3d-page-select')!;
  const projectSelect = document.querySelector<HTMLSelectElement>('#book3d-project-select')!;
  const controls = document.getElementById('book3d-hud-bottom')!;
  const prevBtn = document.querySelector<HTMLButtonElement>('#book3d-prev-btn')!;
  const nextBtn = document.querySelector<HTMLButtonElement>('#book3d-next-btn')!;
  const fullImage = document.querySelector<HTMLAnchorElement>('#book3d-full-image')!;
  const reader = document.getElementById('book3d-reader')!;
  const readerToggle = document.querySelector<HTMLButtonElement>('#book3d-reader-toggle')!;
  const liveStatus = document.getElementById('book3d-live-status')!;
  const extrasHost = document.getElementById('book3d-project-extras');
  const filmHost = document.getElementById('book3d-film')!;
  const videoEl = document.querySelector<HTMLVideoElement>('#book3d-video-el')!;
  const filmError = document.querySelector<HTMLAnchorElement>('#book3d-film-error')!;

  if (!dialog || !canvasHost) {
    return { openProject: () => {}, close: () => {} };
  }

  let currentProjectIdx = 0;
  let stage = 1;
  let sceneCtrl: BookDeskSceneController | null = null;
  let sceneBootPromise: Promise<void> | null = null;
  let sceneStatus: 'loading' | 'ready' | 'fallback' = 'loading';
  let announceTimer = 0;
  let readBrief = false;

  const getProject = () => PORTFOLIO_PROJECTS[currentProjectIdx];
  const getLastStage = () => getProject().screens.length + 2;

  const hideFilm = () => {
    if (filmHost.contains(document.activeElement) && dialog.open) {
      canvasHost.focus({ preventScroll: true });
    }
    filmHost.hidden = true;
    videoEl.pause();
  };

  const showFilm = (frame?: DOMRectReadOnly) => {
    if (!dialog.open || dialog.hasAttribute('data-closing')) return;
    const project = getProject();
    const { src, label } = project.film;
    filmHost.classList.toggle('is-on-page', Boolean(frame));
    if (frame) {
      filmHost.style.setProperty('--film-x', `${frame.x}px`);
      filmHost.style.setProperty('--film-y', `${frame.y}px`);
      filmHost.style.setProperty('--film-w', `${frame.width}px`);
      filmHost.style.setProperty('--film-h', `${frame.height}px`);
    }
    if (!filmHost.hidden && videoEl.getAttribute('src') === src) return;

    filmHost.hidden = false;
    videoEl.muted = true;
    videoEl.setAttribute('aria-label', `${project.tabTitle} ${label.toLowerCase()}`);
    videoEl.poster = project.screens[0].src;
    filmError.hidden = true;
    filmError.href = src;
    if (videoEl.getAttribute('src') !== src || videoEl.error) videoEl.src = src;
    else videoEl.currentTime = 0;
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      void videoEl.play().catch(() => {
        if (!filmHost.hidden && videoEl.error) filmError.hidden = false;
      });
    }
  };

  const syncFilmFrame = (frame: DOMRectReadOnly | null) => {
    if (frame) showFilm(frame);
    else if (!filmHost.hidden) hideFilm();
  };

  const syncBriefFrame = (frame: DOMRectReadOnly | null) => {
    const visible = Boolean(frame && readBrief && dialog.open);
    canvasHost.classList.toggle('is-reading', visible);
    if (!frame || !visible) return;
    reader.style.setProperty('--brief-x', `${frame.x}px`);
    reader.style.setProperty('--brief-y', `${frame.y}px`);
    reader.style.setProperty('--brief-w', `${frame.width}px`);
    reader.style.setProperty('--brief-h', `${frame.height}px`);
  };

  const setReadBrief = (active: boolean) => {
    readBrief = active;
    sceneCtrl?.setBriefMode(active);
    if (!active) syncBriefFrame(null);
  };

  videoEl.addEventListener('error', () => {
    if (!filmHost.hidden) filmError.hidden = false;
  });

  const updateProjectUI = (project: PortfolioProject, normIdx: number) => {
    dialog.querySelectorAll<HTMLButtonElement>('[data-lr-switch]').forEach((btn) => {
      const bIdx = Number(btn.dataset.lrSwitch || '0');
      const active = bIdx === normIdx;
      btn.classList.toggle('is-active', active);
      if (active) {
        btn.setAttribute('aria-current', 'true');
        btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      } else {
        btn.removeAttribute('aria-current');
      }
    });

    projectSelect.value = String(normIdx);

    if (extrasHost) {
      const buttons = [`
        <button type="button" class="book3d-extra-pill" data-open-film>
          <span aria-hidden="true">&#9654;</span>
          <span>${project.film.label}</span>
        </button>
      `];
      if (project.systemDocId) {
        buttons.push(`
          <button
            type="button"
            class="book3d-extra-pill is-accent-pill"
            data-open-system-doc="${project.systemDocId}"
          >
            <span>System doc &amp; screenshots</span>
            <span aria-hidden="true">&#8599;</span>
          </button>
        `);
      }
      if (project.handoverPdf) {
        buttons.push(`
          <a
            class="book3d-extra-pill"
            href="${project.handoverPdf}"
            target="_blank"
            rel="noopener noreferrer"
          >
            <span>PDF Guide</span>
            <span aria-hidden="true">&#8599;</span>
          </a>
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

  const renderReader = () => {
    if (sceneStatus !== 'fallback' && !readBrief) return;
    const project = getProject();
    const screen = project.screens[stage - 2];

    if (stage === getLastStage()) {
      reader.replaceChildren();
    } else if (screen) {
      if (screen.videoSrc) {
        const vid = document.createElement('video');
        vid.src = screen.videoSrc;
        vid.poster = screen.src;
        vid.muted = true;
        vid.defaultMuted = true;
        vid.loop = true;
        vid.playsInline = true;
        vid.controls = true;
        vid.width = 1600;
        vid.height = 1000;
        vid.setAttribute('aria-label', `${project.tabTitle} — ${screen.label}`);
        reader.replaceChildren(vid);
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          void vid.play().catch(() => {});
        }
      } else {
        const img = new Image();
        img.src = screen.src;
        img.alt = `${project.tabTitle} — ${screen.label}`;
        reader.replaceChildren(img);
      }
    } else if (stage === 1) {
      reader.innerHTML = `
        <div class="book3d-reader-brief">
          <h2>${project.title}</h2>
          <p>${project.summary}</p>
          <h3>The challenge</h3>
          <p>${project.challenge}</p>
          <h3>Inside the project</h3>
          <dl>${project.metrics.map(({ value, label }) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>
          <ul>${project.features.map(({ title, detail }) => `<li><strong>${title}</strong><p>${detail}</p></li>`).join('')}</ul>
          <p>${project.stack.join(' · ')}</p>
        </div>
      `;
    } else {
      reader.innerHTML = `<div class="book3d-reader-cover"><img src="${BOOK_MARK_SRC}" alt="Deploy Studio" width="72" height="72" /><h2>${project.tabTitle}</h2><p>${project.tabSub}</p></div>`;
    }
    reader.scrollTop = 0;
  };

  const syncPage = (nextStage: number) => {
    stage = nextStage;
    const project = getProject();
    const screen = project.screens[stage - 2];
    const isFilm = stage === getLastStage();
    const opening = sceneStatus === 'loading';
    canvasHost.classList.toggle('is-loading', opening);
    canvasHost.setAttribute('aria-busy', String(opening));
    const title = opening ? 'Opening case study' : screen?.label ??
      (isFilm ? project.film.label : stage === 1 ? 'Project overview' : 'Front cover');
    const folio = screen ? `${stage - 1} / ${project.screens.length} · ` : '';
    stageReadout.textContent = `${folio}${title}`;
    pageCaption.textContent = screen?.caption ?? (isFilm ? `${project.tabTitle} · ${project.film.duration}` : stage === 1 ? project.title : project.tabTitle);
    controls.style.setProperty('--book-progress', String(stage / getLastStage()));
    const filmShortcut = extrasHost?.querySelector<HTMLButtonElement>('[data-open-film]');
    if (filmShortcut) filmShortcut.hidden = isFilm;
    if (!isFilm) hideFilm();
    else if (sceneStatus === 'fallback') showFilm();
    fullImage.hidden = !screen;
    if (screen) {
      fullImage.href = screen.videoSrc ?? screen.src;
      fullImage.innerHTML = screen.videoSrc
        ? 'Full-size reel <span aria-hidden="true">&#8599;</span>'
        : 'Full-size image <span aria-hidden="true">&#8599;</span>';
    } else {
      fullImage.removeAttribute('href');
    }
    nextBtn.disabled = stage === getLastStage();
    prevBtn.disabled = stage === 0;
    pageSelect.value = String(stage);
    if (stage !== 1 && readBrief) setReadBrief(false);
    readerToggle.hidden = stage !== 1 || sceneStatus !== 'ready';
    readerToggle.setAttribute('aria-pressed', String(readBrief));
    readerToggle.textContent = readBrief ? 'Back to book' : 'Read brief';
    renderReader();

    const announcement = opening ? title : `${folio}${title}. ${screen?.caption ?? ''}`;
    window.clearTimeout(announceTimer);
    announceTimer = window.setTimeout(() => {
      liveStatus.textContent = `${project.tabTitle}. ${announcement}`;
    }, 200);
  };

  const goToStage = (nextStage: number) => {
    if (sceneCtrl) sceneCtrl.goToStage(nextStage);
    if (!sceneCtrl || readBrief) syncPage(nextStage);
  };

  const step = (direction: 1 | -1) => {
    if (sceneCtrl && !readBrief) sceneCtrl.step(direction);
    else goToStage(Math.max(0, Math.min(getLastStage(), stage + direction)));
  };

  const selectProject = (idx: number) => {
    const count = PORTFOLIO_PROJECTS.length;
    currentProjectIdx = ((idx % count) + count) % count;
    const project = getProject();
    updateProjectUI(project, currentProjectIdx);
    pageSelect.replaceChildren(
      ...['Front cover', 'Project overview', ...project.screens.map((screen, index) =>
        `${String(index + 1).padStart(2, '0')} · ${screen.label}`
      ), project.film.label].map((label, index) => new Option(label, String(index)))
    );
    setReadBrief(false);

    if (sceneCtrl) {
      sceneCtrl.resume();
      syncPage(sceneCtrl.setProject(project, 1));
    } else {
      syncPage(1);
      if (!sceneBootPromise) {
        sceneBootPromise = import('../book/Scene').then(({ createBookDeskScene }) => {
          sceneCtrl = createBookDeskScene(
            canvasHost, getProject(), stage, syncPage, syncFilmFrame, syncBriefFrame,
            () => {
              sceneStatus = 'ready';
              canvasHost.classList.add('is-3d-ready');
              if (sceneCtrl && dialog.open) syncPage(sceneCtrl.getStage());
            }
          );
          if (!dialog.open || dialog.hasAttribute('data-closing')) sceneCtrl.pause();
        }).catch((error: unknown) => {
          sceneStatus = 'fallback';
          canvasHost.classList.add('has-reader-fallback');
          if (dialog.open && !dialog.hasAttribute('data-closing')) syncPage(stage);
          console.warn('The portfolio book is using the image reader.', error);
        });
      }
    }
    canvasHost.focus({ preventScroll: true });
  };

  pageSelect.addEventListener('change', () => goToStage(Number(pageSelect.value)));
  projectSelect.addEventListener('change', () => selectProject(Number(projectSelect.value)));
  readerToggle.addEventListener('click', () => {
    setReadBrief(!readBrief);
    syncPage(stage);
  });

  dialog.addEventListener('keydown', (event) => {
    if (event.altKey || event.metaKey || event.ctrlKey ||
      (event.target instanceof HTMLElement && event.target.closest('select, video, .book3d-edition-tabs, .book3d-reader'))) return;
    if (event.key === 'ArrowLeft' || event.key === 'PageUp') step(-1);
    else if (event.key === 'ArrowRight' || event.key === 'PageDown') step(1);
    else if (event.key === 'Home') goToStage(0);
    else if (event.key === 'End') goToStage(getLastStage());
    else return;
    event.preventDefault();
  });

  const openProject = (idx: number) => {
    if (!dialog.open) {
      dialog.showModal();
    }
    selectProject(idx);
  };

  const close = () => {
    hideFilm();
    window.clearTimeout(announceTimer);
    sceneCtrl?.pause();
    dialog.returnValue = '';
    void closeTopLayer(dialog);
  };

  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });

  dialog.addEventListener('close', () => {
    hideFilm();
    sceneCtrl?.pause();
    dialog.returnValue = '';
  });

  dialog.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    if (target.closest('[data-open-film]')) {
      canvasHost.focus({ preventScroll: true });
      goToStage(getLastStage());
      return;
    }

    if (target.closest('[data-open-system-doc]')) {
      hideFilm();
      sceneCtrl?.pause();
      const sysDialog = document.getElementById('komasha-doc-dialog');
      sysDialog?.addEventListener(
        'close',
        () => {
          if (dialog.open && !dialog.hasAttribute('data-closing')) {
            sceneCtrl?.resume();
          }
        },
        { once: true }
      );
      return;
    }

    if (target.closest('[data-lr-close]')) {
      close();
      return;
    }

    const switchBtn = target.closest<HTMLElement>('[data-lr-switch]');
    if (switchBtn) {
      const nextIdx = Number(switchBtn.dataset.lrSwitch || '0');
      selectProject(nextIdx);
      return;
    }

    if (target.closest('#book3d-prev-btn')) {
      step(-1);
      return;
    }

    if (target.closest('#book3d-next-btn')) {
      step(1);
      return;
    }

    const startBtn = target.closest<HTMLElement>('[data-lr-start-project]');
    if (startBtn) {
      hideFilm();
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
