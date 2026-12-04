import { SITE_CONFIG } from '../config/siteConfig';

export interface ModalsController {
  openFilm: (triggerEl?: HTMLElement | null) => void;
  openLegal: (kind: 'impressum' | 'datenschutz', triggerEl?: HTMLElement | null) => void;
}

export function renderModalsHTML(): string {
  const { filmModal, legal } = SITE_CONFIG;
  return `
    <!-- Portal shockwave burst layer -->
    <div id="portal-burst-layer" class="portal-burst-layer" aria-hidden="true"></div>

    <!-- Watch the Film / Chapters Modal -->
    <dialog id="film-dialog" class="zeroth-dialog" aria-labelledby="film-dialog-title">
      <div class="dialog-panel dialog-panel-wide">
        <div class="dialog-glow-rim" aria-hidden="true"></div>
        <div class="dialog-header">
          <div>
            <div class="eyebrow">SCROLL STORY OVERVIEW</div>
            <h2 id="film-dialog-title" class="dialog-title">${filmModal.title}</h2>
          </div>
          <button type="button" class="dialog-close" data-close-dialog aria-label="Close chapters modal">&times;</button>
        </div>
        <p class="dialog-subtitle">${filmModal.subtitle}</p>
        <div class="film-chapters">
          ${filmModal.chapters
            .map(
              (ch, i) => `
            <button type="button" class="film-chapter-btn" data-chapter-idx="${i}">
              <span class="fc-time">${ch.time}</span>
              <span class="fc-label">${ch.label}</span>
              <span class="fc-summary">${ch.summary}</span>
            </button>
          `
            )
            .join('')}
        </div>
      </div>
    </dialog>

    <!-- Legal Modal -->
    <dialog id="legal-dialog" class="zeroth-dialog" aria-labelledby="legal-dialog-title">
      <div class="dialog-panel">
        <div class="dialog-glow-rim" aria-hidden="true"></div>
        <div class="dialog-header">
          <div>
            <div class="eyebrow">LEGAL</div>
            <h2 id="legal-dialog-title" class="dialog-title">${legal.impressumTitle}</h2>
          </div>
          <button type="button" class="dialog-close" data-close-dialog aria-label="Close legal notice">&times;</button>
        </div>
        <div id="legal-dialog-body" class="legal-dialog-body"></div>
      </div>
    </dialog>
  `;
}

export function initModalsAndForms(onJumpToChapter: (chapterIdx: number) => void): ModalsController {
  const burstLayer = document.getElementById('portal-burst-layer')!;
  const filmDialog = document.getElementById('film-dialog') as HTMLDialogElement;
  const legalDialog = document.getElementById('legal-dialog') as HTMLDialogElement;
  const legalTitle = document.getElementById('legal-dialog-title')!;
  const legalBody = document.getElementById('legal-dialog-body')!;

  const isReduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Trigger a luminous DEPLOY-cyan portal shockwave from the exact clicked button & morph dialog open
  const openDialogWithPortal = (dlg: HTMLDialogElement, triggerEl?: HTMLElement | null) => {
    const panel = dlg.querySelector<HTMLElement>('.dialog-panel');
    if (triggerEl && !isReduced()) {
      const r = triggerEl.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;

      // Spawn expanding shockwave ring + glow burst from button center
      const wave = document.createElement('div');
      wave.className = 'portal-shockwave';
      wave.style.left = `${cx}px`;
      wave.style.top = `${cy}px`;
      burstLayer.appendChild(wave);
      window.setTimeout(() => wave.remove(), 750);

      // Compute transform-origin relative to viewport center so panel unfolds out of the clicked button
      const ox = cx - window.innerWidth / 2;
      const oy = cy - window.innerHeight / 2;
      if (panel) {
        panel.style.setProperty('--origin-x', `${(ox * 0.38).toFixed(0)}px`);
        panel.style.setProperty('--origin-y', `${(oy * 0.38).toFixed(0)}px`);
      }
    } else if (panel) {
      panel.style.setProperty('--origin-x', '0px');
      panel.style.setProperty('--origin-y', '22px');
    }

    dlg.classList.remove('is-closing');
    if (!dlg.open) dlg.showModal();
    requestAnimationFrame(() => {
      dlg.classList.add('is-open');
    });
  };

  const closeDialogSmoothly = (dlg: HTMLDialogElement) => {
    if (!dlg.open) return;
    if (isReduced()) {
      dlg.classList.remove('is-open', 'is-closing');
      dlg.close();
      return;
    }
    dlg.classList.remove('is-open');
    dlg.classList.add('is-closing');
    window.setTimeout(() => {
      dlg.classList.remove('is-closing');
      if (dlg.open) dlg.close();
    }, 240);
  };

  [filmDialog, legalDialog].forEach((dlg) => {
    dlg.querySelectorAll('[data-close-dialog]').forEach((btn) => {
      btn.addEventListener('click', () => closeDialogSmoothly(dlg));
    });
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) closeDialogSmoothly(dlg);
    });
    dlg.addEventListener('cancel', (e) => {
      e.preventDefault();
      closeDialogSmoothly(dlg);
    });
  });

  filmDialog.querySelectorAll<HTMLButtonElement>('.film-chapter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.chapterIdx || '0');
      closeDialogSmoothly(filmDialog);
      onJumpToChapter(idx);
    });
  });

  return {
    openFilm(triggerEl) {
      openDialogWithPortal(filmDialog, triggerEl);
    },
    openLegal(kind, triggerEl) {
      const { legal } = SITE_CONFIG;
      legalTitle.textContent = kind === 'impressum' ? legal.impressumTitle : legal.datenschutzTitle;
      const paragraphs = kind === 'impressum' ? legal.impressumBody : legal.datenschutzBody;
      legalBody.innerHTML = paragraphs.map((p) => `<p>${p}</p>`).join('');
      openDialogWithPortal(legalDialog, triggerEl);
    },
  };
}
