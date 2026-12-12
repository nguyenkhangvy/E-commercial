'use strict';
// Light / dark mode: start from the saved choice, else from the system setting (prefers-color-scheme),
// then a button switches html[data-theme] and saves the choice in localStorage.
(function () {
  const root = document.documentElement;
  const saved = localStorage.getItem('unigear-theme');
  const system = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  const apply = theme => {
    root.dataset.theme = theme;
    if (button) {
      button.textContent = theme === 'dark' ? '☀ Sáng' : '☾ Tối';
      button.setAttribute('aria-label', theme === 'dark' ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối');
    }
  };
  let button = null;
  apply(saved || system);
  document.addEventListener('DOMContentLoaded', () => {
    button = document.createElement('button');
    button.type = 'button';
    button.className = 'theme-toggle';
    button.onclick = () => {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      localStorage.setItem('unigear-theme', next);
      apply(next);
    };
    document.body.append(button);
    apply(root.dataset.theme);
  });
})();
