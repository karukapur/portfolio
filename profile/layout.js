/* Layout mode follows available space and primary input, including rotated phones. */
(() => {
  // A tablet still reports touch capability when a trackpad is attached.
  const compact = matchMedia('(max-width: 820px), (any-pointer: coarse) and (orientation: portrait), (any-pointer: coarse) and (max-width: 959px), (any-pointer: coarse) and (max-height: 599px)');
  const shallow = matchMedia('(max-height: 599px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const touch = compact.matches;
  const documentMode = touch || shallow.matches || reduced.matches;
  if (touch) document.documentElement.classList.add('touch-layout');
  const schedule = callback => {
    let frame = 0;
    return () => {
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => { frame = 0; callback(); });
    };
  };
  window.PortfolioLayout = { documentMode, touch, schedule };
  if (!documentMode) {
    document.documentElement.classList.remove('stage-off');
    document.documentElement.classList.add('stage-preparing');
  }
  let timer;
  const change = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (compact.matches === touch && (touch || shallow.matches || reduced.matches) === documentMode) return;
      // Document scrolling does not update the hash; save the visible section first.
      if (!window.Stage?.enabled) {
        const sections = [...document.querySelectorAll('#hero, .browse-section')];
        const visible = sections.filter(el => el.getBoundingClientRect().top <= innerHeight / 2).at(-1);
        const destination = document.getElementById?.(location.hash?.slice(1));
        const bounds = destination?.getBoundingClientRect();
        const keepDestination = bounds && bounds.top < innerHeight / 2 && bounds.bottom > 88;
        if (visible && !keepDestination) history.replaceState(history.state, '', '#' + visible.id);
      }
      dispatchEvent(new Event('portfolio:layout-reload'));
      location.reload();
    }, 250);
  };
  shallow.addEventListener('change', change);
  compact.addEventListener('change', change);
  reduced.addEventListener('change', change);
})();
