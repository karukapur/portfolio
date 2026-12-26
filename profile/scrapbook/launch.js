import { entries } from './entries.js?v=prints1';
import { cameraGestures } from './reader.js';

const stage = window.Stage?.enabled;
const host = document.querySelector(stage ? '.end-info' : '.browse-contact');
if (host && entries.length) {
  host.prepend(document.querySelector('#scrapbook-pages').content.cloneNode(true));
  const shelf = host.querySelector('.scrap-shelf');
  const binding = shelf.querySelector('.scrap-binding');
  const cover = binding.querySelector('.scrap-sheet');
  const rings = binding.querySelector('.scrap-rings');
  const status = shelf.querySelector('[role=status]');
  const phone = matchMedia('(max-width:640px)');
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  // Keep the character attached to the top edge as the cover straightens.
  if (window.PortfolioLayout?.touch) {
    const visitor = document.createElement('div');
    visitor.className = 'book-visitor';
    visitor.setAttribute('aria-hidden', 'true');
    visitor.innerHTML = '<canvas></canvas><img src="profile/media/karan-minecraft-avatar.png" alt="">';
    binding.append(visitor);
    let animated, visible = false, loading = false;
    new IntersectionObserver(async ([entry]) => {
      visible = entry.isIntersecting;
      if (animated) return animated.setVisible(visible);
      if (!visible || loading || reduced.matches) return;
      loading = true;
      try {
        const { mountContactAvatar } = await import('../contact-avatar.js');
        animated = await mountContactAvatar(visitor);
        animated.setVisible(visible);
        visitor.classList.add('playing');
      } catch {
        // The still portrait remains available without WebGL or network access.
      }
    }).observe(shelf);
  }
  const posts = new Map();
  for (const entry of entries) {
    if (!posts.has(entry.source)) posts.set(entry.source, []);
    posts.get(entry.source).push(entry);
  }
  const topics = [...posts.values()].reverse();
  const desktopPages = topics.map(photos => {
    const { title, description } = photos[0];
    const split = Math.floor(photos.length / 2);
    return {
      title, photos,
      left: { heading: title, description: split ? '' : description, photos: photos.slice(0, split) },
      right: { description: split ? description : '', photos: photos.slice(split) },
    };
  });
  const phonePages = topics.flatMap(photos => photos.map((photo, index) => ({
    title: photo.title, photos: [photo],
    right: { heading: index ? '' : photo.title, description: index ? '' : photo.description, photos: [photo] },
  })));
  const pages = () => phone.matches ? phonePages : desktopPages;
  const lastPage = () => pages().length;
  const pageOfPhoto = id => pages().findIndex(page => page.photos.some(photo => photo.id === id)) + 1;
  const clamp = (value, max = 1) => Math.max(0, Math.min(max, value));
  const photoURL = filename => new URL('photos/' + filename, import.meta.url).href;
  const sheets = new Map([[0, cover]]);
  let position = 0, destination = 0, frame = 0, drag = null, camera;
  let currentPhoto, active = false;
  const { scrapbookPhoto, ...pageState } = history.state ?? {};
  if (pageOfPhoto(scrapbookPhoto)) {
    currentPhoto = scrapbookPhoto;
    destination = pageOfPhoto(currentPhoto);
    history.replaceState(pageState, '');
  }
  addEventListener('portfolio:layout-reload', () => {
    if (!destination || (!stage && (host.getBoundingClientRect().top > innerHeight / 2 ||
      host.getBoundingClientRect().bottom < innerHeight / 2))) return;
    history.replaceState({ ...history.state, scrapbookPhoto: currentPhoto }, '', '#contact');
  });

  function face(number, back = false) {
    const page = document.createElement('article');
    page.className = 'scrap-face' + (back ? ' scrap-verso' : '');
    const spread = pages()[number - 1];
    const content = back ? spread?.left : spread?.right;
    if (!content) return page;

    page.classList.add('event-page');
    page.dataset.topicPage = '';
    if (spread.left) {
      page.classList.add(spread.photos.length === 1 ? 'single-photo-spread' : 'shared-topic-spread');
    }
    if (content.heading || content.description) {
      const header = document.createElement('header');
      header.className = 'scrap-topic-copy';
      if (content.heading) {
        const heading = document.createElement('h2');
        heading.textContent = content.heading;
        header.append(heading);
      }
      if (content.description) {
        const description = document.createElement('p');
        description.textContent = content.description;
        header.append(description);
      }
      page.append(header);
    }
    const prints = document.createElement('div');
    prints.className = 'scrap-prints';
    if (content.photos.length > 1 && content.photos.every(photo => photo.width < photo.height)) {
      prints.classList.add('portrait-pair');
    }
    for (const entry of content.photos) {
      const slot = document.createElement('div');
      slot.className = 'scrap-print-slot';
      const print = document.createElement('figure');
      print.dataset.photoId = entry.id;
      print.dataset.source = entry.source;
      print.style.setProperty('--photo-ratio', entry.width / entry.height);
      print.innerHTML = '<img draggable="false" decoding="async"><figcaption></figcaption>';
      print.querySelector('figcaption').textContent = entry.caption;
      const image = print.querySelector('img');
      image.alt = entry.alt;
      image.width = entry.width;
      image.height = entry.height;
      image.dataset.src = photoURL(phone.matches ? entry.small : entry.photo);
      image.dataset.spread = number;
      slot.append(print);
      prints.append(slot);
    }
    if (content.photos.length) page.append(prints);
    return page;
  }

  function mount(index) {
    if (sheets.has(index)) return;
    const sheet = document.createElement('div');
    sheet.className = 'scrap-sheet';
    sheet.dataset.sheet = index;
    sheet.append(face(index));
    if (index < lastPage()) sheet.append(face(index + 1, true));
    const next = [...binding.children].find(child => Number(child.dataset.sheet) > index);
    binding.insertBefore(sheet, next ?? rings);
    sheets.set(index, sheet);
  }

  function loadPhotos(from, through) {
    for (const image of binding.querySelectorAll('img[data-src]')) {
      const spread = Number(image.dataset.spread);
      if (spread < from || spread > through) continue;
      image.src = image.dataset.src;
      delete image.dataset.src;
    }
  }

  // Load the three cover prints before contact opens. Keep the pages lazy.
  const collage = cover.querySelector('.scrap-collage');
  for (const entry of entries.filter(entry => entry.cover)) {
    const print = document.createElement('span');
    const image = new Image();
    image.alt = '';
    image.draggable = false;
    image.decoding = 'async';
    image.fetchPriority = 'low';
    image.src = photoURL(entry.small);
    print.append(image);
    collage.append(print);
  }

  function activate() {
    if (active) return;
    active = true;
    pose(position);
  }

  // One continuous value describes the whole book, including a partly turned cover.
  function pose(value) {
    position = value;
    const opening = clamp(value);
    const closed = 1 - opening;
    binding.style.setProperty('--open', String(opening));
    binding.style.setProperty('--book-offset', (-50 * closed) + '%');
    binding.style.setProperty('--book-angle', (-7 * closed) + 'deg');
    binding.style.setProperty('--phone-scale', String(1 - .13 * closed));
    binding.style.setProperty('--rings-opacity', clamp((opening - .8) * 5));
    const fan = Math.sin(Math.PI * opening);
    const page = Math.floor(value);
    const first = Math.max(1, page - 2);
    const last = Math.min(lastPage(), page + 3);
    const zBase = lastPage() + 1;
    for (const [index, sheet] of sheets) {
      if (index && (index < first || index > last)) {
        sheet.remove();
        sheets.delete(index);
      }
    }
    for (let index = first; index <= last; index++) mount(index);
    for (const [i, sheet] of sheets) {
      const progress = clamp(value - i);
      const angle = -180 * progress - (i ? fan * (42 / i) : 0);
      const left = angle < -90;
      sheet.style.zIndex = String(left ? i + 1 : zBase - i);
      const depth = Math.min(3, Math.max(0, last - i));
      sheet.style.transform = 'rotateY(' + angle + 'deg) translateZ(' + depth * 1.4 + 'px)';
      const front = sheet.firstElementChild, back = sheet.lastElementChild;
      // Avoid mirrored paper when WebKit flattens nested 3D layers.
      front.style.visibility = left ? 'hidden' : '';
      if (back !== front) back.style.visibility = left && !phone.matches ? '' : 'hidden';
      front.setAttribute('aria-hidden', String(left || i !== page || (i !== 0 && !front.hasAttribute('data-topic-page'))));
      if (back !== front) back.setAttribute('aria-hidden', String(!left || i !== page - 1 || !back.hasAttribute('data-topic-page')));
    }
    if (active) {
      // Prefetch the next turn. During a long close, keep the intervening sheets as paper.
      if (destination || value < 2 || drag) loadPhotos(page - 1, page + 1);
    }
  }

  function announce() {
    binding.dataset.page = String(destination);
    if (!destination) {
      status.textContent = 'Scrapbook closed.';
      return;
    }
    const { title } = pages()[destination - 1];
    status.textContent = `${phone.matches ? 'Photo' : 'Spread'} ${destination} of ${lastPage()}. ${title}.`;
  }

  function settle(target) {
    const next = clamp(target, lastPage());
    if (next && next !== destination) currentPhoto = pages()[next - 1].photos[0].id;
    destination = next;
    cancelAnimationFrame(frame);
    const start = position;
    const duration = Math.min(780, (start < 1 || destination === 0 ? 700 : 500) * Math.abs(destination - start));
    const began = performance.now();
    if (destination) loadPhotos(destination - 1, destination + 1);
    function finish() {
      pose(destination);
      if (destination === 0) camera?.stop();
      announce();
    }
    if (reduced.matches || duration < 10) {
      finish();
      if (reduced.matches && start !== destination) binding.animate([{opacity:.74},{opacity:1}],{duration:120});
      return;
    }
    function step(now) {
      const t = clamp((now - began) / duration);
      if (t === 1) { finish(); return; }
      pose(start + (destination - start) * (1 - Math.cos(Math.PI * t)) / 2);
      frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
  }

  function turn(direction) {
    activate();
    settle(destination + direction);
  }

  function layout() {
    cancelAnimationFrame(frame);
    drag = null;
    for (const [index, sheet] of sheets) {
      if (index) sheet.remove();
    }
    sheets.clear();
    sheets.set(0, cover);
    cover.querySelector('.scrap-verso')?.remove();
    cover.append(face(1, true));
    if (destination) destination = pageOfPhoto(currentPhoto);
    pose(destination);
    announce();
  }
  phone.addEventListener('change', layout);
  layout();

  binding.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    activate();
    cancelAnimationFrame(frame);
    const rect = binding.getBoundingClientRect();
    const back = position > 0 && e.clientX < rect.left + (phone.matches ? rect.width * .22 : 0);
    drag = {id:e.pointerId, x:e.clientX, y:e.clientY, from:position, page:destination, width:rect.width, back, moved:false};
    binding.setPointerCapture(e.pointerId);
    binding.setAttribute('data-pointer-focus','');
    binding.focus({preventScroll:true});
  });
  binding.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = drag.x-e.clientX;
    if (!drag.moved && Math.abs(dx) < 5) return;
    drag.moved = true;
    if (!reduced.matches) pose(clamp(drag.from + Math.max(-1,Math.min(1,dx/drag.width)),lastPage()));
  });
  function release(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const {from, page, width, x, y, back, moved} = drag;
    drag = null;
    if (e.type === 'pointercancel' || Math.abs(e.clientY-y) > Math.abs(x-e.clientX)+16) { settle(page); return; }
    if (!moved) { settle(page + (back ? -1 : 1)); return; }
    const delta = (x-e.clientX)/width;
    settle(Math.abs(delta) < .18 ? page : Math.round(from) + Math.sign(delta));
  }
  binding.addEventListener('pointerup', release);
  binding.addEventListener('pointercancel', release);
  binding.addEventListener('blur', () => binding.removeAttribute('data-pointer-focus'));
  binding.addEventListener('keydown', e => {
    binding.removeAttribute('data-pointer-focus');
    if (!['Enter',' ','ArrowRight','ArrowLeft','Escape'].includes(e.key)) return;
    e.preventDefault(); e.stopPropagation();
    if (e.key === 'Escape') settle(0);
    else turn(e.key === 'ArrowLeft' ? -1 : 1);
  });
  // Explicit camera test mode: ?scrapbookCamera=1, then press C on the open book.
  if (new URLSearchParams(location.search).get('scrapbookCamera') === '1') {
    camera = cameraGestures(turn,status);
    binding.addEventListener('keydown', e => {
      if (!e.repeat && e.key.toLowerCase() === 'c' && destination > 0) camera.toggle();
    });
  }
  if (stage) {
    const sync = () => {
      if (!host.inert) activate();
      else if (destination || position || drag) {
        camera?.stop();
        drag = null;
        settle(0);
      }
    };
    new MutationObserver(sync).observe(host, {attributes:true, attributeFilter:['inert']});
    if (!host.inert) activate();
  } else {
    new IntersectionObserver(([entry], observer) => {
      if (!entry.isIntersecting) return;
      activate();
      observer.disconnect();
    }, {rootMargin:'240px'}).observe(shelf);
    if (camera) new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) camera.stop();
    }).observe(shelf);
  }
}
