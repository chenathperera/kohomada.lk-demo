// GSAP + ScrollTrigger, Lenis smooth scroll, and React Bits-inspired interactive components
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

const prefersReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let lenisInstance = null;

/* ---------- 1. Lenis Smooth Scroll synced with GSAP ---------- */
function initLenis() {
  if (prefersReduced) return;
  lenisInstance = new Lenis({
    duration: 1.05,
    easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
    wheelMultiplier: 0.95
  });
  lenisInstance.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(time => lenisInstance.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  // Pause Lenis when a modal opens so modal scroll works naturally
  const modalObserver = new MutationObserver(() => {
    if (document.body.classList.contains('modal-open')) lenisInstance.stop();
    else lenisInstance.start();
  });
  modalObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
}

export function smoothScrollTo(target) {
  const el = typeof target === 'string' ? document.querySelector(target) : target;
  if (!el) return;
  if (lenisInstance && !prefersReduced) {
    lenisInstance.scrollTo(el, { offset: -80 });
  } else {
    el.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
  }
}

/* ---------- 2. GSAP + ScrollTrigger Animations ---------- */
function initHeroAndScrollAnimations() {
  if (prefersReduced) return;

  // Staggered Hero entrance
  const heroItems = document.querySelectorAll('.hero-eyebrow, #heroHeadline, .hero-copy > p, .smart-search-wrap');
  if (heroItems.length) {
    gsap.fromTo(heroItems,
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: 0.72, stagger: 0.08, ease: 'power3.out', clearProps: 'transform,opacity' }
    );
  }
  const heroArt = document.querySelector('.hero-art-frame');
  if (heroArt) {
    gsap.fromTo(heroArt,
      { opacity: 0, y: 24, scale: 0.96 },
      { opacity: 1, y: 0, scale: 1, duration: 0.85, delay: 0.15, ease: 'power3.out', clearProps: 'transform,opacity' }
    );
  }

  // Scroll-triggered reveals for sections
  document.querySelectorAll('.services-section .section-heading, .category-section .section-heading, .business-section .section-heading, .community-section .section-heading, .owner-row').forEach(section => {
    gsap.fromTo(section,
      { opacity: 0, y: 26 },
      {
        opacity: 1,
        y: 0,
        duration: 0.7,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
        scrollTrigger: { trigger: section, start: 'top 88%', once: true }
      }
    );
  });

  // Subtle magnetic pull (React Bits Magnet style) on key CTAs
  document.querySelectorAll('.hero-float-card, .owner-banner .btn').forEach(bindMagnet);
}

export function animateCards(selector) {
  if (prefersReduced) return;
  const nodes = document.querySelectorAll(selector);
  if (!nodes.length) return;
  gsap.fromTo(nodes,
    { opacity: 0, y: 18 },
    { opacity: 1, y: 0, duration: 0.45, stagger: 0.04, ease: 'power2.out', overwrite: true, clearProps: 'transform,opacity' }
  );
  bindSpotlightCards(nodes);
}

/* ---------- 3. React Bits: SpotlightCard & Magnet Interactions ---------- */
export function bindSpotlightCards(elements) {
  const list = elements || document.querySelectorAll('.business-card');
  list.forEach(card => {
    if (card.dataset.spotlightBound) return;
    card.dataset.spotlightBound = '1';
    card.classList.add('rb-spotlight');
    card.addEventListener('pointermove', e => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
      card.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
    });
  });
}

function bindMagnet(el) {
  if (!el || el.dataset.magnetBound || prefersReduced) return;
  el.dataset.magnetBound = '1';
  el.addEventListener('pointermove', e => {
    const rect = el.getBoundingClientRect();
    const dx = (e.clientX - rect.left - rect.width / 2) * 0.14;
    const dy = (e.clientY - rect.top - rect.height / 2) * 0.14;
    gsap.to(el, { x: dx, y: dy, duration: 0.25, ease: 'power2.out' });
  });
  el.addEventListener('pointerleave', () => {
    gsap.to(el, { x: 0, y: 0, duration: 0.45, ease: 'elastic.out(1, 0.45)' });
  });
}

/* ---------- Boot ---------- */
export function initMotion() {
  initLenis();
  initHeroAndScrollAnimations();
  bindSpotlightCards();
}
