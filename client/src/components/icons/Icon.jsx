import React from 'react';

// Icônes de l’interface. Les noms accessibles sont portés par les commandes.
const paths = {
  calendar: 'M6 4h12a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3ZM3 10h18M7 2v5m10-5v5M7 14h2m4 0h3m-9 3h2',
  history: 'M3 4v5h5M3 9a9 9 0 1 1 0 6M12 7v5l3 2',
  book: 'M12 6C9 4 5 4 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  moon: 'M21 13A9 9 0 1 1 11 3a8 8 0 0 0 10 10Z',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4',
  sunset: 'M2 17h20M6 21h12M6 17a6 6 0 0 1 12 0M12 2v5m-8 1 2 2m14-2-2 2M1 13h2m18 0h2',
  route: 'M8 3 2 21M16 3l6 18M12 4v2m0 4v3m0 4v4',
  bus: 'M5 18V6a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v12ZM5 11h14M8 15h1m6 0h1M7 18v3m10-3v3M2 7v4m20-4v4',
  pin: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  person: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM5 21a7 7 0 0 1 14 0',
  settings: 'M2 7h3m6 0h11m-20 10h11m6 0h3M11 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0Zm8 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  down: 'm6 9 6 6 6-6',
  plus: 'M5 12h14M12 5v14',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  copy: 'M9 10a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2ZM15 5V4a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h1',
  trash: 'M3 6h18m-12 0V3h6v3m-10 0 1 15h12l1-15m-9 4v7m4-7v7',
  clock: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0 1 19 0ZM12 6v6l4 2',
  wheel: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM2 11Q12 8 22 11M3 13q7-1 7 8m11-8q-7-1-7 8M12 13v.2',
  coffee: 'M3 8h14v6a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6Zm14 0h2a3 3 0 0 1 0 6h-2M6 2v2m4-2v2m4-2v2',
  work: 'M3 7h18v13H3ZM9 7V4h6v3M3 12q9 3 18 0M12 12v3',
  chart: 'M4 19V9m8 10V4m8 15v-7',
  timer: 'M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM10 2h4M12 2v4m0 8 3-4m3-2 2-2',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 11v5m0-9v.3',
  file: 'M5 3h9l5 5v13H5Zm8 0v6h6M9 13h6m-6 4h6',
  check: 'm4 12 5 5L20 6',
};

export function Icon({ name, size = 20 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={paths[name]} />
  </svg>;
}
