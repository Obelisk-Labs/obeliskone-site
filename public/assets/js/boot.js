if ('IntersectionObserver' in window && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
  const root = document.documentElement;
  root.classList.add('has-motion');

  document.addEventListener('DOMContentLoaded', () => {
    if (!root.classList.contains('motion-ready')) root.classList.remove('has-motion');
  }, { once: true });
}
