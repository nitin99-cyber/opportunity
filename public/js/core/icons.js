const svg = (body, cls = "") =>
  `<svg class="svg-icon ${cls}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ICON = {
  radar: (c = "") => svg(`<circle cx="10" cy="10" r="7.5"/><circle cx="10" cy="10" r="4"/><circle cx="10" cy="10" r="1.2" fill="currentColor" stroke="none"/><path d="M10 10l4.5-4.5"/>`, c),
  home: (c = "") => svg(`<path d="M3 9.5L10 3.5l7 6V17a1 1 0 01-1 1h-4v-5H8v5H4a1 1 0 01-1-1V9.5z"/>`, c),
  compass: (c = "") => svg(`<circle cx="10" cy="10" r="7.5"/><polygon points="12.8 7.2 11 11 7.2 12.8 9 9 12.8 7.2"/>`, c),
  bookmark: (filled = false, c = "") => `<svg class="svg-icon ${c}" viewBox="0 0 20 20" fill="${filled ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3.5h10v13.5l-5-3.5-5 3.5V3.5z"/></svg>`,
  flask: (c = "") => svg(`<path d="M8 3.5h4M9 3.5v4.2L4.8 14.8A1.2 1.2 0 005.8 16.5h8.4a1.2 1.2 0 001-1.7L11 7.7V3.5"/>`, c),
  kanban: (c = "") => svg(`<rect x="3" y="3.5" width="4" height="13" rx="1"/><rect x="8.5" y="3.5" width="4" height="9" rx="1"/><rect x="14" y="3.5" width="3" height="11" rx="1"/>`, c),
  sparkles: (c = "") => svg(`<path d="M10 2.5l1.4 3.6 3.6 1.4-3.6 1.4L10 12.5l-1.4-3.6L5 7.5l3.6-1.4L10 2.5zM15.5 13l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7.7-1.8z"/>`, c),
  mic: (c = "") => svg(`<rect x="7.5" y="3" width="5" height="8" rx="2.5"/><path d="M5 10a5 5 0 0010 0M10 15v2.5M7.5 17.5h5"/>`, c),
  user: (c = "") => svg(`<circle cx="10" cy="6.5" r="3"/><path d="M4 16.5c0-2.8 2.7-4.5 6-4.5s6 1.7 6 4.5"/>`, c),
  bell: (c = "") => svg(`<path d="M15 13.5H5l1.2-2V8a3.8 3.8 0 017.6 0v3.5l1.2 2zM8.5 15.8a1.8 1.8 0 003 0"/>`, c),
  settings: (c = "") => svg(`<circle cx="10" cy="10" r="2.5"/><path d="M10 3v1.8M10 15.2V17M3 10h1.8M15.2 10H17M5 5l1.3 1.3M13.7 13.7L15 15M15 5l-1.3 1.3M6.3 13.7L5 15"/>`, c),
  help: (c = "") => svg(`<circle cx="10" cy="10" r="7.5"/><path d="M8 7.8a2 2 0 113.5 1.4c-.7.7-1.5 1.1-1.5 2.1M10 14.3h.01"/>`, c),
  search: (c = "") => svg(`<circle cx="8.8" cy="8.8" r="5.3"/><path d="M12.8 12.8L16.5 16.5"/>`, c),
  shield: (c = "") => svg(`<path d="M10 2.5l6 2.5v4.5c0 3.7-2.5 6.5-6 8-3.5-1.5-6-4.3-6-8V5l6-2.5z"/><path d="M7.5 10l1.8 1.8 3.4-3.6"/>`, c),
  upload: (c = "") => svg(`<path d="M10 13V4m0 0L6.5 7.5M10 4l3.5 3.5M4 13.5V16a1 1 0 001 1h10a1 1 0 001-1v-2.5"/>`, c),
  arrowRight: (c = "") => svg(`<path d="M4 10h12M11.5 5.5L16 10l-4.5 4.5"/>`, c),
  external: (c = "") => svg(`<path d="M11 4h5v5M16 4l-6.5 6.5M14 11.5V16H4V6h4.5"/>`, c),
  plus: (c = "") => svg(`<path d="M10 4v12M4 10h12"/>`, c),
  check: (c = "") => svg(`<path d="M4.5 10.5l3.5 3.5 7.5-8"/>`, c),
  x: (c = "") => svg(`<path d="M5 5l10 10M15 5L5 15"/>`, c),
  menu: (c = "") => svg(`<path d="M3.5 6h13M3.5 10h13M3.5 14h13"/>`, c),
  sidebar: (c = "") => svg(`<rect x="3" y="3.5" width="14" height="13" rx="2"/><path d="M7.5 3.5v13"/>`, c),
  calendar: (c = "") => svg(`<rect x="3.5" y="4.5" width="13" height="12" rx="1.5"/><path d="M7 2.5v3M13 2.5v3M3.5 8.5h13"/>`, c),
  building: (c = "") => svg(`<path d="M3.5 16.5h13M5.5 16.5V5.5l4.5-2 4.5 2v11M8.5 9h1M11.5 9h1M8.5 12h1M11.5 12h1"/>`, c),
  layers: (c = "") => svg(`<polygon points="10 3 17 6.5 10 10 3 6.5 10 3"/><path d="M3 10l7 3.5 7-3.5M3 13.5L10 17l7-3.5"/>`, c),
  refresh: (c = "") => svg(`<path d="M16 4.5v3.8h-3.8"/><path d="M15.6 11.5A5.8 5.8 0 1114.2 6l1.8 2.3"/>`, c),
  spinner: (c = "") => svg(`<circle cx="10" cy="10" r="7" stroke-opacity="0.22"/><path d="M17 10a7 7 0 00-7-7"/>`, `icon-spin ${c}`)
};
