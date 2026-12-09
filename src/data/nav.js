// The main menu. `also` lists pages that keep this item highlighted.
export const nav = [
  { label: 'HOME', href: '/' },
  // { label: 'ABOUT', href: '/about' },  // hidden for now; page still exists
  { label: 'FNR_PSPClassic', href: '/fnr', also: ['/team', '/technologies', '/media', '/agenda'] },
  { label: 'BEMLab', href: '/bemlab' },
  { label: 'APPLICATIONS', href: '/applications', also: ['/compo-train', '/birythm'] },
  { label: 'INTERACTIVE', href: '/contact' },
];
