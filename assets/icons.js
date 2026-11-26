const paths = {
  collection: 'M12 2 22 12 12 22 2 12Z M12 8l4 4-4 4-4-4Z',
  add: 'M12 2 22 12 12 22 2 12Z M8 12h8m-4-4v8',
  settings: 'M12 2 22 12 12 22 2 12Z M8 9h8M8 15h8m-5-8v4m2 2v4',
  search: 'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0ZM14.5 14.5 21 21',
  filter: 'M3 4h18l-7 8v6l-4 2v-8Z',
  sort: 'M4 6h11M4 12h8M4 18h5m9-12v13m-3-3 3 3 3-3',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  list: 'M8 5h13M8 12h13M8 19h13M3 5h1m-1 7h1m-1 7h1',
  back: 'm13 5-7 7 7 7M6 12h15',
  copy: 'M8 8h12v13H8zM16 8V3H3v13h5',
  MOTION: 'M2 15l20-10-8 14-3-5-5 4 2-6m3 2 11-9',
  FORCE: 'M13 2 4 14h7l-1 8 10-13h-8Z',
  MATTER: 'M12 2 21 8 18 19l-6 3-6-3L3 8Z M3 8l9 3 9-3m-9-6v20m-6-3 6-8 6 8',
  VITALITY: 'M12 22V8m0 9C4 17 3 11 3 8c6 0 9 2 9 9Zm0-4c0-7 3-10 9-11 0 6-3 10-9 11Z',
  MIND: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  EMOTION: 'M12 21 3 12Q0 5 7 4q3 0 5 4 2-4 5-4 7 1 4 8Z M3 12h5l2-3 3 6 2-3h6',
  VOICE: 'M3 22 17 8M6 18C3 9 12 3 22 2c-1 9-7 17-16 16Zm7-5h5',
  BOND: 'm10 7 3-3a5 5 0 0 1 7 7l-3 3m-3 3-3 3a5 5 0 0 1-7-7l3-3m1 6 8-8',
  SHIFT: 'M21 8C17 1 5 3 4 12c-1 8 9 11 14 6 4-4 0-10-4-9-4 0-5 5-2 6m5-7h4V4',
  DIMENSION: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM22 5C18 1-1 15 2 19S25 9 22 5Z',
  ORDER: 'M12 3v18m-6 0h12M4 7h16M4 7l-3 8h6Zm16 0-3 8h6Z',
  ESSENCE: 'M12 1l3 8 8 3-8 3-3 8-3-8-8-3 8-3Z M12 8l4 4-4 4-4-4Z',
  FATE: 'M5 2h14M5 22h14M7 2v5l5 5 5-5V2M7 22v-5l5-5 5 5v5m-8-3 3-3 3 3',
  VALUE: 'M6 4h12l5 6-11 11L1 10Z M1 10h22M6 4l6 17 6-17M8 10l4-6 4 6',
};
export function icon(name, className = '') {
  return `<svg aria-hidden="true" class="${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[name]}"/></svg>`;
}
