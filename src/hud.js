// What is drawn over the picture while they play: the spells, as a row of medallions at the top left.
// Each is a painted medallion (public/ui/1.webp to 9.webp, made with an image model in the style of the cover).
// The one in hand is larger and lit, its rim fills as the spell is gathered, and its name is written under the row.
// Under each picture is a plain medallion drawn here, a dark disc with a gold rim and the spell's emblem in line
// work: it is what is seen if a picture is missing.
const NS = 'http://www.w3.org/2000/svg';
const P = (r, a) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
const TAU = Math.PI * 2;

// The emblems, in a square of 24 with its middle at 0, 0. Each is a list of paths; `fill` ones are filled in.
const EMBLEMS = {
  // a flame, and the heart of it
  fire: [
    { d: 'M0.4 -9.6 C4.6 -5.8 7.4 -2.6 7.4 2 A7.4 7.4 0 0 1 -7.4 2 C-7.4 -0.6 -6 -2.6 -4.4 -4.4 C-3.6 -2.6 -2.6 -1.6 -1.6 -1.2 C-0.2 -3.6 0.8 -6.4 0.4 -9.6 Z' },
    { d: 'M0.3 9.2 C-2.4 9.2 -3.6 7 -2.8 4.8 C-2.2 3.2 -0.6 2.4 0 0.4 C1.8 2.2 3.4 4 3.2 6.2 C3 8 1.8 9.2 0.3 9.2 Z', fill: true },
  ],
  // a snow crystal: six arms, each forked
  frost: [{ d: Array.from({ length: 6 }, (_, k) => { const a = (k / 6) * TAU - Math.PI / 2; return `M0 0L${P(9.6, a)}M${P(5.6, a)}L${P(8.4, a - 0.36)}M${P(5.6, a)}L${P(8.4, a + 0.36)}M${P(2.8, a)}L${P(4.6, a - 0.5)}M${P(2.8, a)}L${P(4.6, a + 0.5)}`; }).join('') }],
  // three lines of moving air, two of them curling over
  wind: [{ d: 'M-9.4 -3.4 H2.6 A3.1 3.1 0 1 0 -0.5 -6.5 M-9.4 1 H6.2 A3.3 3.3 0 1 1 2.9 4.3 M-9.4 5.4 H-1.6' }],
  // a shoot with two leaves
  growth: [
    { d: 'M0 9.6 C0 5 0 2 0.4 -1.4' },
    { d: 'M0.2 3.4 C-5.4 3.6 -8.6 0.4 -8.8 -4.6 C-3.8 -4.8 -0.2 -1.6 0.2 3.4 Z' },
    { d: 'M0.4 -1.2 C0.4 -6.2 3.6 -9.4 8.8 -9.6 C8.8 -4.4 5.6 -1.2 0.4 -1.2 Z' },
  ],
  // a burst: eight rays, long and short by turns, round a bright middle
  explosion: [
    { d: Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * TAU - Math.PI / 2; return `M${P(4.4, a)}L${P(k % 2 ? 7.4 : 10, a)}`; }).join('') },
    { d: 'M0 -2.4 A2.4 2.4 0 1 1 0 2.4 A2.4 2.4 0 1 1 0 -2.4 Z', fill: true },
  ],
  // a dark ball with a ring of light round it, tipped
  singularity: [
    { d: 'M-9.8 2.2 C-8.6 -1.6 -3.2 -4.6 2.6 -5.2 C7.4 -5.6 10.2 -4 9.8 -2.2', thin: true },
    { d: 'M0 -4.6 A4.6 4.6 0 1 1 0 4.6 A4.6 4.6 0 1 1 0 -4.6 Z', dark: true },
    { d: 'M9.8 -2.2 C8.6 1.6 3.2 4.6 -2.6 5.2 C-7.4 5.6 -10.2 4 -9.8 2.2' },
  ],
  // an hourglass, with the sand that has run
  time: [
    { d: 'M-6.4 -9 H6.4 M-6.4 9 H6.4 M-5 -9 C-5 -3.4 -1.2 -1.6 0 0 C1.2 -1.6 5 -3.4 5 -9 M-5 9 C-5 3.4 -1.2 1.6 0 0 C1.2 1.6 5 3.4 5 9' },
    { d: 'M-3.4 8 Q0 2.6 3.4 8 Z', fill: true },
  ],
  // a cut across the disc: one thin line, tapering to points, and the disc moved a little along it
  cleave: [{ d: 'M-10.4 7.4 L10.4 -7.4', thin: true }, { d: 'M-8.6 5.2 Q0 0.6 8.6 -5.8 Q0 -0.6 -8.6 5.2 Z', fill: true }],
  // a funnel: bands of it, narrowing and leaning as they go down
  tornado: [{ d: 'M-9 -8 Q0 -5.4 9 -8 M-7 -4.2 Q0.4 -1.8 7.4 -4.4 M-4.6 -0.4 Q0.8 1.6 5.6 -0.6 M-2.4 3.4 Q1 5 4 3.2 M-0.4 7 Q1.2 8.2 2.6 7' }],
};

// (the spells of pull, push and broken space: void.js)
const DISC = (cx, r) => `M${cx} ${-r} A${r} ${r} 0 1 1 ${cx} ${r} A${r} ${r} 0 1 1 ${cx} ${-r} Z`;
const ARROWS = (n, from, to) => Array.from({ length: n }, (_, k) => { const a = (k / n) * TAU - Math.PI / 2, back = to + (from > to ? 2.2 : -2.2); return `M${P(from, a)}L${P(to, a)}M${P(back, a - 0.28)}L${P(to, a)}L${P(back, a + 0.28)}`; }).join('');
Object.assign(EMBLEMS, {
  // a dark point, and everything coming in to it
  blue: [{ d: DISC(0, 3.2), dark: true }, { d: ARROWS(4, 10, 5.4) }],
  blueMax: [{ d: DISC(0, 3.2), dark: true }, { d: ARROWS(6, 10, 5.4) }, { d: 'M-10 9 Q-2 10.6 6 9', thin: true }],
  // a bright point, and everything thrown from it
  red: [{ d: DISC(0, 2.8), fill: true }, { d: ARROWS(4, 5, 10) }],
  // the same, gone out and come back
  redMax: [{ d: DISC(0, 2.8), fill: true }, { d: ARROWS(4, 5, 9) }, { d: 'M-9.6 7 Q0 -13 9.6 7', thin: true }],
  // the two brought together, and what they make where they meet
  purple: [{ d: DISC(-3.4, 5.6) }, { d: DISC(3.4, 5.6) }, { d: 'M0 -4.4 Q2.9 0 0 4.4 Q-2.9 0 0 -4.4 Z', fill: true }],
  // a pane of air, broken from one point
  // a circle of light, and the beam that goes from it
  // a broad beam; one shot and its tail; a scatter of small shots; a flame
  cannon: [{ d: 'M-10 -3.4 L10 -4.6 L10 4.6 L-10 3.4 Z', fill: true }, { d: 'M-10 -6 L10 -7.4 M-10 6 L10 7.4', thin: true }],
  gun: [{ d: 'M4 -4.2 A4.2 4.2 0 1 1 4 4.2 A4.2 4.2 0 1 1 4 -4.2 Z', fill: true }, { d: 'M-10 0 L-2 0 M-9 -3.4 L-1.5 -1.8 M-9 3.4 L-1.5 1.8', thin: true }],
  shotgun: [{ d: 'M7 -7.7 A1.7 1.7 0 1 1 7 -4.3 A1.7 1.7 0 1 1 7 -7.7 Z M9 -1.7 A1.7 1.7 0 1 1 9 1.7 A1.7 1.7 0 1 1 9 -1.7 Z M7 4.3 A1.7 1.7 0 1 1 7 7.7 A1.7 1.7 0 1 1 7 4.3 Z M1.5 -4.7 A1.7 1.7 0 1 1 1.5 -1.3 A1.7 1.7 0 1 1 1.5 -4.7 Z M1.5 1.3 A1.7 1.7 0 1 1 1.5 4.7 A1.7 1.7 0 1 1 1.5 1.3 Z M-5 -1.7 A1.7 1.7 0 1 1 -5 1.7 A1.7 1.7 0 1 1 -5 -1.7 Z', fill: true }],
  // a stroke of lightning; a circle, cut across
  infinite: [{ d: 'M0 -8.5 A8.5 8.5 0 1 1 0 8.5 A8.5 8.5 0 1 1 0 -8.5 Z' }, { d: 'M0 -3.4 A3.4 3.4 0 1 1 0 3.4 A3.4 3.4 0 1 1 0 -3.4 Z', fill: true }, { d: 'M-11 0 L11 0', thin: true }],
  gamble: [{ d: 'M-9.5 -5.5 H-3.7 V5.5 H-9.5 Z M-2.9 -5.5 H2.9 V5.5 H-2.9 Z M3.7 -5.5 H9.5 V5.5 H3.7 Z' }, { d: 'M-7.8 -2 H-5.4 L-7 2.4 M-1.2 -2 H1.2 L-0.4 2.4 M5.4 -2 H7.8 L6.2 2.4', thin: true }],
  zeus: [{ d: 'M3 -10 L-5 1 L-0.5 1 L-3 10 L5 -2 L0.5 -2 Z', fill: true }],
  shrine: [{ d: 'M0 -8.5 A8.5 8.5 0 1 1 0 8.5 A8.5 8.5 0 1 1 0 -8.5 Z' }, { d: 'M-10 6 L10 -6 M-10 -3 L7 9 M-4 -10 L5 10', thin: true }],
  demon: [{ d: 'M0 -10 C6 -4 7 2 3.4 8 C2.6 4 1 2.4 0 1 C-1 2.4 -2.6 4 -3.4 8 C-7 2 -6 -4 0 -10 Z', fill: true }],
  // many circles, and their beams to one point
  rayCloud: [{ d: 'M-6 -2.4 A2.4 2.4 0 1 1 -6 2.4 A2.4 2.4 0 1 1 -6 -2.4 Z' }, { d: 'M-3 -8 A2 2 0 1 1 -3 -4 A2 2 0 1 1 -3 -8 Z' }, { d: 'M-3 4 A2 2 0 1 1 -3 8 A2 2 0 1 1 -3 4 Z' }, { d: 'M-4 0 L10 0 M-1 -5.2 L10 0 M-1 5.2 L10 0', thin: true }],
  ray: [{ d: DISC(-5.4, 3.6) }, { d: 'M-1.8 0 L10.4 0', thin: true }, { d: 'M-1.4 -1.1 L10 -0.25 L10 0.25 L-1.4 1.1 Z', fill: true }],
  skybreak: [{ d: 'M0 0L-9 -6M0 0L8 -8M0 0L10 3M0 0L-3 10M0 0L-10 4M-5 -3.3L-2 -8M5 -5L9 -2M-1.5 5L3 8M6 1.8L6.5 6' }],
});
const KEYS = '1234567890ZXCBNGYJKLUTIQE';

const el = (tag, at, to) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); to?.appendChild(e); return e; };

/** Fills `box` with the spells. Gives back `select(i)` and `charge(v)` (how far the spell in hand is gathered, 0 to 1). */
export function spellBar(box, spells, art = 'ui/') {
  if (!box) return { select() {}, charge() {}, rename() {} };
  box.innerHTML = '';
  const row = document.createElement('div'); row.className = 'row'; box.appendChild(row);
  const name = document.createElement('div'); name.className = 'name'; box.appendChild(name);
  const items = spells.map((s, i) => {
    const it = document.createElement('div');
    it.className = 'spell'; it.style.setProperty('--c', s.colour);
    const svg = el('svg', { viewBox: '-20 -20 40 40' }, null);
    el('circle', { r: 18.6, class: 'disc' }, svg);
    el('circle', { r: 18.6, class: 'rim' }, svg);
    el('circle', { r: 15.8, class: 'rim in' }, svg);
    // (a mark on the rim for each side of the spell's own circle, as it is drawn in the meadow)
    for (let k = 0; k < s.sides; k++) { const a = (k / s.sides) * TAU - Math.PI / 2; el('path', { d: `M${P(15.8, a)}L${P(18.6, a)}`, class: 'tick' }, svg); }
    el('circle', { r: 18.6, class: 'gathered', pathLength: 1, transform: 'rotate(-90)' }, svg);
    const g = el('g', { class: 'emblem', transform: 'scale(1.02)' }, svg);
    for (const p of EMBLEMS[s.key] ?? []) el('path', { d: p.d, class: p.fill ? 'full' : p.dark ? 'dark' : p.thin ? 'thin' : '' }, g);
    it.appendChild(svg);
    // The painted medallion, over what is drawn here. If its picture is not there, the drawn one stands in for it.
    const img = document.createElement('img');
    img.alt = ''; img.draggable = false; img.decoding = 'async';
    img.addEventListener('load', () => it.classList.add('painted'));
    img.addEventListener('error', () => img.remove());
    // (a spell with no picture painted for it yet is shown by its drawn medallion)
    if (!s.own) { img.src = `${art}${i + 1}.webp`; it.appendChild(img); }
    const key = document.createElement('i'); key.textContent = KEYS[i] ?? ''; it.appendChild(key);
    row.appendChild(it);
    return it;
  });
  let now = -1, told = 0;
  return {
    select(i) {
      if (i === now) return;
      if (items[now]) { items[now].classList.remove('on'); items[now].style.removeProperty('--g'); }
      now = i; told = 0;
      items[i]?.classList.add('on');
      name.textContent = spells[i]?.name ?? ''; name.style.setProperty('--c', spells[i]?.colour ?? '#fff');
      // (the name is written afresh each time, so that it is seen to change)
      name.classList.remove('in'); void name.offsetWidth; name.classList.add('in');
    },
    /** The spell in hand called something else for now (null: by its own name). */
    rename(text) { const want = text ?? spells[now]?.name ?? ''; if (name.textContent !== want) name.textContent = want; },
    charge(v) {
      v = Math.max(0, Math.min(1, v));
      if (Math.abs(v - told) < 0.01 && !(v === 0 && told !== 0)) return;
      told = v; items[now]?.style.setProperty('--g', v.toFixed(2));
    },
  };
}
