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
