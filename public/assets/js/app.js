const root = document.documentElement;
const hasMotion = root.classList.contains('has-motion');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const plan = document.querySelector('#plan');
const languageLinks = document.querySelectorAll('.language-links a');
const themeToggle = document.querySelector('.theme-toggle');

if (themeToggle && typeof setObeliskTheme === 'function') {
  const themes = ['system', 'light', 'dark'];

  function updateThemeLabel(theme) {
    const label = themeToggle.dataset[`${theme}Label`];
    themeToggle.setAttribute('aria-label', label);
    themeToggle.title = label;
  }

  updateThemeLabel(root.dataset.theme ?? 'system');
  themeToggle.addEventListener('click', () => {
    const current = themes.indexOf(root.dataset.theme ?? 'system');
    const next = themes[(current + 1) % themes.length];
    setObeliskTheme(next);
    updateThemeLabel(next);

    try {
      localStorage.setItem(themeStorageKey, next);
    } catch {
      // The selected theme still applies to the current page.
    }
  });
  themeToggle.hidden = false;
}

if (languageLinks.length) {
  function syncLanguageLinks() {
    for (const link of languageLinks) link.hash = window.location.hash;
  }

  syncLanguageLinks();
  window.addEventListener('hashchange', syncLanguageLinks);
}

if (plan) {
  const drawing = plan.querySelector('.plan-drawing');
  const phaseButtons = plan.querySelectorAll('[data-phase]');
  const courses = plan.querySelectorAll('[data-course]');
  const numerals = [...plan.querySelectorAll('[data-num]')];
  let finishDrawing;

  if (hasMotion) {
    const start = drawing.querySelector('.plan-start');
    const hatch = drawing.querySelector('.plan-hatch');
    const base = document.querySelector('.layer-base');

    for (const shape of [...courses, ...numerals]) {
      if (shape.dataset.course === '1' || shape.dataset.num === '1') continue;
      const overlay = shape.cloneNode(true);
      overlay.removeAttribute('data-course');
      overlay.removeAttribute('data-num');
      overlay.setAttribute('class', shape.dataset.course ? 'course-overlay' : 'numeral-overlay');
      overlay.setAttribute('aria-hidden', 'true');
      shape.after(overlay);
    }

    for (const button of phaseButtons) {
      const name = button.querySelector('.phase-name');
      const underline = document.createElement('span');
      underline.className = 'phase-underline';
      underline.setAttribute('aria-hidden', 'true');
      underline.textContent = name.textContent;
      name.append(underline);
    }

    finishDrawing = () => {
      drawing.classList.add('is-drawn');
      drawing.classList.remove('is-drawing');
      visibility.unobserve(start);
    };

    const visibility = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (target === start) {
          if (!isIntersecting) continue;
          if (!drawing.classList.contains('is-drawn')) drawing.classList.add('is-drawing');
          visibility.unobserve(start);
          continue;
        }
        target.classList.toggle('hatch-in-view', isIntersecting);
      }
    });

    drawing.addEventListener('focusin', (event) => {
      if (event.target.matches(':focus-visible')) finishDrawing();
    });
    hatch.addEventListener('animationend', () => {
      if (!hatch.getAnimations().some((animation) => animation.playState === 'running')) finishDrawing();
    });
    reducedMotion.addEventListener('change', () => {
      if (reducedMotion.matches) finishDrawing();
    });
    plan.querySelector('.plan-replay').addEventListener('click', () => {
      if (reducedMotion.matches) return;
      visibility.unobserve(start);
      drawing.classList.remove('is-drawn', 'is-drawing');
      // Commit the reset so a second click restarts the running CSS animations.
      drawing.getBoundingClientRect();
      drawing.classList.add('is-drawing');
    });
    visibility.observe(start);
    visibility.observe(drawing);
    visibility.observe(base);
  }

  for (const button of phaseButtons) {
    button.addEventListener('click', () => {
      const selected = numerals.find((numeral) => numeral.textContent === button.dataset.phase);
      const interrupted = finishDrawing && !drawing.classList.contains('is-drawn');
      if (interrupted) {
        drawing.classList.add('instant-phase');
        finishDrawing();
      }

      for (const phase of phaseButtons) {
        phase.setAttribute('aria-pressed', phase === button);
      }
      for (const course of courses) {
        course.classList.toggle('is-selected', course.dataset.course === selected.dataset.num);
      }
      for (const numeral of numerals) {
        numeral.classList.toggle('is-selected', numeral === selected);
      }
      if (interrupted) {
        drawing.getBoundingClientRect();
        drawing.classList.remove('instant-phase');
      }
    });
  }
}

const registry = document.querySelector('#registry');

if (registry) {
  const list = registry.querySelector('.registry-list');
  const rows = [...registry.querySelectorAll('[data-e]')];
  const filters = registry.querySelectorAll('[data-filter]');
  const caption = registry.querySelector('#registry-caption');
  const counts = {
    all: rows.length,
    live: rows.filter((row) => row.dataset.e === '1').length,
    idea: rows.filter((row) => row.dataset.e === '0').length,
  };

  function formatCounts(template, first, second) {
    return template.replace('{N}', String(first)).replace('{M}', String(second));
  }

  function showCount(shown) {
    caption.textContent = formatCounts(caption.dataset.countFormat, shown, counts.all);
  }

  const canAnimateFilter = hasMotion && 'adoptedStyleSheets' in document && 'replaceSync' in CSSStyleSheet.prototype;
  const positions = canAnimateFilter ? new CSSStyleSheet() : null;
  let finishFilter;
  if (positions) {
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, positions];
    reducedMotion.addEventListener('change', () => {
      if (reducedMotion.matches) finishFilter?.();
    });
  }

  function filterRows(filter) {
    const shown = rows.map((row) => filter === 'all' || row.dataset.e === (filter === 'live' ? '1' : '0'));
    if (!positions || reducedMotion.matches) {
      finishFilter?.();
      rows.forEach((row, index) => { row.hidden = !shown[index]; });
      showCount(counts[filter]);
      return;
    }

    const before = rows.map((row) => {
      if (row.hidden) return null;
      const { opacity, clipPath } = getComputedStyle(row);
      return { top: row.getBoundingClientRect().top, opacity, clipPath: clipPath === 'none' ? 'inset(0)' : clipPath };
    });
    const captionTop = caption.getBoundingClientRect().top;
    finishFilter?.();

    const listTop = list.getBoundingClientRect().top + list.clientTop;
    const leaving = rows.map((_, index) => !shown[index] && before[index] !== null);
    rows.forEach((row, index) => {
      row.classList.toggle('registry-leaving', leaving[index]);
      row.inert = leaving[index];
      row.hidden = !shown[index] && !leaving[index];
    });
    showCount(counts[filter]);

    const startRules = [];
    const endRules = [];
    rows.forEach((row, index) => {
      if (row.hidden) return;
      const old = before[index];
      const selector = `.registry-row:nth-child(${index + 1})`;
      if (leaving[index]) {
        const top = old.top - listTop;
        startRules.push(`${selector} { top: ${top}px; opacity: ${old.opacity}; clip-path: ${old.clipPath}; }`);
        endRules.push(`${selector} { top: ${top}px; opacity: 0; clip-path: inset(0 0 100%); }`);
      } else if (old) {
        const shift = old.top - row.getBoundingClientRect().top;
        startRules.push(`${selector} { transform: translateY(${shift}px); opacity: ${old.opacity}; clip-path: ${old.clipPath}; }`);
      } else {
        startRules.push(`${selector} { opacity: 0; clip-path: inset(0 0 100%); }`);
      }
    });

    const followShift = captionTop - caption.getBoundingClientRect().top;
    startRules.push(`:root { --registry-position: translateY(${followShift}px); --count-opacity: 0.55; }`);
    positions.replaceSync(startRules.join('\n'));
    // Apply the original positions before transitioning to the new layout.
    list.getBoundingClientRect();
    root.classList.add('registry-transition');
    positions.replaceSync(endRules.join('\n'));

    const timer = setTimeout(() => finishFilter?.(), 360);
    finishFilter = () => {
      clearTimeout(timer);
      root.classList.remove('registry-transition');
      rows.forEach((row, index) => {
        row.hidden = !shown[index];
        row.inert = false;
        row.classList.remove('registry-leaving');
      });
      positions.replaceSync('');
      finishFilter = undefined;
    };
  }

  const stoneSummary = formatCounts(registry.dataset.stoneSummary, counts.live, counts.idea);
  for (const summary of document.querySelectorAll('[data-stone-count]')) summary.textContent = stoneSummary;

  for (const button of filters) {
    const filter = button.dataset.filter;
    button.textContent = `${button.textContent.replace(/ \(\d+\)$/, '')} (${counts[filter]})`;

    button.addEventListener('click', () => {
      if (button.getAttribute('aria-pressed') === 'true') return;
      for (const option of filters) {
        option.setAttribute('aria-pressed', option === button);
      }
      filterRows(filter);
    });
  }
  showCount(counts.all);
}

if (hasMotion && plan) {
  const layers = document.querySelector('.layers');
  const list = registry.querySelector('.registry-list');
  const charter = document.querySelector('.charter-grid');
  const log = document.querySelector('.log-list');
  const logEntries = [...log.querySelectorAll('li:not(.log-ground) .log-entry')];
  const compact = matchMedia('(max-width: 760px)');
  const sections = [layers, list, charter, log].map((block) => ({
    section: block.closest('section'),
    block,
    items: block === log ? logEntries : block === layers ? [] : [...block.children],
  }));
  const pendingReveals = new Map();

  function cancelReveal(item) {
    clearTimeout(pendingReveals.get(item));
    pendingReveals.delete(item);
  }

  const smallEntrances = new IntersectionObserver((entries) => {
    for (const { target, intersectionRatio } of entries) {
      if (intersectionRatio === 0 || target.classList.contains('is-revealed')) {
        cancelReveal(target);
      } else if (intersectionRatio >= 0.15) {
        cancelReveal(target);
        target.classList.add('is-revealed');
      } else if (!pendingReveals.has(target)) {
        // A slow scroll can leave the first sliver of a row visible below 15%.
        pendingReveals.set(target, setTimeout(() => {
          pendingReveals.delete(target);
          target.classList.add('is-revealed');
        }, 240));
      }
    }
  }, { threshold: [0, 0.001, 0.15] });

  function observeSmallEntrances() {
    smallEntrances.disconnect();
    for (const item of pendingReveals.keys()) cancelReveal(item);
    if (!compact.matches) return;
    for (const { items } of sections) {
      for (const item of items) smallEntrances.observe(item);
    }
  }

  const blocks = new Map(sections.map(({ section, block, items }) => [section, [block, ...items]]));
  const exits = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) continue;
      for (const block of blocks.get(target)) {
        cancelReveal(block);
        block.classList.remove('is-revealed', 'axis-finished');
      }
    }
  });

  let entrances;
  function observeEntrances() {
    entrances?.disconnect();
    const bottomMargin = Math.round(window.innerHeight * 0.15);
    const availableHeight = window.innerHeight - bottomMargin;
    const targets = new Map();
    for (const { section, block } of sections) {
      if (!compact.matches) {
        targets.set(section, block);
      } else if (block === layers || block === log) {
        targets.set(block, block);
      }
    }
    const thresholds = new Map([...targets.keys()].map((target) => {
      const height = target.getBoundingClientRect().height;
      return [target, Math.min(0.375, availableHeight * 0.85 / Math.max(1, height))];
    }));

    entrances = new IntersectionObserver((entries) => {
      for (const { target, intersectionRatio } of entries) {
        if (intersectionRatio >= thresholds.get(target)) targets.get(target).classList.add('is-revealed');
      }
    }, { rootMargin: `0px 0px -${bottomMargin}px 0px`, threshold: [...new Set(thresholds.values())] });
    for (const target of targets.keys()) entrances.observe(target);
  }

  const firstMarker = logEntries[0].querySelector('.log-marker');
  log.addEventListener('animationend', (event) => {
    const finished = compact.matches
      ? event.target === logEntries[0] && event.pseudoElement === '::before'
      : event.target === firstMarker;
    if (finished && log.classList.contains('is-revealed')) log.classList.add('axis-finished');
  });
  for (const { section } of sections) exits.observe(section);
  observeEntrances();
  observeSmallEntrances();
  compact.addEventListener('change', observeSmallEntrances);
  window.addEventListener('resize', observeEntrances);

  const sheet = document.querySelector('.sheet');
  const rulers = sheet.querySelectorAll('.zones');
  const mouse = matchMedia('(hover: hover) and (pointer: fine)');
  let bounds;
  let activeZone = -1;

  function highlightZone(index) {
    if (activeZone === index) return;
    for (const ruler of rulers) {
      ruler.children[activeZone]?.classList.remove('is-pointed');
      ruler.children[index]?.classList.add('is-pointed');
    }
    activeZone = index;
  }

  function measureRuler() {
    bounds = rulers[0].getBoundingClientRect();
    highlightZone(-1);
  }

  sheet.addEventListener('pointerenter', measureRuler);
  window.addEventListener('resize', measureRuler);
  sheet.addEventListener('pointerleave', () => highlightZone(-1));
  sheet.addEventListener('pointermove', (event) => {
    if (!mouse.matches || event.pointerType !== 'mouse' || reducedMotion.matches) return;
    if (!bounds) measureRuler();
    const position = (event.clientX - bounds.left) / bounds.width;
    const columns = compact.matches ? 4 : rulers[0].children.length;
    highlightZone(position < 0 || position >= 1 ? -1 : Math.floor(position * columns));
  });
  root.classList.add('motion-ready');
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      console.warn('Не удалось включить офлайн-режим.', error);
    });
  });
}
