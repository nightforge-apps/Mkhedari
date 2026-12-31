import React from 'react'
import logo from '../branding/mkhedari-icon.svg?raw'

// The app logo, in the colours of the current theme (see .logo in lumen.css).
export function Logo() {
  return <span className="logo" aria-hidden="true" dangerouslySetInnerHTML={{ __html: logo }} />
}

// Two-tone sidebar icons on a 24 px grid: `a` is the accent, `b` the light detail, `c` and `d` are lines (see .nav-icon in lumen.css).
const pawn = 'M5 11.6a3.5 3.5 0 1 1 4 0h.5a.9.9 0 0 1 0 1.8h-.6c.1 1.9.7 3.3 1.9 4.5H3.2c1.2-1.2 1.8-2.6 1.9-4.5h-.6a.9.9 0 0 1 0-1.8zM3.5 18.9h7a1.2 1.2 0 0 1 0 2.4h-7a1.2 1.2 0 0 1 0-2.4z'
const shapes = {
  home: <><path className="b" d="M5 12.2 12 6.4l7 5.8v7.3a1.8 1.8 0 0 1-1.8 1.8h-2.7v-4.6a1.2 1.2 0 0 0-1.2-1.2h-2.6a1.2 1.2 0 0 0-1.2 1.2v4.6H6.8A1.8 1.8 0 0 1 5 19.5z" /><path className="d" d="M3 10.8 12 3.5l9 7.3" /></>,
  improve: <><path className="a" d="M3 19.7v-3a1.6 1.6 0 0 1 1.6-1.6h3.2v-3a1.6 1.6 0 0 1 1.6-1.6h3.2v-3a1.6 1.6 0 0 1 1.6-1.6h5.2A1.6 1.6 0 0 1 21 7.5v12.2a1.6 1.6 0 0 1-1.6 1.6H4.6A1.6 1.6 0 0 1 3 19.7z" /><circle className="b" cx="5.6" cy="10.6" r="1.9" /><circle className="b" cx="10.9" cy="5.8" r="1.9" /><circle className="b" cx="17.2" cy="2.9" r="1.9" /></>,
  games: <><rect className="a" x="3.5" y="2.7" width="17" height="18.6" rx="3.6" /><path className="c" d="M7.7 8h8.6M7.7 12h8.6M7.7 16h4.8" /></>,
  practice: <><circle className="a" cx="12" cy="12" r="9.5" /><circle className="b" cx="12" cy="12" r="6.2" /><circle className="a" cx="12" cy="12" r="3" /></>,
  puzzles: <path className="a" d="M4.6 7h3.6a2.6 2.6 0 1 1 3.6 0h3.6A1.6 1.6 0 0 1 17 8.6v3.6a2.6 2.6 0 1 1 0 3.6v3.6a1.6 1.6 0 0 1-1.6 1.6h-3.6a2.6 2.6 0 1 0-3.6 0H4.6A1.6 1.6 0 0 1 3 19.4v-3.6a2.6 2.6 0 1 0 0-3.6V8.6A1.6 1.6 0 0 1 4.6 7z" />,
  openings: <><path className="b" d="M11.3 6.3C9.2 4.8 6.5 4.1 3.5 4.1A1.3 1.3 0 0 0 2.2 5.4v11.9a1.3 1.3 0 0 0 1.3 1.3c3 0 5.7.6 7.8 2z" /><path className="a" d="M12.7 6.3c2.1-1.5 4.8-2.2 7.8-2.2a1.3 1.3 0 0 1 1.3 1.3v11.9a1.3 1.3 0 0 1-1.3 1.3c-3 0-5.7.6-7.8 2z" /></>,
  endgames: <><path className="a" d="M3.3 9.1a.9.9 0 0 1 1.4-.8L8 10.7l3.2-4.9a1 1 0 0 1 1.6 0l3.2 4.9 3.3-2.4a.9.9 0 0 1 1.4.8l-1.2 7.6h-15z" /><circle className="b" cx="12" cy="3.7" r="1.5" /><circle className="b" cx="3.2" cy="6.4" r="1.4" /><circle className="b" cx="20.8" cy="6.4" r="1.4" /><rect className="b" x="4.3" y="18.2" width="15.4" height="3.1" rx="1.3" /></>,
  stats: <><rect className="b" x="3" y="12.5" width="4.8" height="8.8" rx="1.5" /><rect className="a" x="9.6" y="2.7" width="4.8" height="18.6" rx="1.5" /><rect className="b" x="16.2" y="8" width="4.8" height="13.3" rx="1.5" /></>,
  play: <><path className="b" d={pawn} transform="translate(-.4 -.9)" /><path className="a" d={pawn} transform="translate(10.4 -.9)" /></>,
  next: <><rect className="b" x="2.7" y="2.7" width="18.6" height="18.6" rx="3.6" /><path className="a" d="M2.7 6.3a3.6 3.6 0 0 1 3.6-3.6H12V12H2.7zM12 12h9.3v5.7a3.6 3.6 0 0 1-3.6 3.6H12z" /><path className="c" d="M7.4 16.6 16 8M10.6 7.4h6v6" /></>,
  analysis: <><path className="d handle" d="m16.6 16.6 4.1 4.1" /><circle className="a" cx="10.3" cy="10.3" r="8" /><circle className="b" cx="10.3" cy="10.3" r="5.6" /><path className="d trend" d="m7.4 11.9 2.1-2.5 1.7 1.5 2.2-2.9" /></>
}

export function NavIcon({ id }) {
  return <svg className="nav-icon" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">{shapes[id]}</svg>
}
