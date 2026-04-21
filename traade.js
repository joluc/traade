// Lines — particle art piece
// Rewrite of the original by Eric Ishii Eckhardt for Adapted

// --- Color Palettes ---

const PALETTES = {
  neon: [
    'rgba(255,0,144,0.55)',
    'rgba(0,209,255,0.55)',
    'rgba(0,255,4,0.55)',
    'rgba(100,0,255,0.55)',
    'rgba(255,70,0,0.55)',
    'rgba(255,255,255,0.55)',
  ],
  pastel: [
    'rgba(255,154,162,0.55)',
    'rgba(135,206,235,0.55)',
    'rgba(152,251,152,0.55)',
    'rgba(200,162,255,0.55)',
    'rgba(255,218,185,0.55)',
  ],
  monochrome: [
    'rgba(255,255,255,0.5)',
    'rgba(200,200,200,0.4)',
    'rgba(150,150,150,0.35)',
    'rgba(100,100,100,0.3)',
    'rgba(60,60,60,0.25)',
  ],
  warm: [
    'rgba(255,50,50,0.55)',
    'rgba(255,120,0,0.55)',
    'rgba(255,200,0,0.55)',
    'rgba(255,170,50,0.55)',
  ],
  cool: [
    'rgba(0,100,255,0.55)',
    'rgba(0,180,180,0.55)',
    'rgba(80,0,200,0.55)',
    'rgba(140,80,255,0.55)',
  ],
};

const PALETTE_NAMES = Object.keys(PALETTES);

// --- State ---

let canvas, ctx;
let width, height;
let cursorX = 0, cursorY = 0;
let darkMode = true;
let fadeEnabled = false;
let grayscale = false;
let paletteIndex = 0;
let speedMultiplier = 0.5;
let highDensity = false;
let overlayVisible = false;
let lastTime = 0;
let resizeTimer = null;
let system = null;

// --- Particle ---

class Particle {
  constructor(w, h, palette) {
    this.x = Math.random() * w;
    this.y = Math.random() * h;
    this.oldX = this.x;
    this.oldY = this.y;
    this.speedX = 0;
    this.speedY = 0;
    this.speedModX = Math.random() * 20 + 8;
    this.speedModY = Math.random() * 20 + 8;
    this.speedModTargX = Math.random() * 3 + 2;
    this.speedModTargY = Math.random() * 3 + 2;
    this.maxSpeed = Math.random() * 20 + 5;
    this.colorIndex = Math.floor(Math.random() * palette.length);
    this.color = palette[this.colorIndex];
  }

  update(dt, cX, cY, sMul) {
    this.oldX = this.x;
    this.oldY = this.y;

    const targSpeedX = (cX - this.x) / this.speedModTargX;
    const targSpeedY = (cY - this.y) / this.speedModTargY;

    // Clamp
    if (this.speedX > this.maxSpeed) this.speedX = this.maxSpeed;
    else if (this.speedX < -this.maxSpeed) this.speedX = -this.maxSpeed;
    if (this.speedY > this.maxSpeed) this.speedY = this.maxSpeed;
    else if (this.speedY < -this.maxSpeed) this.speedY = -this.maxSpeed;

    // Ease toward target
    this.speedX += (targSpeedX - this.speedX) / this.speedModX;
    this.speedY += (targSpeedY - this.speedY) / this.speedModY;

    // Apply with delta-time
    this.x += this.speedX * dt * sMul;
    this.y += this.speedY * dt * sMul;
  }

  recolor(palette) {
    this.colorIndex = Math.floor(Math.random() * palette.length);
    this.color = palette[this.colorIndex];
  }

  setGrayscale() {
    const v = Math.round(Math.random() * 100);
    const a = (Math.random() * 0.35).toFixed(2);
    this.color = `rgba(${v},${v},${v},${a})`;
  }
}

// --- Particle System ---

class ParticleSystem {
  constructor(count, w, h, palette) {
    this.particles = [];
    for (let i = 0; i < count; i++) {
      this.particles.push(new Particle(w, h, palette));
    }
  }

  update(ctx, dt, cX, cY, sMul) {
    for (const p of this.particles) {
      p.update(dt, cX, cY, sMul);

      ctx.lineWidth = p.colorIndex > 4 ? 1.2 : 0.5;
      ctx.strokeStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(p.oldX, p.oldY);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
  }

  recolorAll(palette, isGrayscale) {
    for (const p of this.particles) {
      if (isGrayscale) {
        p.setGrayscale();
      } else {
        p.recolor(palette);
      }
    }
  }
}

// --- Canvas Setup ---

function setupCanvas() {
  const dpr = window.devicePixelRatio || 1;
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.style.width = width + 'px';
  canvas.style.height = height + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// --- Drawing ---

function fade() {
  ctx.fillStyle = darkMode ? 'rgba(10,10,10,0.05)' : 'rgba(255,255,255,0.05)';
  ctx.fillRect(0, 0, width, height);
}

function clearCanvas() {
  ctx.fillStyle = darkMode ? '#0a0a0a' : '#ffffff';
  ctx.fillRect(0, 0, width, height);
}

function frame(time) {
  const dt = lastTime ? Math.min((time - lastTime) / 16.67, 3) : 1; // normalize to ~60fps, cap at 3x
  lastTime = time;

  if (fadeEnabled) fade();
  if (system) system.update(ctx, dt, cursorX, cursorY, speedMultiplier);

  requestAnimationFrame(frame);
}

// --- Controls Overlay ---

function currentPaletteName() {
  return PALETTE_NAMES[paletteIndex];
}

function updateOverlay() {
  const el = document.getElementById('controls');
  if (!el) return;

  const on = (v) => v ? 'ON' : 'OFF';
  el.innerHTML =
    `<div><kbd>Space</kbd> Hide controls</div>` +
    `<div><kbd>f</kbd> Fade <span class="state">${on(fadeEnabled)}</span></div>` +
    `<div><kbd>c</kbd> Color / Grayscale <span class="state">${grayscale ? 'Gray' : 'Color'}</span></div>` +
    `<div><kbd>d</kbd> Density <span class="state">${highDensity ? '150' : '5'}</span></div>` +
    `<div><kbd>b</kbd> Background <span class="state">${darkMode ? 'Dark' : 'Light'}</span></div>` +
    `<div><kbd>p</kbd> Palette <span class="state">${currentPaletteName()}</span></div>` +
    `<div><kbd>+ −</kbd> Speed <span class="state">${speedMultiplier.toFixed(2)}x</span></div>` +
    `<div><kbd>x</kbd> Clear canvas</div>`;
}

function showOverlay() {
  overlayVisible = true;
  updateOverlay();
  document.getElementById('controls').classList.add('visible');
}

function hideOverlay() {
  overlayVisible = false;
  document.getElementById('controls').classList.remove('visible');
}

// --- Palette / Color Helpers ---

function currentPalette() {
  return PALETTES[PALETTE_NAMES[paletteIndex]];
}

function recolorSystem() {
  if (system) system.recolorAll(currentPalette(), grayscale);
}

function resetSystem() {
  const count = highDensity ? 150 : 5;
  system = new ParticleSystem(count, width, height, currentPalette());
  if (grayscale) system.recolorAll(currentPalette(), true);
}

// --- Input ---

function handleKey(e) {
  // Don't capture if user is typing in an input
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

  const key = e.key;

  if (key === ' ') {
    e.preventDefault();
    if (overlayVisible) hideOverlay();
    else showOverlay();
    return;
  }

  // All action keys also dismiss the overlay
  let acted = true;

  switch (key) {
    case 'f':
      fadeEnabled = !fadeEnabled;
      break;
    case 'c':
      grayscale = !grayscale;
      recolorSystem();
      break;
    case 'd':
      highDensity = !highDensity;
      resetSystem();
      break;
    case 'b':
      darkMode = !darkMode;
      document.body.classList.toggle('light', !darkMode);
      break;
    case 'p':
      paletteIndex = (paletteIndex + 1) % PALETTE_NAMES.length;
      if (!grayscale) recolorSystem();
      break;
    case '+':
    case '=':
      speedMultiplier = Math.min(4.0, speedMultiplier + 0.25);
      break;
    case '-':
      speedMultiplier = Math.max(0.25, speedMultiplier - 0.25);
      break;
    case 'x':
      clearCanvas();
      break;
    default:
      acted = false;
  }

  if (acted && overlayVisible) {
    updateOverlay();
    // Brief delay so user sees updated state, then hide
    setTimeout(hideOverlay, 400);
  }
}

function onPointerMove(e) {
  cursorX = e.clientX;
  cursorY = e.clientY;
}

function onTouchMove(e) {
  e.preventDefault();
  const t = e.touches[0];
  cursorX = t.clientX;
  cursorY = t.clientY;
}

function onTouchStart() {
  if (overlayVisible) hideOverlay();
}

function onCanvasClick() {
  if (overlayVisible) hideOverlay();
}

function onResize() {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    setupCanvas();
  }, 100);
}

// --- Init ---

function init() {
  canvas = document.getElementById('canvas');
  ctx = canvas.getContext('2d');

  setupCanvas();

  // Set initial cursor to center
  cursorX = width / 2;
  cursorY = height / 2;

  resetSystem();

  // Remove hint on animation end
  const hint = document.getElementById('hint');
  if (hint) {
    hint.addEventListener('animationend', () => hint.remove());
  }

  // Events
  document.addEventListener('keydown', handleKey);
  document.addEventListener('mousemove', onPointerMove);
  canvas.addEventListener('touchmove', onTouchMove, { passive: false });
  canvas.addEventListener('touchstart', onTouchStart);
  canvas.addEventListener('click', onCanvasClick);
  window.addEventListener('resize', onResize);

  requestAnimationFrame(frame);
}

init();
