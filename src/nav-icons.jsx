import React from 'react'

// Two-tone sidebar icons: `a` is the accent, `b` the light detail (see .nav-icon in lumen.css).
const shapes = {
  home: <><path className="a" d="M12 2.6 1.9 11.4a1 1 0 0 0 1.3 1.5L12 5.3l8.8 7.6a1 1 0 0 0 1.3-1.5z" /><path className="b" d="M4.8 13.6 12 7.4l7.2 6.2V20a1.4 1.4 0 0 1-1.4 1.4h-3.4v-5.6H9.6v5.6H6.2A1.4 1.4 0 0 1 4.8 20z" /></>,
  games: <><rect className="a" x="3" y="3" width="18" height="18" rx="4" /><path className="c" d="M7 8h10M7 12h10M7 16h6" /></>,
  practice: <><circle className="a" cx="12" cy="12" r="9.6" /><circle className="b" cx="12" cy="12" r="6.2" /><circle className="a" cx="12" cy="12" r="2.9" /></>,
  puzzles: <path className="a" d="M9.2 5.2a2.7 2.7 0 1 1 5.2 0c-.1.5.2.9.7.9h3.3c.8 0 1.4.6 1.4 1.4v3.1c0 .5.4.8.9.7a2.7 2.7 0 1 1 0 5.2c-.5-.1-.9.2-.9.7v2.6c0 .8-.6 1.4-1.4 1.4h-3.5c-.5 0-.8-.4-.7-.9a2.4 2.4 0 1 0-4.7 0c.1.5-.2.9-.7.9H4.6c-.8 0-1.4-.6-1.4-1.4v-3.5c0-.5.4-.8.9-.7a2.4 2.4 0 1 0 0-4.7c-.5.1-.9-.2-.9-.7V7.5c0-.8.6-1.4 1.4-1.4h3.9c.5 0 .8-.4.7-.9z" />,
  openings: <><path className="b" d="M11.2 6.4C9 4.6 6 4 2.9 4.1a1 1 0 0 0-1 1v12.3a1 1 0 0 0 1 1c3-.1 5.900.5 8.300 2.200z" /><path className="a" d="M12.800 6.400C15 4.600 18 4 21.100 4.100a1 1 0 0 1 1 1v12.300a1 1 0 0 1-1 1c-3-.1-5.900.5-8.300 2.200z" /></>,
  endgames: <><path className="a" d="m2.400 7.200 4.900 3.500 3.900-6.200a1 1 0 0 1 1.700 0l3.900 6.200 4.900-3.500a.8.800 0 0 1 1.200.8l-1.900 9H3l-1.900-9a.8.800 0 0 1 1.300-.8z" /><rect className="b" x="3.300" y="18.300" width="17.400" height="2.900" rx="1.200" /></>,
  stats: <><rect className="b" x="3" y="12" width="4.600" height="9" rx="1.300" /><rect className="a" x="9.700" y="3" width="4.600" height="18" rx="1.300" /><rect className="b" x="16.400" y="8" width="4.600" height="13" rx="1.300" /></>,
  play: <><path className="b" d="M9 9.200a3.600 3.600 0 1 1 5.200 0h.9a1 1 0 0 1 0 2h-.7c.1 2.500.9 4.500 2.700 6.100H6.100c1.800-1.600 2.600-3.600 2.700-6.100h-.7a1 1 0 0 1 0-2z" /><rect className="a" x="4.300" y="18" width="14.600" height="3.400" rx="1.200" /></>,
  analysis: <><path className="a" d="m15.300 17.300 2-2 4.300 4.300a1.400 1.400 0 0 1-2 2z" /><circle className="a" cx="10" cy="10" r="8.200" /><circle className="b" cx="10" cy="10" r="5.900" /><path className="d" d="M7.500 12.700v-2.400M10 12.700V7.200M12.500 12.700V9" /></>
}

export function NavIcon({ id }) {
  return <svg className="nav-icon" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">{shapes[id]}</svg>
}
