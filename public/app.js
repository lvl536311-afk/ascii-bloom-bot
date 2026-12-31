(function () {
  const screen = document.getElementById('screen');
  const hint = document.querySelector('.hint');

  /* ---------- Telegram WebApp ---------- */
  const tg = window.Telegram && window.Telegram.WebApp;
  if (tg) {
    tg.ready();
    tg.expand();
    const bg = tg.themeParams?.bg_color || '#0a0b0f';
    const fg = tg.themeParams?.text_color || '#00ff88';
    document.documentElement.style.setProperty('--bg', bg);
    document.documentElement.style.setProperty('--fg', fg);
    document.body.style.background = bg;
    document.body.style.color = fg;
    try { tg.setBackgroundColor(bg); } catch (e) {}
    hint.style.color = fg + '80';
  }

  /* ---------- Настройка сетки ---------- */
  let cols = 0;
  let rows = 0;
  let grid = []; // grid[row][col] = {ch, hue, light}

  const CHARS = ' .:-=+*#%@';
  const FLOWER = [
    '    ^    ',
    '   / \\   ',
    '  (  O  ) ',
    '   \\ /   ',
    '    v    '
  ];

  const particles = [];
  let time = 0;
  let cx, cy;

  function measure() {
    const rect = screen.getBoundingClientRect();
    // 임시: подбираем размер по известному шрифту Courier New
    const temp = document.createElement('div');
    temp.style.font = '16px Courier New, monospace';
    temp.style.visibility = 'hidden';
    temp.style.position = 'absolute';
    temp.style.whiteSpace = 'pre';
    temp.textContent = 'x';
    document.body.appendChild(temp);
    const cw = temp.offsetWidth || 9;
    const ch = temp.offsetHeight || 18;
    document.body.removeChild(temp);

    cols = Math.max(20, Math.floor(rect.width / cw));
    rows = Math.max(12, Math.floor(rect.height / ch) - 1);
    cx = Math.floor(cols / 2);
    cy = Math.floor(rows / 2);
    resetGrid();
  }

  function resetGrid() {
    grid = [];
    for (let r = 0; r < rows; r++) {
      const row = [];
      for (let c = 0; c < cols; c++) row.push({ ch: ' ', hue: 0, light: 0 });
      grid.push(row);
    }
  }

  /* ---------- Частицы ---------- */
  class Particle {
    constructor(x, y) {
      this.x = x;
      this.y = y;
      const ang = Math.random() * Math.PI * 2;
      const sp = 0.25 + Math.random() * 1.15;
      this.vx = Math.cos(ang) * sp;
      this.vy = Math.sin(ang) * sp;
      this.life = 1;
      this.decay = 0.006 + Math.random() * 0.018;
      this.hue = 180 + Math.random() * 240 + time * 15;
      this.ch = CHARS[Math.floor(Math.random() * CHARS.length)];
      this.size = 0.6 + Math.random() * 0.6;
    }
    update() {
      this.x += this.vx;
      this.y += this.vy;
      this.vx *= 0.955;
      this.vy *= 0.955;
      this.life -= this.decay;
      this.hue = (this.hue + 1.2) % 360;
    }
    draw() {
      const r = Math.round(this.y);
      const c = Math.round(this.x);
      if (r < 0 || r >= rows || c < 0 || c >= cols) return;
      const cell = grid[r][c];
      const light = Math.round(40 + this.life * 60);
      if (this.life > cell.light) {
        cell.ch = this.ch;
        cell.hue = this.hue;
        cell.light = light;
      }
    }
  }

  function spawn(x, y, count) {
    for (let i = 0; i < count; i++) particles.push(new Particle(x, y));
  }

  /* ---------- Отрисовка кадра ---------- */
  function draw() {
    time += 1;

    // очистка сетки
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++)
        grid[r][c] = { ch: ' ', hue: 0, light: 0 };

    // базовый шум (тёмная текстура)
    if (time % 3 === 0) {
      for (let i = 0; i < 12; i++) {
        const r = Math.floor(Math.random() * rows);
        const c = Math.floor(Math.random() * cols);
        grid[r][c] = { ch: '.', hue: 170 + Math.random() * 40, light: 12 };
      }
    }

    // центральный цветок, пульсирует и переливается цветом
    const pulse = 1 + 0.35 * Math.sin(time * 0.12);
    const coreHue = (time * 2.5) % 360;
    const fl = Math.round(FLOWER.length * pulse) || 1;
    for (let r = 0; r < FLOWER.length; r++) {
      const line = FLOWER[r];
      for (let c = 0; c < line.length; c++) {
        const ch = line[c];
        if (ch === ' ') continue;
        const rr = cy - Math.floor(FLOWER.length / 2) + r;
        const cc = cx - Math.floor(line.length / 2) + c;
        if (rr < 0 || rr >= rows || cc < 0 || cc >= cols) continue;
        const light = 70 + Math.round(30 * Math.sin(time * 0.15 + r));
        const cell = grid[rr][cc];
        if (light > cell.light) {
          cell.ch = ch;
          cell.hue = (coreHue + r * 20) % 360;
          cell.light = light;
        }
      }
    }

    // частицы
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.update();
      p.draw();
      if (p.life <= 0) particles.splice(i, 1);
    }

    // рендер HTML
    let html = '';
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = grid[r][c];
        if (cell.ch === ' ' && cell.light === 0) {
          html += ' ';
        } else {
          const hue = cell.hue || 0;
          const light = cell.light || 20;
          html += `<span class="char" style="color:hsl(${hue},95%,${light}%)">${escapeHtml(cell.ch)}</span>`;
        }
      }
      if (r < rows - 1) html += '<br>';
    }
    screen.innerHTML = html;

    requestAnimationFrame(draw);
  }

  function escapeHtml(ch) {
    return ch
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  /* ---------- Взрыв по тапу ---------- */
  function burstAt(cx_, cy_) {
    spawn(cx_, cy_, 40);
    setTimeout(() => spawn(cx_, cy_, 25), 60);
    setTimeout(() => spawn(cx_, cy_, 15), 140);
  }

  screen.addEventListener('click', (e) => {
    const rect = screen.getBoundingClientRect();
    const cw = rect.width / cols;
    const ch = rect.height / rows;
    const c = Math.floor((e.clientX - rect.left) / cw);
    const r = Math.floor((e.clientY - rect.top) / ch);
    burstAt(c, r);
    hint.style.opacity = 0;
    setTimeout(() => { hint.style.opacity = 0.8; }, 2500);
  });

  window.addEventListener('resize', measure);
  measure();

  // первоначальный цветок в центре
  spawn(cx, cy, 60);

  draw();
})();
