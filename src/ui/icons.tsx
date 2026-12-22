// A small consistent line-icon set (24px grid, 1.8 stroke, currentColor). Replaces emoji in navigation so
// the app looks the same on every device.
const PATHS: Record<string, string> = {
  home: 'M3 10.5 12 3l9 7.5M5.5 9v11h13V9M10 20v-6h4v6',
  squad: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.8c2 .7 3.2 2.4 3.5 5.2',
  tactics: 'M4 3h16v18H4zM4 12h16M12 3v3.5M12 17.5V21M9.5 12a2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0-5 0',
  comps: 'M7 4h10v5a5 5 0 0 1-10 0V4ZM7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5M12 14v3M8 21h8M9.5 17h5l.5 4h-6z',
  transfers: 'M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4',
  more: 'M4 6h16M4 12h16M4 18h16',
  inbox: 'M3 6.5A1.5 1.5 0 0 1 4.5 5h15A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5zM3.5 6l8.5 7 8.5-7',
  fixtures: 'M4 6h16v15H4zM4 10.5h16M8 3v5M16 3v5M8 14h2M14 14h2M8 17.5h2',
  training: 'M6.5 8v8M17.5 8v8M3.5 10v4M20.5 10v4M6.5 12h11',
  youth: 'M12 21v-9M12 12c0-4 3-6.5 7-6.5 0 4-3 6.5-7 6.5ZM12 15c0-3-2.4-5-5.5-5 0 3 2.4 5 5.5 5Z',
  scouting: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.5 15.5 21 21',
  club: 'M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6zM9 12l2 2 4-4',
  manager: 'M8.5 7a3.5 3.5 0 1 0 7 0 3.5 3.5 0 0 0-7 0ZM4.5 21c.4-4.4 3.5-7 7.5-7s7.1 2.6 7.5 7M12 14l-1.3 2.6L12 21l1.3-4.4z',
  world: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9M12 3c-2.5 2.6-3.7 5.6-3.7 9s1.2 6.4 3.7 9',
  news: 'M4 5h13v15H6a2 2 0 0 1-2-2zM17 9h3v9a2 2 0 0 1-2 2h-1M7.5 9h6M7.5 12.5h6M7.5 16h4',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 13.5l1.6 1.2-2 3.4-1.9-.7a7.4 7.4 0 0 1-2 1.2L14.8 21h-4l-.3-2.4a7.4 7.4 0 0 1-2-1.2l-1.9.7-2-3.4 1.6-1.2a7.6 7.6 0 0 1 0-2.4L4.6 9.9l2-3.4 1.9.7a7.4 7.4 0 0 1 2-1.2L10.8 3h4l.3 2.4a7.4 7.4 0 0 1 2 1.2l1.9-.7 2 3.4-1.6 1.2a7.6 7.6 0 0 1 0 2.4Z',
  trophy: 'M7 4h10v5a5 5 0 0 1-10 0V4ZM7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5M12 14v3M8 21h8M9.5 17h5l.5 4h-6z',
  cup: 'M6 3h12l-1.5 8a4.5 4.5 0 0 1-9 0zM12 15.5V19M8 21h8',
  star: 'm12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
  swap: 'M7 4v16M7 20l-3-3M7 20l3-3M17 20V4M17 4l-3 3M17 4l3 3',
  handshake: 'M3 12l4-4 4 2 3-2 7 4M3 12l5 5 2-1 2 2 2-1 2 1 3-3M10 10l3 3',
  money: 'M3 7h18v10H3zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM6 10v4M18 10v4',
  board: 'M3 21h18M5 21V10M19 21V10M9 21v-7M15 21v-7M2.5 10 12 4l9.5 6z',
  briefcase: 'M3 8h18v12H3zM8.5 8V5h7v3M3 13h18',
  loan: 'M4 9a7 7 0 0 1 12.5-3.5L19 8M19 3.5V8h-4.5M20 15a7 7 0 0 1-12.5 3.5L5 16M5 20.5V16h4.5',
  contract: 'M6 3h9l4 4v14H6zM14.5 3v4.5H19M9 12h7M9 15.5h7M9 19h4',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v6M12 7.5v.5',
  ball: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7.5l3.8 2.8-1.5 4.5h-4.6l-1.5-4.5zM12 7.5V3.2M15.8 10.3l4-1.3M14.3 14.8l2.5 3.5M9.7 14.8l-2.5 3.5M8.2 10.3l-4-1.3',
  player: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 21c.5-4.3 3.5-7 7.5-7s7 2.7 7.5 7',
  medical: 'M4 7h16v13H4zM9 7V4h6v3M12 10.5v6M9 13.5h6',
};

export function Icon({ n, size = 22, cls = '' }: { n: string; size?: number; cls?: string }) {
  const d = PATHS[n] ?? PATHS.info;
  return <svg class={'ico ' + cls} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={d} /></svg>;
}

/** The game's crest: a shield with a ball, in the accent colour. */
export function Crest({ size = 64 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
    <defs><linearGradient id="crestg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2ee59d" /><stop offset="1" stop-color="#18b277" /></linearGradient></defs>
    <path d="M32 4 9 11v17c0 15 10 26 23 32 13-6 23-17 23-32V11z" fill="url(#crestg)" />
    <path d="M32 9.5 14 15v13c0 12 7.8 21 18 26.3C42.2 49 50 40 50 28V15z" fill="#0b1220" />
    <circle cx="32" cy="30" r="11" fill="none" stroke="#2ee59d" stroke-width="2.4" />
    <path d="M32 23.5l5 3.6-1.9 5.9h-6.2l-1.9-5.9z" fill="#2ee59d" />
  </svg>;
}
