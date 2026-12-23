window.PortfolioTouch = (() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const decks = new Map();
  const state = () => history.state?.decks || {};

  function badge() {
    const hero = document.querySelector('#hero');
    const card = hero.querySelector('#card');
    const holder = hero.querySelector('#badge');
    const front = card.querySelector('.front'), back = card.querySelector('.back');
    const print = document.createElement('span');
    print.className = 'strap-print';
    print.setAttribute('aria-hidden', 'true');
    hero.querySelector('#hang').append(print);
    const swivel = card.querySelector('.swivel').cloneNode();
    swivel.classList.add('sw-b');
    card.append(swivel);
    back.inert = true;
    function flip(reverse) {
      card.classList.toggle('reversed', reverse);
      front.inert = reverse;
      back.inert = !reverse;
      (reverse ? toFront : toBack).focus({ preventScroll: true });
    }
    const toFront = card.querySelector('#toFront'), toBack = card.querySelector('#toBack');
    front.querySelector('.foot').onclick = () => flip(true);
    toFront.onclick = () => flip(false);
    hero.insertAdjacentHTML('beforeend', `<h1 class="scrap-sr">${PORTFOLIO.signature}</h1>
      <button class="pull">Pull down to explore <span aria-hidden="true">↓</span></button>`);
    const pull = hero.querySelector('.pull');
    const header = document.querySelector('.site-header');
    function size() {
      const short = hero.clientHeight < 540;
      const scale = Math.min(1.35, hero.clientWidth / 390, (hero.clientHeight - (short ? 90 : 158)) / 560);
      holder.style.setProperty('--size', scale);
      const top = Math.max(header.offsetHeight + 68 * scale, (hero.clientHeight - 501 * scale) * (short ? .62 : .46));
      holder.style.top = top + 'px';
      const length = (top - header.offsetHeight) / scale - 14;
      print.classList.toggle('two-lines', length < 90);
      print.textContent = PORTFOLIO.name + (length < 90 ? '\n' : ' · ') + 'Edge AI';
      print.style.fontSize = Math.min(12, length / (length < 90 ? 7.6 : 12.4)) + 'px';
      print.style.transform = `scaleY(${Math.min(1, length / print.offsetHeight)})`;
    }
    new ResizeObserver(size).observe(hero);
    document.fonts.ready.then(size);
    size();
    let drag, recoil;
    const reset = () => {
      holder.style.removeProperty('transform');
      holder.classList.remove('pulling');
      pull.classList.remove('ready');
    };
    function enter() {
      if (recoil) return;
      const next = document.getElementById('experience');
      if (!reduced.matches) {
        recoil = holder.animate([{ transform: getComputedStyle(holder).transform },
          { transform: 'translateY(-110vh)' }], { duration: 480, easing: 'cubic-bezier(.52,0,.32,1)' });
        recoil.onfinish = () => { recoil = null; };
      }
      reset();
      history.replaceState(history.state, '', '#experience');
      next.scrollIntoView({ behavior: reduced.matches ? 'instant' : 'smooth' });
      next.querySelector('h2').focus({ preventScroll: true });
    }
    pull.onclick = enter;
    card.onpointerdown = e => {
      if (recoil || !e.isPrimary || e.button || e.target.closest('a,button,.foot')) return;
      drag = { id: e.pointerId, y: e.clientY };
      card.setPointerCapture(e.pointerId);
      holder.classList.add('pulling');
    };
    card.onpointermove = e => {
      if (drag?.id !== e.pointerId) return;
      const dy = Math.max(0, e.clientY - drag.y);
      pull.classList.toggle('ready', dy >= 72);
      if (!reduced.matches) holder.style.transform = `translateY(${96 * dy / (96 + dy)}px)`;
    };
    card.onpointerup = card.onpointercancel = card.onlostpointercapture = e => {
      // A child loses implicit touch capture when the parent takes over.
      if (e.type === 'lostpointercapture' && e.target !== e.currentTarget) return;
      if (drag?.id !== e.pointerId) return;
      const dy = e.clientY - drag.y;
      drag = null;
      if (e.type === 'pointerup' && (dy >= 72 || dy <= -60)) enter();
      else reset();
    };
  }

  function deck(stack) {
    const section = stack.closest('section');
    const cards = [...stack.children];
    const [prev, next] = section.querySelectorAll('button');
    const status = section.querySelector('[role=status]');
    const title = section.querySelector('h2');
    title.tabIndex = -1;
    let index = 0, drag, blockClick = false;
    const gallery = section.id === 'projects';
    let position = 0, frame = 0;
    // A fractional slide index drives every layer, including the one being uncovered.
    // Each card keeps its stacking order throughout a turn and its reversal.
    function paint(value) {
      position = value;
      cards.forEach((card, i) => {
        const d = i - value;
        const visible = gallery ? Math.abs(d) < 1.6 : d > -1.05 && d < 3;
        card.style.visibility = visible ? 'visible' : 'hidden';
        if (!visible) return;
        if (gallery) {
          card.style.transform = `translate3d(calc(${d * 100}% + ${d * 12}px),0,0) scaleY(${1 - Math.min(1, Math.abs(d)) * .055})`;
        } else {
          const depth = Math.min(2, Math.max(0, d));
          const tilt = depth <= 1 ? depth * 3 : 3 - (depth - 1) * 6;
          const x = Math.min(0, d);
          card.style.zIndex = cards.length - i;
          card.style.opacity = Math.min(1, 3 - d);
          card.style.transform = `translate3d(${x * 118}%,${-depth * 9}px,0) rotate(${tilt + x * 12}deg) scale(${1 - depth * .022})`;
        }
      });
    }
    function settle(animate) {
      cancelAnimationFrame(frame);
      const start = position;
      if (!animate || reduced.matches || start === index) return paint(index);
      const began = performance.now();
      function tick(now) {
        const t = Math.max(0, Math.min(1, (now - began) / 290));
        paint(index + (start - index) * (1 - t) ** 3);
        if (t < 1) frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    }
    function display(n, animate = false) {
      if (!cards[n]) return;
      if (cards[index].contains(document.activeElement)) title.focus({ preventScroll: true });
      index = n;
      cards.forEach((card, i) => {
        card.dataset.depth = i - n;
        card.inert = i !== n;
      });
      settle(animate);
      prev.disabled = n === 0;
      next.disabled = n === cards.length - 1;
      status.textContent = `${String(n + 1).padStart(2,'0')} / ${String(cards.length).padStart(2,'0')}`;
      status.setAttribute('aria-label', cards[n].querySelector('h3').textContent + ', ' + status.textContent);
      history.replaceState({ ...history.state, decks: { ...state(), [section.id]: cards[n].id } }, '');
    }
    function change(step) {
      if (!cards[index + step]) return settle(true);
      display(index + step, true);
      if (cards.some(c => '#' + c.id === location.hash)) history.replaceState(history.state, '', '#' + cards[index].id);
    }
    prev.onclick = () => change(-1);
    next.onclick = () => change(1);
    section.onkeydown = e => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        change(e.key === 'ArrowLeft' ? -1 : 1);
      }
    };
    stack.onpointerdown = e => {
      if (!e.isPrimary || e.button) return;
      blockClick = false;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp };
    };
    stack.ondragstart = e => e.preventDefault();
    stack.onpointermove = e => {
      if (drag?.id !== e.pointerId) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.locked) {
        if (Math.hypot(dx, dy) < 8) return;
        if (Math.abs(dy) >= Math.abs(dx)) { drag = null; return; }
        cancelAnimationFrame(frame);
        drag.from = position;
        drag.width = stack.clientWidth;
        stack.setPointerCapture(e.pointerId);
        drag.locked = blockClick = true;
      }
      if (reduced.matches) return;
      const delta = dx / drag.width;
      const value = drag.from - Math.max(-1, Math.min(1, delta));
      const last = cards.length - 1;
      paint(value < 0 ? value * .1 : value > last ? last + (value - last) * .1 : value);
    };
    stack.onpointerup = stack.onpointercancel = stack.onlostpointercapture = e => {
      // A child loses implicit touch capture when the parent takes over.
      if (e.type === 'lostpointercapture' && e.target !== e.currentTarget) return;
      if (drag?.id !== e.pointerId) return;
      const { x, time, locked } = drag;
      drag = null;
      if (!locked) return;
      const dx = e.clientX - x, step = -Math.sign(dx);
      const distance = Math.abs(dx);
      const flick = distance > 35 && distance / Math.max(1, e.timeStamp - time) > .55;
      if (e.type === 'pointerup' && cards[index + step] && (distance >= stack.clientWidth / 4 || flick)) change(step);
      else settle(true);
    };
    stack.addEventListener('click', e => {
      if (blockClick && e.detail) e.preventDefault();
    }, true);
    decks.set(stack, card => display(cards.indexOf(card)));
    display(Math.max(0, cards.findIndex(card => card.id === state()[section.id])));
  }

  function contactLinks() {
    const icons = [
      ['Email', PORTFOLIO.mailto, '<rect x="2" y="4.5" width="20" height="15" rx="3"/><path d="m3 6 9 7 9-7"/>'],
      ['Threads', PORTFOLIO.threads, '<path d="M20.6 8.2C19.8 4.1 17 2 12.4 2 6.5 2 3.5 5.7 3.5 12s3.2 10 8.9 10c4.9 0 8-2.5 8-6.1 0-3.1-3.2-5.1-7.4-5.1-3.3 0-5.1 1.4-5.1 3.4 0 1.8 1.6 3 3.5 3 2.8 0 4.1-2.2 4.1-5.7 0-3-1-4.8-3.8-4.8-1.6 0-2.8.6-3.5 1.7"/>'],
      ['LinkedIn', PORTFOLIO.linkedin, '<rect x="2.5" y="2.5" width="19" height="19" rx="2.5"/><path d="M7.2 10.5v6.6m4.1 0v-6.6m0 2.8c0-4 5.7-4.4 5.7-.2v4"/><circle cx="7.2" cy="7.1" r=".5"/>'],
      ['GitHub', PORTFOLIO.github, '<path d="M9 21.4v-3.1c0-.9.3-1.6.8-2-3.1-.4-6.2-1.5-6.2-6.5 0-1.3.5-2.5 1.3-3.4-.2-.7-.5-1.9.1-3.5 0 0 1.2-.4 3.9 1.3a13 13 0 0 1 6.2 0C17.8 2.5 19 2.9 19 2.9c.6 1.6.3 2.8.1 3.5.8.9 1.3 2.1 1.3 3.4 0 5-3.1 6.1-6.2 6.5.6.5.8 1.4.8 2.3v2.8M9 19c-4.5 1.3-4.2-2-6-2.5"/>']
    ];
    const nav = document.querySelector('.contact-icons');
    for (const [label, url, drawing] of icons) {
      if (!url) continue;
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('aria-label', label);
      if (link.protocol === 'https:') {
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      }
      link.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${drawing}</svg>`;
      nav.append(link);
    }
  }

  function init() {
    contactLinks();
    document.querySelectorAll('.deck').forEach(deck);
    badge();
    const links = [...document.querySelectorAll('.site-header a')];
    const sections = links.map(a => document.querySelector(a.hash));
    // Keep reloads on the section reached with native scrolling.
    let previous;
    const track = PortfolioLayout.schedule(() => {
      const active = sections.findLastIndex(s => s.getBoundingClientRect().top <= innerHeight * .5);
      if (previous !== undefined && active !== previous && sections[active]) {
        const target = document.getElementById(location.hash.slice(1));
        if (!target || !sections[active].contains(target)) history.replaceState(history.state, '', links[active].hash);
      }
      previous = active;
      links.forEach((a, i) => {
        if (i === active) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      });
    });
    function remember(rotating = false) {
      const selected = {};
      for (const stack of decks.keys()) {
        selected[stack.closest('section').id] = stack.querySelector('[data-depth="0"]').id;
      }
      history.replaceState({ ...history.state, decks: selected }, '',
        rotating && location.hash === '#projects' ? '#' + selected.projects : location.href);
    }
    addEventListener('hashchange', () => remember());
    addEventListener('portfolio:layout-reload', () => remember(true));
    addEventListener('scroll', track, { passive: true });
    addEventListener('resize', track);
    track();
  }
  return { init, show: card => decks.get(card.parentElement)(card) };
})();
