import { GPU_TIERS } from '../core/config.js';

export function itemIcon(kind) {
  return `<span class="part-icon part-icon--${kind}" aria-hidden="true"></span>`;
}

export function recipeParts(tier) {
  const { vram, cooler } = GPU_TIERS[tier];
  const parts = [ ['chip', 'Etched chip'], ['board', 'Board'] ];
  if (vram) parts.push(['vram', `1 RAM kit · ${vram} module${vram === 1 ? '' : 's'}`]);
  parts.push([cooler, cooler === 'fan' ? 'Fan' : 'Liquid']);
  return `<ul class="recipe-parts" aria-label="Parts per GPU">${parts.map(([kind, label]) => (
    `<li>${itemIcon(kind)}<span>${label}</span></li>`
  )).join('')}</ul>`;
}
