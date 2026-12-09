import type { ImageMetadata } from 'astro';

/**
 * Art-directed scene images (hero night track, hand holding the phone, footer
 * horizon). Drop `hero.webp`, `hand.webp`, `footer.webp` into src/assets/scenes
 * and they are used automatically; until then each section draws a stand-in.
 */
const files = import.meta.glob<{ default: ImageMetadata }>('../assets/scenes/*.{webp,png,jpg,jpeg,avif}', {
  eager: true,
});

export function scene(name: 'hero' | 'hand' | 'footer'): ImageMetadata | undefined {
  const hit = Object.entries(files).find(([path]) => path.split('/').pop()?.startsWith(`${name}.`));
  return hit?.[1].default;
}
