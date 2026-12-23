// Both the touch decks and the static desktop fallback use the same cards.
(() => {
  if (window.Stage?.enabled) return;
  const touch = window.PortfolioLayout?.touch;
  const { projects, selectedProjects, selectedIds, escapeHtml: esc } = PORTFOLIO;
  const host = document.querySelector('[data-portfolio-overview]');
  const base = host.dataset.base || '';
  const byId = id => projects.find(p => p.id === id);
  // Latest start first, including the second term at Corporate Knights.
  const experience = ['edge-ai', 'sustainability', 'sttc', 'embedded', 'camh', 'noshi-boshi', 'education'].map(byId);
  const art = {
    sustainability: 'report-cover.svg',
    sttc: touch ? 'scrapbook/photos/7456736903309201409-02.webp' : 'sttc-keyboard.svg',
    edgesentry: 'edgesentry-mockup.webp',
    flipwords: 'flipwords-mockup.webp'
  };
  function card(p, work) {
    const id = !work && selectedIds.includes(p.id) ? 'experience-' + p.id : p.id;
    const eventPhoto = touch && id === 'sttc';
    const media = work
      ? `<img src="${base}profile/${art[p.id] || p.video.poster}" alt="${esc(eventPhoto ? 'Group photo at the STTC founding event' : p.mockup?.alt)}" loading="lazy">`
      : p.logos.map(logo => `<img src="${base}${logo.src}" alt="" loading="lazy">`).join('');
    const url = work && (p.sourceUrl || p.liveUrl);
    const caption = `
      <p class="deck-date">${esc(work ? p.caseStudy.status : p.timeline.trim())}</p>
      <h3 id="title-${id}">${esc(work ? p.name : p.organization)}</h3>
      ${work ? '' : `<p class="deck-role">${esc(p.role)}</p>`}
      <p class="deck-summary">${esc(work ? p.big : p.id === 'edge-ai' ? p.tabs[0] : p.caseStudy.result)}</p>
      <div class="deck-links">
        <a href="${base}profile/project.html?id=${p.id}">${work ? 'Read case study' : 'Read the story'} ↗</a>
        ${url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${p.sourceUrl ? 'GitHub' : 'Website'} ↗</a>` : ''}
      </div>`;
    const picture = eventPhoto ? `<div class="event-print">${media}</div>` : media;
    return `<article class="${work ? 'browse-project' : 'experience-card'}" id="${id}" style="--paper:${p.color}" aria-labelledby="title-${id}">
      <div class="deck-art">${picture}</div>
      ${touch && work ? `<div class="project-caption">${caption}</div>` : caption}
    </article>`;
  }
  function section(id, title, items, work = false) {
    return `<section class="browse-section" id="${id}" aria-labelledby="${id}-title">
      <div class="deck-title"><h2 id="${id}-title">${title}</h2>
      ${work ? '' : `<a href="${base}profile/CV_Karan_Kapur.pdf" download>Download CV ↓</a>`}</div>
      <div class="deck">${items.map(p => card(p, work)).join('')}</div>
      ${touch ? `<div class="deck-controls">
        <button aria-label="Previous ${title} card">←</button>
        <span role="status" aria-atomic="true"></span>
        <button aria-label="Next ${title} card">→</button>
      </div>` : ''}
    </section>`;
  }
  host.innerHTML = section('experience', 'Experience', experience) +
    section('projects', 'Work', selectedProjects, true) +
    `<section class="browse-section browse-contact" id="contact" aria-label="Contact">
      ${touch ? '<nav class="contact-icons" aria-label="Contact Karan"></nav>' : `<h2>Contact</h2><a href="mailto:${esc(PORTFOLIO.email)}">${esc(PORTFOLIO.email)}</a> · <a href="${esc(PORTFOLIO.linkedin)}">LinkedIn</a> · <a href="${esc(PORTFOLIO.github)}">GitHub</a>`}
    </section>`;
  if (touch) PortfolioTouch.init();

  function restore() {
    const hash = location.hash.slice(1);
    const id = ({ web: 'projects', work: 'experience', about: 'experience' })[hash] || hash;
    const target = document.getElementById(id);
    if (!target) return;
    if (touch && target.matches('.deck article')) {
      PortfolioTouch.show(target);
      target.closest('section').scrollIntoView();
    } else target.scrollIntoView();
  }
  restore();
  // Let an in-flight native swipe finish its current frame before jumping.
  addEventListener('hashchange', () => touch ? requestAnimationFrame(restore) : restore());
  addEventListener('pageshow', e => { if (!e?.persisted) restore(); });
})();
