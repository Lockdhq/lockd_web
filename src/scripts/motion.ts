/**
 * GSAP + ScrollTrigger, registered once. Everything scroll-driven on the page
 * goes through here so it shares one timeline engine and one reduced-motion
 * switch.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Pinned sections add scroll space below themselves, so every trigger has to
// be measured in page order. Sections register in import order; once
// everything (fonts, posters) has loaded, re-sort and re-measure.
addEventListener('load', () => {
  ScrollTrigger.sort();
  ScrollTrigger.refresh();
});

export const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const wide = () => window.matchMedia('(min-width: 1024px)').matches;
export { gsap, ScrollTrigger };

/** Wraps each word of an element in a span (keeping <br>), returning the spans. */
export function words(el: HTMLElement): HTMLElement[] {
  if (!el.dataset.split) {
    el.dataset.split = '1';
    const walk = (node: Node) => {
      for (const child of [...node.childNodes]) {
        if (child.nodeType === Node.TEXT_NODE) {
          const frag = document.createDocumentFragment();
          for (const part of (child.textContent ?? '').split(/(\s+)/)) {
            if (!part) continue;
            if (/^\s+$/.test(part)) frag.append(part);
            else {
              const s = document.createElement('span');
              s.className = 'w';
              s.textContent = part;
              frag.append(s);
            }
          }
          child.replaceWith(frag);
        } else if (child.nodeType === Node.ELEMENT_NODE && (child as Element).tagName !== 'BR') walk(child);
      }
    };
    walk(el);
  }
  return [...el.querySelectorAll<HTMLElement>('.w')];
}
