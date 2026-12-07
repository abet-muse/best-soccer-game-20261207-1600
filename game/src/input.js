// Keyboard and mouse state for the human team: movement axes, pass / shoot /
// sprint intents, the mouse aim point in canvas coordinates and the shot
// charge meter that fills while the shoot key is held.
export function createInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    aimX: 900, aimY: 360,
    passPressed: false, shootHeld: false, shootReleased: false,
    charge: 0, startPressed: false, muted: false,
    anyInput: false,
    moveX() {
      let x = 0;
      if (keys.has('a') || keys.has('arrowleft')) x -= 1;
      if (keys.has('d') || keys.has('arrowright')) x += 1;
      return x;
    },
    moveY() {
      let y = 0;
      if (keys.has('w') || keys.has('arrowup')) y -= 1;
      if (keys.has('s') || keys.has('arrowdown')) y += 1;
      return y;
    },
    sprinting() { return keys.has('shift') || keys.has('l'); },
    endFrame() { this.passPressed = false; this.shootReleased = false; this.startPressed = false; },
  };
  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!keys.has(k)) {
      if (k === 'j') input.passPressed = true;
      if (k === 'k' || k === ' ') { input.shootHeld = true; }
      if (k === 'enter') input.startPressed = true;
      if (k === 'm') input.muted = !input.muted;
    }
    keys.add(k); input.anyInput = true;
  });
  addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    keys.delete(k);
    if (k === 'k' || k === ' ') { input.shootHeld = false; input.shootReleased = true; }
  });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.aimX = (e.clientX - r.left) * (canvas.width / r.width);
    input.aimY = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', () => { input.passPressed = true; input.anyInput = true; });
  return input;
}
