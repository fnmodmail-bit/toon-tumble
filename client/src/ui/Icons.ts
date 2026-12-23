// Crisp bold game-show SVG icons — ZERO emojis anywhere!
export type IconName =
  | 'play'
  | 'wardrobe'
  | 'crown'
  | 'users'
  | 'bot'
  | 'link'
  | 'check'
  | 'volumeOn'
  | 'volumeOff'
  | 'edit'
  | 'trophy'
  | 'flag'
  | 'door'
  | 'grid'
  | 'spin'
  | 'hex'
  | 'eye'
  | 'home'
  | 'refresh'
  | 'wave'
  | 'jump'
  | 'dive'
  | 'sparkles'
  | 'chevronDown'
  | 'close'
  | 'fullscreen'
  | 'exitFullscreen';

const PATHS: Record<IconName, string> = {
  play: '<polygon points="6 4 20 12 6 20 6 4" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
  wardrobe: '<path d="M12 4a2 2 0 1 1 2 2c0 1.2-2 1.8-2 3m0 0L4 15.5a1.5 1.5 0 0 0 1 2.5h14a1.5 1.5 0 0 0 1-2.5L12 9z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  crown: '<path d="M3 18h18l-2-10-4.5 4L12 5l-2.5 7L5 8l-2 10z" fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/><circle cx="9" cy="7" r="4" fill="none" stroke="currentColor" stroke-width="2.3"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/>',
  bot: '<rect x="4" y="8" width="16" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="2.3"/><path d="M12 4v4M9 13h.01M15 13h.01M9 16h6" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l2.83-2.83a5 5 0 0 0-7.07-7.07L11.8 5.1" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M14 11a5 5 0 0 0-7.54-.54l-2.83 2.83a5 5 0 0 0 7.07 7.07l1.5-1.46" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  check: '<polyline points="4 12 9 17 20 6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
  volumeOn: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a9.5 9.5 0 0 1 0 14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  volumeOff: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><line x1="22" y1="9" x2="16" y2="15" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><line x1="16" y1="9" x2="22" y2="15" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>',
  edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>',
  trophy: '<path d="M6 9H4a2 2 0 0 1-2-2V5h4M18 9h2a2 2 0 0 0 2-2V5h-4M6 4h12v6a6 6 0 0 1-12 0V4zM12 16v4M8 20h8" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>',
  flag: '<path d="M4 21V4m0 0h13l-2.5 5L17 14H4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  door: '<path d="M4 21h16M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/><circle cx="14" cy="12" r="1.4" fill="currentColor"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="2.3"/><rect x="14" y="3" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="2.3"/><rect x="3" y="14" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="2.3"/><rect x="14" y="14" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="2.3"/>',
  spin: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><polyline points="21 3 21 8 16 8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  hex: '<polygon points="12 2 20.5 7 20.5 17 12 22 3.5 17 3.5 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>',
  eye: '<path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="2.3"/><circle cx="12" cy="12" r="3" fill="currentColor"/>',
  home: '<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5z" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 15.5-6.3L21 8M21 12a9 9 0 0 1-15.5 6.3L3 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><polyline points="21 3 21 8 16 8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><polyline points="3 21 3 16 8 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  wave: '<path d="M7 11V5a1.5 1.5 0 0 1 3 0v4m0-5a1.5 1.5 0 0 1 3 0v5m0-4a1.5 1.5 0 0 1 3 0v6m0-3a1.5 1.5 0 0 1 3 0v4a7 7 0 0 1-7 7h-1a6 6 0 0 1-6-6v-3a1.5 1.5 0 0 1 3 0" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  jump: '<path d="M12 19V5m0 0l-6 6m6-6l6 6" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
  dive: '<path d="M4 12h15m0 0l-5-5m5 5l-5 5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
  sparkles: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z" fill="currentColor"/>',
  chevronDown: '<polyline points="6 9 12 15 18 9" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
  close: '<line x1="18" y1="6" x2="6" y2="18" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/><line x1="6" y1="6" x2="18" y2="18" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>',
  fullscreen: '<path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  exitFullscreen: '<path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
};

export function icon(name: IconName, size = 18): string {
  return `<svg class="svg-ico" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${PATHS[name]}</svg>`;
}
