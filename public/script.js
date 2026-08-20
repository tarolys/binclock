const COLUMNS = 6;
const ROWS = 4;

const clock = document.getElementById('clock');
const readout = document.getElementById('readout');

// cells[column][row], row 0 at the top holds the most significant bit (8).
const cells = Array.from({ length: COLUMNS }, () => new Array(ROWS));

for (let row = 0; row < ROWS; row++) {
  for (let col = 0; col < COLUMNS; col++) {
    const bit = document.createElement('div');
    bit.className = 'bit';
    clock.appendChild(bit);
    cells[col][row] = bit;
  }
}

function digits(date) {
  const hours = date.getHours() % 12 || 12;
  const minutes = date.getMinutes();
  const seconds = date.getSeconds();
  return [
    Math.floor(hours / 10), hours % 10,
    Math.floor(minutes / 10), minutes % 10,
    Math.floor(seconds / 10), seconds % 10
  ];
}

function render(date) {
  const value = digits(date);
  for (let col = 0; col < COLUMNS; col++) {
    for (let row = 0; row < ROWS; row++) {
      const weight = 1 << (ROWS - 1 - row);
      cells[col][row].classList.toggle('on', (value[col] & weight) !== 0);
    }
  }
  readout.textContent = value.slice(0, 2).join('') + ':' +
    value.slice(2, 4).join('') + ':' + value.slice(4).join('');
}

let timer;

function tick() {
  const now = new Date();
  render(now);
  clearTimeout(timer);
  timer = setTimeout(tick, 1000 - now.getMilliseconds() + 5);
}

tick();

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) tick();
});

// Right-click walks this list: warm white, the eight brights, the same eight
// as pastels, grey, then back to the start.
const PALETTE = [
  { name: 'white', h: 6, s: 70, l: 97 },
  { name: 'red', h: 0, s: 92, l: 60 },
  { name: 'green', h: 138, s: 80, l: 55 },
  { name: 'blue', h: 216, s: 92, l: 62 },
  { name: 'yellow', h: 48, s: 96, l: 60 },
  { name: 'pink', h: 330, s: 92, l: 66 },
  { name: 'purple', h: 274, s: 82, l: 66 },
  { name: 'orange', h: 24, s: 96, l: 58 },
  { name: 'cyan', h: 186, s: 88, l: 55 },
  { name: 'pastel red', h: 0, s: 72, l: 85 },
  { name: 'pastel green', h: 138, s: 52, l: 83 },
  { name: 'pastel blue', h: 216, s: 72, l: 86 },
  { name: 'pastel yellow', h: 48, s: 78, l: 84 },
  { name: 'pastel pink', h: 330, s: 78, l: 88 },
  { name: 'pastel purple', h: 274, s: 62, l: 87 },
  { name: 'pastel orange', h: 24, s: 82, l: 84 },
  { name: 'pastel cyan', h: 186, s: 62, l: 84 },
  { name: 'grey', h: 0, s: 0, l: 40 }
];

const STORE_KEY = 'binclock:palette';

function applyPalette(index) {
  const colour = PALETTE[index];
  const root = document.documentElement.style;

  // An unlit cell is the lit colour at low opacity, so a dim colour would
  // vanish at a fixed one. Scale the opacity against lightness instead, which
  // keeps the unlit grid about equally visible whichever colour is picked.
  const off = Math.min(Math.max((0.055 * 97) / colour.l, 0.05), 0.13);

  root.setProperty('--cell-on', `hsl(${colour.h} ${colour.s}% ${colour.l}%)`);
  root.setProperty('--off', off.toFixed(3));
}

let paletteIndex = 0;

try {
  const stored = Number(localStorage.getItem(STORE_KEY));
  if (Number.isInteger(stored) && stored >= 0 && stored < PALETTE.length) paletteIndex = stored;
} catch (error) {
  // Private mode or blocked storage. The default colour is fine.
}

applyPalette(paletteIndex);

window.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  paletteIndex = (paletteIndex + 1) % PALETTE.length;
  applyPalette(paletteIndex);
  try {
    localStorage.setItem(STORE_KEY, String(paletteIndex));
  } catch (error) {
    // Not worth interrupting the clock over.
  }
});

let idleTimer;

function wake() {
  document.body.classList.remove('idle');
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => document.body.classList.add('idle'), 2000);
}

['pointermove', 'pointerdown', 'keydown', 'wheel'].forEach((event) => {
  window.addEventListener(event, wake, { passive: true });
});

wake();

// Click, or F / Enter, toggles fullscreen so the clock can take over the screen.
function toggleFullscreen() {
  if (document.fullscreenElement) {
    document.exitFullscreen();
  } else {
    document.documentElement.requestFullscreen().catch(() => {});
  }
}

window.addEventListener('click', toggleFullscreen);

window.addEventListener('keydown', (event) => {
  if (event.key === 'f' || event.key === 'F' || event.key === 'Enter') {
    event.preventDefault();
    toggleFullscreen();
  }
});
