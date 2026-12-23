window.PortfolioTouch = (() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const decks = new Map();
  const state = () => history.state?.decks || {};

  function badge() {
    const hero = document.querySelector('#hero');
    const card = hero.querySelector('#card');
    const holder = hero.querySelector('#badge');
    const front = card.querySelector('.front'), back = card.querySelector('.back');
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
    function size() {
      const short = hero.clientHeight < 540;
      const scale = Math.min(1.35, hero.clientWidth / 390, (hero.clientHeight - (short ? 90 : 158)) / 560);
      holder.style.setProperty('--size', scale);
      holder.style.top = (hero.clientHeight - 501 * scale) * (short ? .62 : .46) + 'px';
    }
    new ResizeObserver(size).observe(hero);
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
    function display(n, animate = false) {
      if (!cards[n]) return;
      const old = cards[index];
      const direction = Math.sign(index - n);
      if (old.contains(document.activeElement)) title.focus({ preventScroll: true });
      index = n;
      cards.forEach((card, i) => {
        card.getAnimations().forEach(animation => animation.cancel());
        card.style.removeProperty('transform');
        card.dataset.depth = i - n;
        card.inert = i !== n;
      });
      if (animate && direction && !reduced.matches) {
        cards[n].animate([{ transform: 'translateY(12px) scale(.96)' }, { transform: 'none' }],
          { duration: 320, easing: 'ease-out' });
      }
      prev.disabled = n === 0;
      next.disabled = n === cards.length - 1;
      status.textContent = `${String(n + 1).padStart(2,'0')} / ${String(cards.length).padStart(2,'0')}`;
      status.setAttribute('aria-label', cards[n].querySelector('h3').textContent + ', ' + status.textContent);
      history.replaceState({ ...history.state, decks: { ...state(), [section.id]: cards[n].id } }, '');
    }
    function change(step) {
      if (!cards[index + step]) return;
      const old = cards[index];
      const start = getComputedStyle(old).transform;
      display(index + step, true);
      if (!reduced.matches) {
        old.animate([{ transform: start, opacity: 1, visibility: 'visible', zIndex: 4 }, {
          visibility: 'visible', zIndex: 4,
          transform: `translateX(${-step * 115}%) rotate(${-step * 14}deg)`, opacity: 0
        }], { duration: 270, easing: 'ease-out' });
      }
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
        stack.setPointerCapture(e.pointerId);
        drag.locked = blockClick = true;
      }
      if (reduced.matches) return;
      const step = -Math.sign(dx);
      const x = cards[index + step] ? dx : dx * .15;
      cards[index].style.transform = `translateX(${x}px) rotate(${x / stack.clientWidth * 12}deg)`;
      stack.dataset.reverse = dx > 0 && index > 0;
    };
    stack.onpointerup = stack.onpointercancel = stack.onlostpointercapture = e => {
      // A child loses implicit touch capture when the parent takes over.
      if (e.type === 'lostpointercapture' && e.target !== e.currentTarget) return;
      if (drag?.id !== e.pointerId) return;
      const { x, time, locked } = drag;
      drag = null;
      if (!locked) return;
      delete stack.dataset.reverse;
      const dx = e.clientX - x, step = -Math.sign(dx);
      const distance = Math.abs(dx);
      const flick = distance > 35 && distance / Math.max(1, e.timeStamp - time) > .55;
      if (e.type === 'pointerup' && cards[index + step] && (distance >= stack.clientWidth / 4 || flick)) change(step);
      else {
        const active = cards[index];
        const start = active.style.transform;
        active.style.removeProperty('transform');
        if (start && !reduced.matches) active.animate([{ transform: start }, { transform: 'none' }], { duration: 220 });
      }
    };
    stack.addEventListener('click', e => {
      if (blockClick && e.detail) e.preventDefault();
    }, true);
    decks.set(stack, card => display(cards.indexOf(card)));
    display(Math.max(0, cards.findIndex(card => card.id === state()[section.id])));
  }

  function init() {
    document.querySelector('.site-header a[href="#contact"]').textContent = 'Scrapbook';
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
