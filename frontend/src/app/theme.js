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
    // AI sales advisor in a small corner window (chat.html inside an iframe, same origin, so the
    // session and the rate limit work as on the full page). The button toggles it; X closes it.
    const advisor = document.createElement('button');
    advisor.type = 'button';
    advisor.className = 'ai-advisor-link';
    advisor.textContent = 'Tư vấn AI';
    advisor.setAttribute('aria-expanded', 'false');
    const widget = document.createElement('section');
    widget.className = 'ai-advisor-widget';
    widget.hidden = true;
    widget.setAttribute('aria-label', 'Trợ lý tư vấn AI');
    widget.innerHTML = '<header><strong>Tư vấn mua hàng (AI)</strong><button type="button" aria-label="Đóng">×</button></header>';
    let frame = null;
    const toggle = open => {
      widget.hidden = !open;
      advisor.setAttribute('aria-expanded', String(open));
      if (open && !frame) {             // load the chat only the first time it is opened
        frame = document.createElement('iframe');
        frame.src = 'chat.html?embed=1';
        frame.title = 'Trợ lý tư vấn AI';
        widget.append(frame);
      }
    };
    advisor.onclick = () => toggle(widget.hidden);
    widget.querySelector('header button').onclick = () => toggle(false);
    document.body.append(widget, advisor);
    apply(root.dataset.theme);
  });
})();
