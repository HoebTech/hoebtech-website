(() => {
  const burger = document.querySelector('.burger');
  const menu = document.getElementById('menu');

  const setMenu = (open) => {
    menu.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };
  const isOpen = () => menu.classList.contains('open');

  // Dismiss a stale drawer on fold or rotation, but ignore toolbar height changes.
  let menuWidth = window.innerWidth;
  window.addEventListener('resize', () => {
    if (window.innerWidth !== menuWidth && menu.classList.contains('open')) setMenu(false);
    menuWidth = window.innerWidth;
  });
  burger.addEventListener('click', () => setMenu(!isOpen()));
  document.querySelector('.brand').addEventListener('click', () => setMenu(false));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen()) { setMenu(false); burger.focus(); }
  });

  // Contact topic: drives the pressed chip, the visible subject line and the mailto link.
  const chips = document.querySelectorAll('button.chip');
  const email = document.getElementById('email-link');
  const subjectText = document.getElementById('email-subject');

  const setTopic = (topic) => {
    const subject = topic === 'General' ? 'Let’s talk' : topic + ' question';
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.topic === topic)));
    subjectText.textContent = subject;
    email.href = 'mailto:Sales@HoebTech.com?subject=' + encodeURIComponent(subject);
  };
  document.querySelectorAll('[data-topic]').forEach((el) => {
    el.addEventListener('click', () => setTopic(el.dataset.topic));
  });

  // Arriving on a deep link: the web font can reflow the page after the browser has jumped to
  // the section, so realign once it has loaded, unless the visitor is already moving around or
  // this is a reload. Smooth scrolling (see .loaded in the CSS) only starts after that.
  const target = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
  const visit = performance.getEntriesByType('navigation')[0];
  let moved = false;
  ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((type) => {
    addEventListener(type, () => { moved = true; }, { once: true, passive: true });
  });
  addEventListener('load', () => document.fonts.ready.then(() => {
    if (target && !moved && visit && visit.type === 'navigate') target.scrollIntoView();
    document.documentElement.classList.add('loaded');
  }));
})();
