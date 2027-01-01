export const api = globalThis.browser ?? globalThis.chrome;
export const ORIGIN = { origins: ['https://mail.google.com/*'] };

// [name, background, highlight], the same backgrounds as in Stemail.
export const LOOKS = {
  night: ['Night', 'linear-gradient(#0b1a30,#173f6b 60%,#3b6f95)', '#ffb37a'],
  ocean: ['Ocean', '#0e4d6e', '#8fdcf5'],
  forest: ['Forest', '#1d4a3a', '#a5e3bd'],
  aurora: ['Aurora', 'linear-gradient(135deg,#0b2447,#19736f,#8fd9a8)', '#a4ecc0'],
  sunset: ['Sunset', 'linear-gradient(135deg,#33205f,#b8436f,#ffa45e)', '#ffbd8a'],
  berry: ['Berry', 'linear-gradient(135deg,#2a1a5e,#8e3b9e,#f08bb1)', '#f5b0cb'],
  ember: ['Ember', 'linear-gradient(135deg,#2a0f1c,#a5331f,#f2a03d)', '#f7bd72'],
  peach: ['Peach', 'linear-gradient(135deg,#ffd9b8,#f7a8b8,#b9a7e8)', '#ffc9a3'],
};
export const DEFAULTS = { notify: true, details: true, every: 1, look: 'night' };
export const readSettings = () => api.storage.local.get(DEFAULTS);
