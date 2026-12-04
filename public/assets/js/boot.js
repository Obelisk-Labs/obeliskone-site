const themeStorageKey = 'obelisk-theme';
const themeColorMetas = [...document.querySelectorAll('meta[name="theme-color"]')];
const systemThemeColors = themeColorMetas.map((meta) => meta.content);
const colorSchemeMeta = document.querySelector('meta[name="color-scheme"]');

function setObeliskTheme(theme) {
  const { dataset } = document.documentElement;
  const manual = theme === 'light' || theme === 'dark';
  if (manual) dataset.theme = theme;
  else delete dataset.theme;

  colorSchemeMeta.content = manual ? theme : 'light dark';
  const manualColor = systemThemeColors[theme === 'dark' ? 1 : 0];
  themeColorMetas.forEach((meta, index) => {
    meta.content = manual ? manualColor : systemThemeColors[index];
  });
}

try {
  setObeliskTheme(localStorage.getItem(themeStorageKey));
} catch {
  // The document defaults to the system preference when storage is unavailable.
}

if (document.currentScript.hasAttribute('data-motion') && 'IntersectionObserver' in window && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
  const root = document.documentElement;
  root.classList.add('has-motion');

  document.addEventListener('DOMContentLoaded', () => {
    if (!root.classList.contains('motion-ready')) root.classList.remove('has-motion');
  }, { once: true });
}
