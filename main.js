(() => {
  'use strict';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 760px)');
  const header = document.querySelector('.site-header');
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('#site-nav');
  const navLinks = [...nav.querySelectorAll('a')];

  function setMenu(open, returnFocus = false) {
    header.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (returnFocus) toggle.focus();
  }
  toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
  header.addEventListener('click', event => {
    if (event.target.closest('a') && mobile.matches) {
      const fromMenu = nav.contains(event.target);
      const destination = document.querySelector(event.target.closest('a').hash);
      setMenu(false);
      if (fromMenu && destination) {
        destination.setAttribute('tabindex', '-1');
        destination.focus({ preventScroll: true });
      }
    }
  });
  document.addEventListener('click', event => {
    if (!header.contains(event.target) && header.classList.contains('menu-open')) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && header.classList.contains('menu-open')) setMenu(false, true);
  });
  mobile.addEventListener('change', () => setMenu(false));

  const sections = [...document.querySelectorAll('main section[id]')];
  function updateNav() {
    header.classList.toggle('scrolled', window.scrollY > 24);
    const line = Math.min(window.innerHeight * .35, 240);
    const current = [...sections].reverse().find(section => section.getBoundingClientRect().top <= line);
    navLinks.forEach(link => {
      const active = link.hash === `#${current?.id || 'home'}`;
      link.classList.toggle('current', active);
      if (active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  let scrollFrame = 0;
  addEventListener('scroll', () => {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(() => { scrollFrame = 0; updateNav(); });
  }, { passive: true });
  addEventListener('resize', updateNav, { passive: true });
  updateNav();

  // CSS animates the intro and hero; GSAP handles scroll entrances when available.
  if (!motion.matches) {
    const intro = document.querySelector('.intro');
    try {
      if (!sessionStorage.getItem('iqrash-intro-viewed')) {
        intro.classList.add('run');
        sessionStorage.setItem('iqrash-intro-viewed', '1');
      }
    } catch { /* The intro is optional if browser storage is disabled. */ }
    intro.addEventListener('animationend', event => {
      if (event.target === intro) intro.remove();
    });
    let index = 0;
    document.querySelectorAll('.hero-line').forEach(line => {
      const words = line.textContent.trim().split(/\s+/);
      line.replaceChildren();
      words.forEach((word, wordIndex) => {
        if (wordIndex) line.append(' ');
        const wrapper = document.createElement('span');
        wrapper.style.whiteSpace = 'nowrap';
        for (const letter of word) {
          const character = document.createElement('span');
          character.className = 'hero-char';
          character.style.setProperty('--i', index++);
          character.textContent = letter;
          wrapper.append(character);
        }
        line.append(wrapper);
      });
    });
  }

  if (window.gsap && window.ScrollTrigger) {
    const { gsap, ScrollTrigger } = window;
    gsap.registerPlugin(ScrollTrigger);
    const conditions = gsap.matchMedia();
    conditions.add('(prefers-reduced-motion: no-preference)', () => {
      const reveal = (targets, trigger, stagger = 0) => gsap.from(targets, {
        opacity: 0, y: 20, duration: .69, stagger, ease: 'power2.out', clearProps: 'opacity,transform',
        scrollTrigger: { trigger, start: 'top 92%', once: true }
      });
      document.querySelectorAll('.reveal:not(.service-card):not(.values article)').forEach(el => reveal(el, el));
      // Stagger only within visible rows so mobile cards do not animate offscreen in advance.
      for (const { selector, count } of [{ selector: '.service-card', count: mobile.matches ? 2 : 3 }, { selector: '.values article', count: mobile.matches ? 1 : 3 }]) {
        const cards = [...document.querySelectorAll(selector)];
        for (let index = 0; index < cards.length; index += count) reveal(cards.slice(index, index + count), cards[index], .09);
      }
      gsap.from('.image-mask', { clipPath: 'inset(0% 0% 12% 0%)', duration: .9, clearProps: 'clipPath', scrollTrigger: { trigger: '.image-mask', start: 'top 92%', once: true } });
    });
    conditions.add('(min-width: 761px) and (prefers-reduced-motion: no-preference)', () => {
      gsap.to('.parallax', { yPercent: -8, ease: 'none', scrollTrigger: { trigger: '.about-media', start: 'top bottom', end: 'bottom top', scrub: true } });
    });
  } else if (!motion.matches && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(({ target, isIntersecting }) => {
        if (isIntersecting) { target.classList.add('in-view'); observer.unobserve(target); }
      });
    }, { threshold: .08 });
    document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
    document.documentElement.classList.add('io-motion');
  }

  const filters = [...document.querySelectorAll('[data-filter]')];
  const items = [...document.querySelectorAll('.gallery-item')];
  const empty = document.querySelector('.gallery-empty');
  const galleryStatus = document.querySelector('#gallery-status');
  let visible = items;
  filters.forEach(filter => filter.addEventListener('click', () => {
    filters.forEach(button => button.setAttribute('aria-pressed', String(button === filter)));
    const category = filter.dataset.filter;
    visible = items.filter(item => category === 'all' || item.dataset.category === category);
    items.forEach(item => {
      item.hidden = !visible.includes(item);
      item.classList.remove('filter-in');
    });
    if (!motion.matches) requestAnimationFrame(() => {
      visible.forEach((item, i) => {
        item.style.animationDelay = `${i * 40}ms`;
        item.classList.add('filter-in');
      });
    });
    empty.hidden = visible.length > 0;
    galleryStatus.textContent = visible.length ? `${visible.length} gallery ${visible.length === 1 ? 'image' : 'images'} shown.` : 'No photographs available in this category.';
    if (window.ScrollTrigger) requestAnimationFrame(() => window.ScrollTrigger.refresh());
  }));

  const dialog = document.querySelector('.lightbox');
  const image = dialog.querySelector('img');
  const caption = dialog.querySelector('figcaption');
  const closeButton = dialog.querySelector('.light-close');
  const prevButton = dialog.querySelector('.light-prev');
  const nextButton = dialog.querySelector('.light-next');
  let activeIndex = 0;
  let opener;
  let closeTimer = 0;
  function renderImage() {
    const item = visible[activeIndex];
    image.src = item.href;
    image.alt = item.querySelector('img').alt;
    caption.textContent = `${item.dataset.label} · ${activeIndex + 1} of ${visible.length}`;
    prevButton.disabled = nextButton.disabled = visible.length < 2;
    image.classList.remove('swap');
    if (!motion.matches) {
      void image.offsetWidth;
      image.classList.add('swap');
    }
  }
  function advance(direction) {
    if (visible.length < 2) return;
    activeIndex = (activeIndex + direction + visible.length) % visible.length;
    renderImage();
  }
  function closeLightbox() {
    dialog.classList.remove('is-open');
    clearTimeout(closeTimer);
    if (motion.matches) dialog.close();
    else closeTimer = setTimeout(() => dialog.close(), 230);
  }
  if (typeof dialog.showModal === 'function') {
    items.forEach(item => item.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      opener = item;
      activeIndex = visible.indexOf(item);
      renderImage();
      dialog.showModal();
      requestAnimationFrame(() => { if (dialog.open) dialog.classList.add('is-open'); });
      closeButton.focus();
    }));
    closeButton.addEventListener('click', closeLightbox);
    prevButton.addEventListener('click', () => advance(-1));
    nextButton.addEventListener('click', () => advance(1));
    dialog.addEventListener('cancel', event => { event.preventDefault(); closeLightbox(); });
    dialog.addEventListener('close', () => opener?.focus({ preventScroll: true }));
    dialog.addEventListener('click', event => { if (event.target === dialog) closeLightbox(); });
    dialog.addEventListener('keydown', event => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        advance(event.key === 'ArrowLeft' ? -1 : 1);
      }
    });
    let touch;
    image.addEventListener('touchstart', event => {
      const point = event.changedTouches[0];
      touch = [point.clientX, point.clientY];
    }, { passive: true });
    image.addEventListener('touchend', event => {
      if (!touch) return;
      const point = event.changedTouches[0];
      const dx = point.clientX - touch[0];
      if (Math.abs(dx) > 48 && Math.abs(point.clientY - touch[1]) < 45) advance(dx < 0 ? 1 : -1);
      touch = null;
    }, { passive: true });
    image.addEventListener('touchcancel', () => { touch = null; });
  }

  const form = document.querySelector('#booking-form');
  const { customer, phone, date, time, service, message } = form.elements;
  const status = document.querySelector('#booking-status');
  const fallback = document.querySelector('#booking-fallback');
  const salonTimeZone = 'Asia/Karachi';
  const isoDay = () => new Intl.DateTimeFormat('sv-SE', { timeZone: salonTimeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  date.min = isoDay();
  date.addEventListener('focus', () => { date.min = isoDay(); });
  form.addEventListener('input', event => {
    event.target.setCustomValidity?.('');
    status.hidden = true;
  });
  document.querySelectorAll('.service-link').forEach(link => link.addEventListener('click', () => {
    service.value = link.dataset.service;
    status.hidden = true;
  }));
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!customer.value.trim()) customer.setCustomValidity('Please enter your name.');
    const phoneDigits = phone.value.replace(/\D/g, '');
    if (!/^[+\d ().-]+$/.test(phone.value) || phoneDigits.length < 7 || phoneDigits.length > 15) {
      phone.setCustomValidity('Enter a phone number with 7 to 15 digits.');
    }
    date.min = isoDay();
    if (date.value && date.value < date.min) date.setCustomValidity('Choose today or a future date.');
    if (!form.reportValidity()) return;
    const selectedDay = new Intl.DateTimeFormat('en-PK', { dateStyle: 'long', timeZone: salonTimeZone }).format(new Date(`${date.value}T12:00:00+05:00`));
    const booking = [
      'Hello IQRASH Salon, I’d like to enquire about an appointment.', '',
      `Name: ${customer.value.trim()}`, `Phone: ${phone.value.trim()}`, `Service: ${service.value}`,
      `Preferred date: ${selectedDay}`, `Preferred time: ${time.value} (Pakistan time)`,
      `Message: ${message.value.trim() || 'No additional message.'}`, '',
      'Please let me know if this date and time are available.'
    ].join('\n');
    const url = `https://wa.me/923329990159?text=${encodeURIComponent(booking)}`;
    fallback.href = url;
    status.hidden = false;
    window.open(url, '_blank', 'noopener,noreferrer');
  });

  form.querySelector('[type="submit"]').disabled = false;
  document.querySelector('#year').textContent = new Date().getFullYear();
})();
