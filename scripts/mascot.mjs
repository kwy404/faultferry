// The faultferry mascot: a geometric beaver ferryman poling a small raft
// that carries a red exclamation crate. 64 x 64 units, four flat colors.
export const C = {
  fur: '#a0673f',
  wood: '#e3ac6c',
  crate: '#e5484d',
  ink: '#2a1a12',
};

export const mascot = `
  <path d="M6 47h52l-3 9H9z" fill="${C.wood}"/>
  <path d="M8 51.5h48" stroke="${C.ink}" stroke-width="1.2" opacity=".55"/>
  <path d="M19 47v9M33 47v9M47 47v9" stroke="${C.ink}" stroke-width="1.2" opacity=".55"/>
  <rect x="35" y="28" width="19" height="19" rx="2.5" fill="${C.crate}"/>
  <path d="M35 33h19M35 42h19" stroke="${C.ink}" stroke-width="1.2" opacity=".35"/>
  <rect x="42.6" y="30.5" width="3.8" height="9" rx="1.9" fill="${C.ink}"/>
  <circle cx="44.5" cy="43.2" r="2.1" fill="${C.ink}"/>
  <path d="M5 49c3-1 6-4 7-7l4 3c-2 3-6 5-11 4z" fill="${C.ink}"/>
  <ellipse cx="20.5" cy="37" rx="9" ry="10.5" fill="${C.fur}"/>
  <ellipse cx="21.5" cy="39" rx="5" ry="6.5" fill="${C.wood}" opacity=".55"/>
  <circle cx="15.8" cy="16.6" r="2.4" fill="${C.fur}"/>
  <circle cx="26.2" cy="16.6" r="2.4" fill="${C.fur}"/>
  <circle cx="21" cy="23" r="7.4" fill="${C.fur}"/>
  <path d="M12.5 17.5h17l-2-4h-13z" fill="${C.ink}"/>
  <rect x="15" y="12" width="12" height="2.4" rx="1.2" fill="${C.ink}"/>
  <path d="M13.6 15.2h14.8l.6 1.4H13z" fill="${C.crate}"/>
  <circle cx="18" cy="22" r="1.3" fill="${C.ink}"/>
  <circle cx="24" cy="22" r="1.3" fill="${C.ink}"/>
  <ellipse cx="21" cy="25.6" rx="2.2" ry="1.5" fill="${C.ink}"/>
  <rect x="19.6" y="27" width="2.8" height="3" rx=".6" fill="${C.wood}"/>
  <path d="M33.2 9 29.6 61" stroke="${C.wood}" stroke-width="2.6" stroke-linecap="round"/>
  <circle cx="30.8" cy="33" r="2.4" fill="${C.fur}" stroke="${C.ink}" stroke-width=".8"/>
  <circle cx="30.2" cy="41.5" r="2.4" fill="${C.fur}" stroke="${C.ink}" stroke-width=".8"/>
`;
