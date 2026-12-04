/**
 * KOMASHA — Interactive System Architecture, Screenshots & Handover Dossier Modal
 *
 * Presents the complete engineering architecture, 5 autoplaying scroll-choreographed
 * storefront reels, 8-portal directory, 18-module Admin ERP, Moderator Specialist Desk,
 * Printable COD Invoices, 5 automated branded HTML emails, and closed-app push alerts,
 * plus direct access to the 21-page illustrated PDF handover guide.
 */

export interface SystemDocController {
  open: () => void;
  close: () => void;
}

interface DocFigure {
  src: string;
  kicker: string;
  title: string;
  caption: string;
  width: number;
  height: number;
}

const DOC_VIDEOS = [
  {
    num: '01',
    route: 'komasha.vercel.app/',
    title: 'Interactive 3D Hanging Rail Home',
    detail:
      'Physics-driven 3D brass rail where carpets respond smoothly to cursor and touch swipes, displaying EGP pricing, wishlist hearts, and a 3D Quick-View flip drawer.',
    videoSrc: './portfolio/komasha/01-hanging-rail.mp4',
    posterSrc: './portfolio/komasha/01-hanging-rail-poster.jpg',
    eager: true,
  },
  {
    num: '02',
    route: 'komasha.vercel.app/shop',
    title: 'Cabin Gallery & 3D Fitment Showroom',
    detail:
      'Filter by Vehicle Make (Porsche, Mercedes-Benz, BMW, Range Rover) or weave, inspect 3D hanging previews, choose Hanging vs Floor-Mounted Pedal cuts, and sync favorites.',
    videoSrc: './portfolio/komasha/02-cabin-shop.mp4',
    posterSrc: './portfolio/komasha/02-cabin-shop-poster.jpg',
    eager: true,
  },
  {
    num: '03',
    route: 'komasha.vercel.app/customize',
    title: '4-Step Bespoke Customize Studio',
    detail:
      'Custom Car Mats, Wall-Hanged Tapestries, and Floor Rugs configurator with client cabin photo compression, monogramming, live COD summary, and auto-dispatch to the first free Moderator.',
    videoSrc: './portfolio/komasha/03-customize-studio.mp4',
    posterSrc: './portfolio/komasha/03-customize-studio-poster.jpg',
    eager: false,
  },
  {
    num: '04',
    route: 'komasha.vercel.app/story',
    title: 'Scroll-Choreographed Komasha Story',
    detail:
      'Editorial brand storytelling with a 3D floating carpet traveling along a scroll-driven ribbon curve across 4 craftsmanship chapters — 100% editable live from Admin.',
    videoSrc: './portfolio/komasha/04-atelier-story.mp4',
    posterSrc: './portfolio/komasha/04-atelier-story-poster.jpg',
    eager: false,
  },
  {
    num: '05',
    route: 'komasha.vercel.app/partners',
    title: 'B2B Dealerships & Collector Commissions',
    detail:
      'Scroll-animated 3D Persian tapestry draping over a matte-black coupe, supercar collector commission showcase (Porsche 911 GT3 RS), and B2B showroom wholesale gateway.',
    videoSrc: './portfolio/komasha/05-b2b-partners.mp4',
    posterSrc: './portfolio/komasha/05-b2b-partners-poster.jpg',
    eager: false,
  },
];

const DOC_ERP_FIGURES: DocFigure[] = [
  {
    src: './portfolio/komasha/doc-admin-overview.jpg',
    kicker: 'ADMIN ERP · MODULE 01',
    title: 'Operations Overview & Delivered COD Accounting',
    caption:
      'Live KPIs (24h, 7d, 30d, All Time). Collected COD Revenue & Realized Profit strictly count Delivered orders while Pending COD tracks uncollected courier cash separately, paired with Return Request banners and Needs Attention queues.',
    width: 1360,
    height: 851,
  },
  {
    src: './portfolio/komasha/admin-erp-modules.jpg',
    kicker: 'ADMIN ERP · 18-MODULE NAVIGATION',
    title: 'Full 4-Pillar Back-Office Suite (/admin)',
    caption:
      'Unified sidebar spanning Commerce, Catalog, Operations, and Business — complete with 1-click "Install Ops App" PWA setup, closed-app push alert activation, and Ctrl/⌘+K tool search.',
    width: 1800,
    height: 1125,
  },
  {
    src: './portfolio/komasha/doc-stock-orders.jpg',
    kicker: 'ADMIN ERP · MODULE 02',
    title: 'Stock Orders, Courier CSV & Good/Damaged Returns',
    caption:
      'End-to-end order lifecycle with Courier CSV export, manual WhatsApp/phone order entry, and 2-path return resolution: "Not Damaged (Restock & Deduct Revenue)" vs "Damaged (Write-Off / No Restock)".',
    width: 1360,
    height: 852,
  },
  {
    src: './portfolio/komasha/doc-cod-invoice.jpg',
    kicker: 'PRINTABLE DOCUMENT · 1-CLICK RECEIPT',
    title: 'Official Printable KOMASHA COD Invoice',
    caption:
      'Generated in 1 click from any Stock Order row — includes KOMASHA Crest, Order ID, client Egypt address, vehicle fitment spec, pedal cut SKU, promo code discount, courier fee, and exact doorstep COD payable.',
    width: 1140,
    height: 797,
  },
  {
    src: './portfolio/komasha/doc-catalog-studios.jpg',
    kicker: 'ADMIN ERP · MODULES 07 & 08',
    title: 'Add New Product Studio & Live Custom Pricing Editor',
    caption:
      'Left: Dedicated publisher with Live Storefront Preview, inline category CRUD, and Auto-Hanger walnut clamp mounting. Right: Real-time tier, badge, and EGP pricing editor for /customize.',
    width: 1506,
    height: 440,
  },
  {
    src: './portfolio/komasha/doc-checkout-account.jpg',
    kicker: 'CLIENT FLOW · /CHECKOUT & /ACCOUNT',
    title: 'Auto-Saved Egypt COD Checkout & 6-Step Client Portal',
    caption:
      'One-time saved Egyptian governorate/vehicle prefill, live Free Courier progress bar, atomic inventory deduction, and a unified Client Account tracking both Ready-Stock and Custom Atelier proofs.',
    width: 1506,
    height: 434,
  },
];

const DOC_MOD_FIGURES: DocFigure[] = [
  {
    src: './portfolio/komasha/doc-moderator-desk.jpg',
    kicker: 'SPECIALIST PORTAL · /MODERATOR',
    title: 'Dark-Mode Custom Order Specialist Desk',
    caption:
      'Moderators see strictly their assigned bespoke commissions with 1-tap WhatsApp/Call client buttons, reference cabin photos, Final Design Proof upload, and the interactive 6-step pipeline.',
    width: 1360,
    height: 852,
  },
  {
    src: './portfolio/komasha/doc-moderator-ledger.jpg',
    kicker: 'ADMIN ERP · MODULE 12',
    title: 'Moderator Commission Ledger & Multi-Admin Access Control',
    caption:
      'Configure fixed EGP/order or % commission rates and queue caps. Commissions credit automatically when an order hits Completed & Delivered; owners can record payouts or promote/revoke Admins live.',
    width: 1360,
    height: 845,
  },
];

const DOC_SMART_FIGURES: DocFigure[] = [
  {
    src: './portfolio/komasha/doc-branded-emails.jpg',
    kicker: 'AUTOMATED SMTP · 5 LUXURY TEMPLATES',
    title: 'Dark-and-Gold Branded HTML Transactional Emails',
    caption:
      'Automatically dispatches Welcome, COD Order Confirmation, Order & Return Status Updates, Custom Atelier 48h SLA Confirmation, and Back-in-Stock Priority Alerts whenever stock rises from 0 to 1+.',
    width: 1506,
    height: 757,
  },
  {
    src: './portfolio/komasha/doc-push-alert.jpg',
    kicker: 'WEB PUSH VAPID · CLOSED-APP ALERTS',
    title: 'Real-Time iOS & Android Lock-Screen Push Notifications',
    caption:
      'Installable KOMASHA Ops PWA delivers instant lock-screen alerts even when the browser is closed across 7 live events: New COD Order, New Custom Order, Client Sign-Up, Moderator Proof, Return Request, Verified Review, and Out-of-Stock.',
    width: 1120,
    height: 1400,
  },
];

const ALL_FIGURES: DocFigure[] = [...DOC_ERP_FIGURES, ...DOC_MOD_FIGURES, ...DOC_SMART_FIGURES];

function renderFigureCard(fig: DocFigure, globalIdx: number): string {
  return `
    <figure class="kdoc-fig-card">
      <button
        type="button"
        class="kdoc-fig-btn"
        data-kdoc-zoom="${globalIdx}"
        aria-label="Inspect full screenshot: ${fig.title}"
      >
        <img
          src="${fig.src}"
          alt="${fig.title}"
          width="${fig.width}"
          height="${fig.height}"
          loading="lazy"
          decoding="async"
        />
        <span class="kdoc-fig-zoom-pill" aria-hidden="true">Click to enlarge &#8599;</span>
      </button>
      <figcaption class="kdoc-fig-body">
        <span class="kdoc-fig-kicker">${fig.kicker}</span>
        <h4>${fig.title}</h4>
        <p>${fig.caption}</p>
      </figcaption>
    </figure>
  `;
}

export function renderKomashaSystemDocHTML(): string {
  return `
    <dialog
      id="komasha-doc-dialog"
      class="kdoc-dialog"
      aria-labelledby="kdoc-main-title"
    >
      <div class="kdoc-shell">
        <!-- Sticky Executive Dossier Topbar -->
        <header class="kdoc-topbar">
          <div class="kdoc-topbar-left">
            <button type="button" class="kdoc-back-btn" data-kdoc-close>
              <span aria-hidden="true">&larr;</span> Back
            </button>
            <div class="kdoc-doc-badge">
              <span class="kdoc-dot" aria-hidden="true"></span>
              <span>KOMASHA &middot; SYSTEM ARCHITECTURE &amp; HANDOVER DOC</span>
            </div>
          </div>

          <nav class="kdoc-jump-nav" aria-label="System documentation sections">
            <a href="#kdoc-sec-reels">01 Motion Reels</a>
            <a href="#kdoc-sec-portals">02 Portals</a>
            <a href="#kdoc-sec-erp">03 18-Module ERP</a>
            <a href="#kdoc-sec-moderator">04 Moderator Desk</a>
            <a href="#kdoc-sec-engine">05 Smart Engine</a>
          </nav>

          <div class="kdoc-topbar-right">
            <a
              class="kdoc-pill-link"
              href="./portfolio/komasha/komasha-handover-guide.pdf"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>21-Page PDF</span>
              <span aria-hidden="true">&#8599;</span>
            </a>
            <a
              class="kdoc-pill-primary"
              href="https://komasha.vercel.app"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>Live Platform</span>
              <span aria-hidden="true">&#8599;</span>
            </a>
            <button type="button" class="kdoc-close-btn" data-kdoc-close aria-label="Close system documentation">
              &times;
            </button>
          </div>
        </header>

        <!-- Scrollable Executive System Specification & Annotated Atlas -->
        <div class="kdoc-scroll" id="kdoc-scroll">
          <div class="kdoc-container">
            <!-- Hero Blueprint Summary -->
            <section class="kdoc-hero" aria-labelledby="kdoc-main-title">
              <div class="kdoc-eyebrow">DEPLOY FLAGSHIP BUILD &middot; CAIRO, EGYPT &middot; PRODUCTION LIVE</div>
              <h1 id="kdoc-main-title" class="kdoc-title">
                KOMASHA — 3D Scroll-Choreographed Luxury Storefront, Bespoke Studio &amp; 18-Module ERP.
              </h1>
              <p class="kdoc-lead">
                Engineered end-to-end by DEPLOY for <strong>KOMASHA Innovative Textile Art</strong>: uniting a physics-driven 3D brass carpet rail, scroll-animated heritage &amp; B2B collector pages, a 4-step bespoke cabin configurator, an 18-module company ERP with 1-click printable COD invoices, an isolated Moderator commission desk, 5 automated dark-and-gold HTML emails, and real-time closed-app lock-screen push notifications.
              </p>

              <div class="kdoc-kpi-strip">
                <div class="kdoc-kpi">
                  <strong>8 Live Portals</strong>
                  <span>3D Shop, Studio, B2B, Client, Admin &amp; Moderator</span>
                </div>
                <div class="kdoc-kpi">
                  <strong>18 ERP Modules</strong>
                  <span>Commerce, Catalog, HR, Supply Chain &amp; Live P&amp;L</span>
                </div>
                <div class="kdoc-kpi">
                  <strong>48h Proof SLA</strong>
                  <span>Auto-Dispatched First-Free Specialist Queue</span>
                </div>
                <div class="kdoc-kpi">
                  <strong>5 Emails + 7 Push</strong>
                  <span>Branded SMTP + Closed-App iOS/Android VAPID</span>
                </div>
              </div>

              <div class="kdoc-stack-row" aria-label="Technology stack">
                <span>Next.js 16</span>
                <span>React 19</span>
                <span>Three.js / WebGL Physics</span>
                <span>Scroll Choreography</span>
                <span>Firebase Auth &amp; Firestore</span>
                <span>Web Push PWA (VAPID)</span>
                <span>Automated Branded HTML Emails</span>
                <span>EN / AR Schema.org JSON-LD SEO</span>
                <span>Vercel Edge</span>
              </div>
            </section>

            <!-- SECTION 01: 5 AUTO-PLAYING SCROLL-ANIMATED MOTION REELS -->
            <section id="kdoc-sec-reels" class="kdoc-section" aria-labelledby="kdoc-h-reels">
              <div class="kdoc-sec-head">
                <span class="kdoc-sec-num">SECTION 01 &middot; LIVE AUTOPLAY REELS</span>
                <h2 id="kdoc-h-reels">Scroll-Animated Storefront, Bespoke Studio &amp; B2B Commissions</h2>
                <p>Every public KOMASHA experience is choreographed to scroll and pointer physics — recorded directly from the live production build.</p>
              </div>

              <div class="kdoc-video-grid">
                ${DOC_VIDEOS.map(
                  (v, idx) => `
                  <article class="kdoc-video-card ${idx === 0 ? 'is-featured' : ''}">
                    <div class="kdoc-video-frame">
                      <video
                        autoplay
                        loop
                        muted
                        playsinline
                        ${v.eager ? 'preload="metadata"' : 'loading="lazy" preload="metadata"'}
                        width="1600"
                        height="1000"
                        poster="${v.posterSrc}"
                        src="${v.videoSrc}"
                      ></video>
                      <span class="kdoc-live-chip">● AUTOPLAY &middot; ${v.num}</span>
                    </div>
                    <div class="kdoc-video-meta">
                      <span class="kdoc-route-tag">${v.route}</span>
                      <h3>${v.title}</h3>
                      <p>${v.detail}</p>
                    </div>
                  </article>
                `
                ).join('')}
              </div>
            </section>

            <!-- SECTION 02: 8-PORTAL DIRECTORY TABLE -->
            <section id="kdoc-sec-portals" class="kdoc-section" aria-labelledby="kdoc-h-portals">
              <div class="kdoc-sec-head">
                <span class="kdoc-sec-num">SECTION 02 &middot; PLATFORM TOPOLOGY</span>
                <h2 id="kdoc-h-portals">Complete 8-Portal Production Directory</h2>
                <p>Public luxury commerce routes, authenticated customer tracking, and role-isolated internal operations workspaces.</p>
              </div>

              <div class="kdoc-table-wrap">
                <table class="kdoc-table">
                  <caption class="sr-only">KOMASHA live routes, portals, and system capabilities</caption>
                  <thead>
                    <tr>
                      <th scope="col">Portal / Surface</th>
                      <th scope="col">Live Route</th>
                      <th scope="col">Core System Responsibility</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th scope="row">3D Hanging Rail Home</th>
                      <td><code>komasha.vercel.app/</code></td>
                      <td>Interactive 3D brass rail showroom with swipe physics, EGP tags, wishlist sync &amp; 3D Quick-View flip drawer</td>
                    </tr>
                    <tr>
                      <th scope="row">Ready-Stock Cabin Gallery</th>
                      <td><code>komasha.vercel.app/shop</code></td>
                      <td>Vehicle-make &amp; weave filtering, Hanging vs Floor-Mounted Pedal selector, lookbook lightbox &amp; restock alerts</td>
                    </tr>
                    <tr>
                      <th scope="row">Bespoke Customize Studio</th>
                      <td><code>komasha.vercel.app/customize</code></td>
                      <td>4-step Car Mats, Tapestries &amp; Floor Rugs builder with client photo compression &amp; First-Free Moderator assignment</td>
                    </tr>
                    <tr>
                      <th scope="row">Komasha Story (CMS)</th>
                      <td><code>komasha.vercel.app/story</code></td>
                      <td>Scroll-animated 3D carpet heritage narrative — headlines, milestones &amp; photos editable live from Admin</td>
                    </tr>
                    <tr>
                      <th scope="row">Our Partners (B2B)</th>
                      <td><code>komasha.vercel.app/partners</code></td>
                      <td>Draped 3D supercar tapestry reveal, collector commissions &amp; B2B dealership wholesale onboarding</td>
                    </tr>
                    <tr>
                      <th scope="row">Client Account Portal</th>
                      <td><code>komasha.vercel.app/account</code></td>
                      <td>One-time saved Egypt address/vehicle, Ready-Stock + 6-step Custom Atelier proof tracker, 1-click returns &amp; photo reviews</td>
                    </tr>
                    <tr>
                      <th scope="row">18-Module Admin ERP</th>
                      <td><code>komasha.vercel.app/admin</code></td>
                      <td>Commerce, Catalog, Moderators, HR &amp; Payroll, Supply Chain, Support, Printable COD Invoices &amp; Delivered P&amp;L</td>
                    </tr>
                    <tr>
                      <th scope="row">Moderator Specialist Desk</th>
                      <td><code>komasha.vercel.app/moderator</code></td>
                      <td>Role-isolated dark-mode workspace for bespoke commissions, WhatsApp/Call CRM, proof uploads &amp; auto-commissions</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <!-- SECTION 03: 18-MODULE ADMIN ERP & PRINTABLE INVOICES -->
            <section id="kdoc-sec-erp" class="kdoc-section" aria-labelledby="kdoc-h-erp">
              <div class="kdoc-sec-head">
                <span class="kdoc-sec-num">SECTION 03 &middot; BACK-OFFICE OPERATING SYSTEM</span>
                <h2 id="kdoc-h-erp">The 18-Module Admin ERP (/admin) &amp; Printable COD Invoices</h2>
                <p>Every operational workflow — from atomic inventory deduction and return restock logic to HR payroll and Governorate P&amp;L — runs in real time on Firestore.</p>
              </div>

              <div class="kdoc-pillars-grid">
                <div class="kdoc-pillar">
                  <span>A &middot; COMMERCE (MODULES 01–05)</span>
                  <ul>
                    <li><strong>01 Overview KPIs:</strong> Separates finalized Delivered COD Revenue &amp; Realized Profit from Pending COD courier cash.</li>
                    <li><strong>02 Stock Orders &amp; Returns:</strong> Courier CSV export, manual orders, and Good (Restock) vs Damaged (Write-Off) return accounting.</li>
                    <li><strong>03 Custom Orders:</strong> 48-hour design proof SLA countdown, cabin reference media &amp; specialist assignment.</li>
                    <li><strong>04 Clients CRM:</strong> Email, Google &amp; guest profiles with saved governorate, vehicle &amp; Delivered Lifetime Spend.</li>
                    <li><strong>05 Promotions:</strong> %, fixed EGP, Buy X Get Y &amp; Free Shipping rules with caps and redemption telemetry.</li>
                  </ul>
                </div>
                <div class="kdoc-pillar">
                  <span>B &middot; CATALOG &amp; CMS (MODULES 06–11)</span>
                  <ul>
                    <li><strong>06 Products &amp; Auto-Restock:</strong> Inline stock/price controls, 3D Rail &amp; Auto-Hanger toggles; restocking 0 &rarr; 1+ emails waiting clients.</li>
                    <li><strong>07 Add New Product Studio:</strong> Live Storefront Preview with automatic walnut clamp mounting on 3:5 vertical cutouts.</li>
                    <li><strong>08 Custom Pricing Editor:</strong> Live tier, size, badge &amp; orientation pricing for <code>/customize</code>.</li>
                    <li><strong>09–11 Categories, Reviews &amp; Story CMS:</strong> Weave swatches, verified cabin photo moderation &amp; no-code <code>/story</code> editing.</li>
                  </ul>
                </div>
                <div class="kdoc-pillar">
                  <span>C &amp; D &middot; OPS &amp; FINANCE (MODULES 12–18)</span>
                  <ul>
                    <li><strong>12 Moderators &amp; Multi-Admin:</strong> Per-order EGP or % commission ledger, queue caps, payouts &amp; instant Admin promotion/revocation.</li>
                    <li><strong>13–15 HR, Supply Chain &amp; Support:</strong> Monthly payroll into expenses, wool/leather/backing stock &amp; client support tickets.</li>
                    <li><strong>16 Financials (Live P&amp;L):</strong> Delivered COD minus COGS, expenses &amp; commissions + revenue breakdown by Governorate.</li>
                    <li><strong>17–18 B2B Showrooms &amp; Shipping:</strong> Dealership partner tiers, per-governorate Egypt courier matrix &amp; pre-launch reset guard.</li>
                  </ul>
                </div>
              </div>

              <div class="kdoc-fig-grid">
                ${DOC_ERP_FIGURES.map((fig, i) => renderFigureCard(fig, i)).join('')}
              </div>
            </section>

            <!-- SECTION 04: MODERATOR SPECIALIST WORKSPACE -->
            <section id="kdoc-sec-moderator" class="kdoc-section" aria-labelledby="kdoc-h-mod">
              <div class="kdoc-sec-head">
                <span class="kdoc-sec-num">SECTION 04 &middot; BESPOKE COMMISSION PIPELINE</span>
                <h2 id="kdoc-h-mod">Dark-Mode Moderator Desk (/moderator) &amp; Auto-Commissions</h2>
                <p>Custom orders submitted in <code>/customize</code> automatically route to the first available specialist with queue capacity, tracking all 6 production milestones.</p>
              </div>

              <div class="kdoc-fig-grid is-two-col">
                ${DOC_MOD_FIGURES.map((fig, i) => renderFigureCard(fig, DOC_ERP_FIGURES.length + i)).join('')}
              </div>
            </section>

            <!-- SECTION 05: SMART ENGINE — EMAILS, PUSH ALERTS & ATOMIC SEO -->
            <section id="kdoc-sec-engine" class="kdoc-section" aria-labelledby="kdoc-h-engine">
              <div class="kdoc-sec-head">
                <span class="kdoc-sec-num">SECTION 05 &middot; AUTOMATION &amp; TELEMETRY</span>
                <h2 id="kdoc-h-engine">5 Branded HTML Emails, Closed-App Push Alerts &amp; Bilingual SEO</h2>
                <p>Every order, return, restock, and specialist proof triggers synchronized client emails and instant owner/moderator lock-screen notifications.</p>
              </div>

              <div class="kdoc-fig-grid is-two-col">
                ${DOC_SMART_FIGURES.map((fig, i) =>
                  renderFigureCard(fig, DOC_ERP_FIGURES.length + DOC_MOD_FIGURES.length + i)
                ).join('')}
              </div>

              <div class="kdoc-footer-cta">
                <div>
                  <span class="kdoc-sec-num">COMPLETE 21-PAGE ILLUSTRATED HANDOVER BOOK</span>
                  <h3>Inspect the full client operations manual or explore KOMASHA live.</h3>
                </div>
                <div class="kdoc-footer-actions">
                  <a
                    class="kdoc-pill-link"
                    href="./portfolio/komasha/komasha-handover-guide.pdf"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open 21-Page PDF Guide &#8599;
                  </a>
                  <a
                    class="kdoc-pill-primary"
                    href="https://komasha.vercel.app"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Visit komasha.vercel.app &#8599;
                  </a>
                </div>
              </div>
            </section>
          </div>
        </div>

        <!-- Nested Full-Resolution Screenshot Lightbox -->
        <dialog id="kdoc-zoom-dialog" class="kdoc-zoom-dialog" aria-labelledby="kdoc-zoom-title">
          <div class="kdoc-zoom-backdrop" data-kdoc-zoom-close></div>
          <div class="kdoc-zoom-card">
            <div class="kdoc-zoom-bar">
              <div>
                <span id="kdoc-zoom-kicker" class="kdoc-fig-kicker"></span>
                <strong id="kdoc-zoom-title"></strong>
              </div>
              <div class="kdoc-zoom-controls">
                <button type="button" class="kdoc-close-btn" id="kdoc-zoom-prev" aria-label="Previous screenshot">&lsaquo;</button>
                <button type="button" class="kdoc-close-btn" id="kdoc-zoom-next" aria-label="Next screenshot">&rsaquo;</button>
                <button type="button" class="kdoc-close-btn" data-kdoc-zoom-close aria-label="Close screenshot zoom">&times;</button>
              </div>
            </div>
            <img id="kdoc-zoom-img" src="" alt="" />
            <p id="kdoc-zoom-caption" class="kdoc-zoom-caption"></p>
          </div>
        </dialog>
      </div>
    </dialog>
  `;
}

export function initKomashaSystemDoc(): SystemDocController {
  const dialog = document.getElementById('komasha-doc-dialog') as HTMLDialogElement | null;
  const scrollEl = document.getElementById('kdoc-scroll');
  const zoomDialog = document.getElementById('kdoc-zoom-dialog') as HTMLDialogElement | null;
  const zoomImg = document.getElementById('kdoc-zoom-img') as HTMLImageElement | null;
  const zoomKicker = document.getElementById('kdoc-zoom-kicker');
  const zoomTitle = document.getElementById('kdoc-zoom-title');
  const zoomCaption = document.getElementById('kdoc-zoom-caption');
  const zoomPrev = document.getElementById('kdoc-zoom-prev');
  const zoomNext = document.getElementById('kdoc-zoom-next');

  if (!dialog) {
    return { open: () => {}, close: () => {} };
  }

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let zoomIdx = 0;

  // Fallback for browsers without native HTMLMediaElement.prototype.loading ("lazy" video support)
  const supportsLazyMedia = Object.hasOwn(HTMLMediaElement.prototype, 'loading');
  let lazyObserver: IntersectionObserver | null = null;

  const setupVideos = () => {
    const videos = Array.from(dialog.querySelectorAll<HTMLVideoElement>('video'));
    if (reducedMotionQuery.matches) {
      for (const v of videos) {
        v.removeAttribute('autoplay');
        v.pause();
      }
      return;
    }

    if (!supportsLazyMedia && !lazyObserver) {
      lazyObserver = new IntersectionObserver(
        (entries, obs) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const v = entry.target as HTMLVideoElement;
            if (v.dataset.src) {
              v.src = v.dataset.src;
              delete v.dataset.src;
              v.load();
            }
            if (!reducedMotionQuery.matches) {
              void v.play().catch(() => {});
            }
            obs.unobserve(v);
          }
        },
        { root: scrollEl, rootMargin: '260px 0px' }
      );

      for (const v of dialog.querySelectorAll<HTMLVideoElement>('video[loading="lazy"]')) {
        const src = v.getAttribute('src');
        if (src) {
          v.dataset.src = src;
          v.removeAttribute('src');
          v.preload = 'none';
          lazyObserver.observe(v);
        }
      }
    }

    for (const v of videos) {
      if (v.getAttribute('src') && !reducedMotionQuery.matches) {
        void v.play().catch(() => {});
      }
    }
  };

  const pauseAllVideos = () => {
    dialog.querySelectorAll<HTMLVideoElement>('video').forEach((v) => v.pause());
  };

  reducedMotionQuery.addEventListener('change', (e) => {
    if (e.matches) pauseAllVideos();
    else if (dialog.open) setupVideos();
  });

  const openZoom = (idx: number) => {
    const total = ALL_FIGURES.length;
    zoomIdx = ((idx % total) + total) % total;
    const fig = ALL_FIGURES[zoomIdx];
    if (!fig || !zoomDialog || !zoomImg) return;
    zoomImg.src = fig.src;
    zoomImg.alt = fig.title;
    if (zoomKicker) zoomKicker.textContent = fig.kicker;
    if (zoomTitle) zoomTitle.textContent = fig.title;
    if (zoomCaption) zoomCaption.textContent = fig.caption;
    if (!zoomDialog.open) zoomDialog.showModal();
  };

  const closeZoom = () => {
    if (zoomDialog?.open) zoomDialog.close();
  };

  zoomPrev?.addEventListener('click', () => openZoom(zoomIdx - 1));
  zoomNext?.addEventListener('click', () => openZoom(zoomIdx + 1));

  const open = () => {
    if (!dialog.open) {
      dialog.showModal();
    }
    if (scrollEl) scrollEl.scrollTop = 0;
    setupVideos();
  };

  const close = () => {
    closeZoom();
    pauseAllVideos();
    if (dialog.open) dialog.close();
  };

  dialog.addEventListener('cancel', (e) => {
    if (zoomDialog?.open) {
      e.preventDefault();
      closeZoom();
      return;
    }
    pauseAllVideos();
  });

  dialog.addEventListener('close', () => {
    closeZoom();
    pauseAllVideos();
  });

  dialog.addEventListener('keydown', (e) => {
    if (!zoomDialog?.open) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      openZoom(zoomIdx - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      openZoom(zoomIdx + 1);
    }
  });

  dialog.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    if (target.closest('[data-kdoc-zoom-close]')) {
      closeZoom();
      return;
    }

    const zoomTrigger = target.closest<HTMLElement>('[data-kdoc-zoom]');
    if (zoomTrigger) {
      openZoom(Number(zoomTrigger.dataset.kdocZoom || '0'));
      return;
    }

    if (target.closest('[data-kdoc-close]') || target === dialog) {
      close();
    }
  });

  document.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    if (target.closest('[data-open-system-doc="komasha"]')) {
      e.preventDefault();
      open();
    }
  });

  return { open, close };
}
