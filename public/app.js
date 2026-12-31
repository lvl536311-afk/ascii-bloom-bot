(function (root) {
  'use strict';

  const TAU = Math.PI * 2;
  const AR_DEFAULT = 1.8;
  const PERIOD = 18, OPEN = 8, HOLD = 5, CLOSE = 5;

  /* Слои лепестков: от внутренних к внешним (5 слоёв — пышный бутон) */
  const LAYERS = [
    { n: 3, r0: 0.025, amp: 0.24, off: 0.55, p: 1.36, hue: 330 },
    { n: 4, r0: 0.040, amp: 0.40, off: 1.50, p: 1.31, hue: 334 },
    { n: 5, r0: 0.055, amp: 0.58, off: 2.45, p: 1.26, hue: 338 },
    { n: 6, r0: 0.070, amp: 0.78, off: 0.30, p: 1.21, hue: 343 },
    { n: 7, r0: 0.085, amp: 0.98, off: 1.10, p: 1.16, hue: 347 }
  ];

  /* Верхние строки: печатающийся текст и счётчик дней */
  const TEXT_TOP = 3;

  function makeTyping(text) {
    const times = [];
    let acc = 0;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      let gap = 0.13 + 0.10 * hash2(i * 17 + 3, text.length * 7 + 1);
      if (i === 0) gap = 0.32;
      if (ch === ' ') gap += 0.16;
      if (i === text.length - 1) gap += 0.12;
      acc += gap;
      times.push(acc);
    }
    const typeEnd = acc;
    const holdEnd = typeEnd + 6.0;
    const delStep = 0.055;
    const delEnd = holdEnd + text.length * delStep;
    const period = delEnd + 1.4;
    return { text: text, times: times, typeEnd: typeEnd, holdEnd: holdEnd, delStep: delStep, delEnd: delEnd, period: period };
  }

  const NAME_TYPING = makeTyping('Любимой Лере');
  const LOVE_TYPING = makeTyping('I love you');

  /* Дата начала отношений: 18 сентября 2026 */
  const LOVE_START = new Date(2026, 8, 18);
  function daysTogether(now) {
    const a = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const b = new Date(LOVE_START.getFullYear(), LOVE_START.getMonth(), LOVE_START.getDate());
    const diff = Math.round((a - b) / 86400000);
    return Math.max(1, diff + 1);
  }
  function daysWord(n) {
    const m100 = n % 100, m10 = n % 10;
    if (m100 >= 11 && m100 <= 14) return 'дней';
    if (m10 === 1) return 'день';
    if (m10 >= 2 && m10 <= 4) return 'дня';
    return 'дней';
  }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function easeInOut(t) {
    t = clamp(t, 0, 1);
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }
  function easeOutCubic(t) {
    t = clamp(t, 0, 1);
    return 1 - Math.pow(1 - t, 3);
  }
  function smoothstep(a, b, x) {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function hash2(a, b) {
    let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1);
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function wrapPi(a) { return ((a + Math.PI) % TAU + TAU) % TAU - Math.PI; }
  function hueNorm(h) { return ((h % 360) + 360) % 360; }

  /* 0..1 — насколько роза распустилась в данный момент цикла */
  function bloomAt(t) {
    const x = ((t % PERIOD) + PERIOD) % PERIOD;
    if (x < OPEN) return easeInOut(x / OPEN);
    if (x < OPEN + HOLD) return 1;
    return 1 - easeInOut((x - OPEN - HOLD) / CLOSE);
  }

  function layout(cols, rows, AR) {
    const cx = (cols - 1) / 2;
    /* оставляем сверху место под печатающийся текст */
    const Rh = Math.max(5, Math.min(cols * 0.35, ((rows * 0.64 - TEXT_TOP) * AR) / 2.18));
    const halfRows = (1.09 * Rh) / AR;
    let cyH = Math.round(TEXT_TOP + halfRows);
    const prefer = Math.round(rows * 0.34);
    if (prefer > cyH) cyH = prefer;
    const cap = Math.floor(rows * 0.72 - halfRows);
    if (cyH > cap) cyH = Math.max(Math.round(TEXT_TOP + halfRows), cap);
    return { cx: cx, cyH: cyH, uc: cyH * AR, Rh: Rh };
  }

  /* ================= Сцена: искры и пыльца ================= */
  function createScene() {
    return { sparks: [], motes: [], moteTimer: 0 };
  }

  function spawnBurst(scene, x, y, count) {
    const n = count || 26;
    const glyphs = ['*', '+', '.', '~', "'", '`', ','];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const sp = 2 + Math.random() * 9;
      scene.sparks.push({
        x: x, y: y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp * 0.6 - 1.4,
        age: 0,
        max: 1.0 + Math.random() * 1.5,
        ch: glyphs[Math.floor(Math.random() * glyphs.length)],
        hue: Math.random() < 0.55 ? 42 + Math.random() * 16 : 330 + Math.random() * 20
      });
    }
  }

  function updateScene(scene, dt, cols, rows, AR, time) {
    scene.moteTimer -= dt;
    if (scene.moteTimer <= 0) {
      scene.moteTimer = 0.16 + Math.random() * 0.36;
      const L = layout(cols, rows, AR);
      const pick = Math.random();
      scene.motes.push({
        x: L.cx + (Math.random() - 0.5) * 2.1 * L.Rh * 0.9,
        y: rows * (0.18 + Math.random() * 0.72),
        vx: (Math.random() - 0.5) * 1.0,
        vy: -(0.35 + Math.random() * 0.95),
        age: 0,
        max: 3 + Math.random() * 3.5,
        ph: Math.random() * TAU,
        ch: ['*', '+', '.', "'", '`'][Math.floor(Math.random() * 5)],
        hue: pick < 0.42 ? 42 + Math.random() * 14 : pick < 0.8 ? 330 + Math.random() * 18 : 118 + Math.random() * 14
      });
    }
    for (let i = scene.motes.length - 1; i >= 0; i--) {
      const p = scene.motes[i];
      p.age += dt;
      p.x += (p.vx + 0.5 * Math.sin(time * 1.3 + p.ph)) * dt;
      p.y += p.vy * dt;
      if (p.age >= p.max || p.y < -1) scene.motes.splice(i, 1);
    }
    for (let i = scene.sparks.length - 1; i >= 0; i--) {
      const p = scene.sparks[i];
      p.age += dt;
      const drag = Math.max(0, 1 - 1.6 * dt);
      p.vx *= drag;
      p.vy = p.vy * drag - 1.1 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.age >= p.max) scene.sparks.splice(i, 1);
    }
  }

  /* ================= Лист ================= */
  function drawLeaf(put, AR, time, baseX, baseRow, angle, L, W, phase, hueBase) {
    const sway = 0.055 * Math.sin(time * 0.85 + phase);
    const a = angle + sway;
    const bx = baseX, bu = baseRow * AR;
    const axx = Math.cos(a), ay = Math.sin(a);
    const px = -Math.sin(a), py = Math.cos(a);
    function widthAt(t) {
      return W * Math.sin(Math.PI * Math.pow(clamp(t, 0, 1), 0.72));
    }

    /* контур */
    const steps = Math.max(14, Math.ceil(L * 7));
    for (let side = -1; side <= 1; side += 2) {
      let prevX = 0, prevU = 0;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const w = widthAt(t) * side;
        const x = bx + axx * L * t + px * w;
        const u = bu + ay * L * t + py * w;
        if (i > 0) {
          const tx = x - prevX, ty = u - prevU;
          const ax = Math.abs(tx), ayy = Math.abs(ty);
          let ch;
          if (ax > ayy * 1.6) ch = '~';
          else if (ayy > ax * 2.2) ch = '|';
          else ch = (tx * ty > 0) ? '\\' : '/';
          const l = 42 + 18 * Math.sin(Math.PI * t) + 5 * Math.sin(time * 1.2 + t * 8 + phase);
          put(Math.round(x), Math.round(u / AR), ch, hueNorm(hueBase + 8 * t + (side > 0 ? 0 : 5)), 72, l);
        }
        prevX = x; prevU = u;
      }
    }

    /* прожилка */
    const mch0 = (Math.abs(axx) > Math.abs(ay) * 1.6) ? '-' : (Math.abs(ay) > Math.abs(axx) * 2.2) ? '|' : ((axx * ay > 0) ? '\\' : '/');
    const mSteps = Math.max(8, Math.ceil(L * 1.6));
    for (let i = 0; i <= mSteps; i++) {
      const t = i / mSteps;
      const x = bx + axx * L * t * 0.94, u = bu + ay * L * t * 0.94;
      put(Math.round(x), Math.round(u / AR), mch0, hueNorm(hueBase - 10), 58, 34 + 10 * Math.sin(t * 5 + time * 1.1 + phase));
    }

    /* боковые жилки */
    const veins = [0.3, 0.48, 0.66];
    for (let vi = 0; vi < veins.length; vi++) {
      const tv = veins[vi];
      for (let side = -1; side <= 1; side += 2) {
        const tEnd = Math.min(0.97, tv + 0.18);
        const nv = 5;
        for (let k = 2; k <= nv; k++) {
          const tt = tv + (tEnd - tv) * (k / nv);
          const w = widthAt(tt) * 0.86 * side;
          const x = bx + axx * L * tt + px * w;
          const u = bu + ay * L * tt + py * w;
          put(Math.round(x), Math.round(u / AR), '.', hueNorm(hueBase + 4), 60, 36 + 8 * Math.sin(tt * 12 + time));
        }
      }
    }
  }

  /* ================= Печатающийся текст ================= */
  function drawTyping(put, cols, row, typing, t, hueA, hueB) {
    const text = typing.text;
    const lt = ((t % typing.period) + typing.period) % typing.period;
    let shown = 0;
    let lastTypedAt = -1;
    if (lt < typing.typeEnd) {
      while (shown < text.length && typing.times[shown] <= lt) {
        lastTypedAt = typing.times[shown];
        shown++;
      }
    } else if (lt < typing.holdEnd) {
      shown = text.length;
      lastTypedAt = typing.times[text.length - 1];
    } else if (lt < typing.delEnd) {
      shown = text.length - Math.floor((lt - typing.holdEnd) / typing.delStep);
      if (shown < 0) shown = 0;
    } else {
      shown = 0;
    }
    const startCol = Math.floor((cols - text.length) / 2);
    for (let i = 0; i < shown; i++) {
      const ch = text[i];
      if (ch === ' ') continue;
      const k = text.length > 1 ? i / (text.length - 1) : 0;
      const hue = hueNorm(hueA + k * (hueB - hueA));
      let light = 66 + 7 * Math.sin(t * 2.4 + i * 0.7);
      if (i === shown - 1 && lastTypedAt >= 0 && lt < typing.typeEnd) {
        const since = lt - lastTypedAt;
        if (since >= 0 && since < 0.3) light = 94 - since * 70;
      }
      put(startCol + i, row, ch, hue, 96, light);
    }
    const typingPhase = lt < typing.holdEnd;
    const blinkOn = ((t * 1.8) % 1) < 0.58;
    if (typingPhase || blinkOn) {
      let curLight = 82;
      if (!typingPhase) curLight = blinkOn ? 78 : 28;
      put(startCol + shown, row, '_', 345, 95, curLight);
    }
  }

  /* «вместе уже N дней» */
  function drawCounter(put, cols, row, time, days) {
    const text = 'вместе уже ' + days + ' ' + daysWord(days);
    const startCol = Math.floor((cols - text.length) / 2);
    const n = text.length;
    for (let i = 0; i < n; i++) {
      const ch = text[i];
      if (ch === ' ') continue;
      const k = n > 1 ? i / (n - 1) : 0;
      const hue = hueNorm(345 + k * 46);
      const light = 56 + 8 * Math.sin(time * 1.9 + i * 0.55) + 5 * Math.sin(time * 0.7 + i * 0.13);
      put(startCol + i, row, ch, hue, 90, light);
    }
  }

  /* ================= Подарок (стартовый экран) ================= */
  function drawGift(put, cols, rows, AR, time) {
    const cx = (cols - 1) / 2;
    const bw = Math.min(cols * 0.56, rows * 0.56 * AR);
    const cyR = Math.round(rows * 0.52);
    const cyU = cyR * AR;
    const bodyH = bw * 0.60;
    const lidH = bw * 0.17;
    const bowH = bw * 0.30;
    const totalH = bowH + lidH + bodyH;
    const uTop = cyU - totalH / 2;
    const uLid = uTop + bowH;
    const halfB = bw / 2;
    const pedal = Math.max(1.5, bw * 0.055);
    const halfLid = halfB + pedal;

    const colL = Math.round(cx - halfB), colR = Math.round(cx + halfB);
    const colLidL = Math.round(cx - halfLid), colLidR = Math.round(cx + halfLid);
    const rowLidT = Math.round(uLid / AR);
    const hLid = Math.max(2, Math.round(lidH / AR));
    const rowBodyT = rowLidT + hLid;
    const hBody = Math.max(4, Math.round(bodyH / AR));
    const rowBodyB = rowBodyT + hBody - 1;

    const cxCol = Math.round(cx);
    const isRib = function (c) { return Math.abs(c - cxCol) <= 1; };

    /* коробка */
    for (let r = rowBodyT; r <= rowBodyB; r++) {
      for (let c = colL; c <= colR; c++) {
        const dxn = clamp((c - cx) / (halfB + 0.001), -1, 1);
        const lit = clamp(0.5 - 0.42 * dxn, 0, 1);
        const rib = isRib(c);
        const side = c === colL || c === colR;
        let ch, h, sat, l;
        if (r === rowBodyB) {
          ch = side ? "'" : (rib ? '#' : '-');
          h = rib ? 44 : 346; sat = 92; l = 56 + 12 * lit;
        } else if (side) {
          ch = '|'; h = rib ? 44 : 346; sat = 90; l = 56 + 12 * lit;
        } else if (rib) {
          ch = '#';
          h = hueNorm(43 + 8 * Math.sin(time * 1.4 + r * 0.5));
          sat = 96;
          l = 50 + 14 * lit + 7 * Math.sin(time * 2.2 + r * 0.6);
        } else {
          ch = '#';
          h = hueNorm(344 + 6 * Math.sin(time * 0.9 + r * 0.25));
          sat = 86;
          l = 24 + 18 * lit + 3 * Math.sin(time * 1.6 + c * 0.5 + r * 0.4);
        }
        put(c, r, ch, h, sat, l);
      }
    }

    /* крышка */
    for (let r = rowLidT; r < rowLidT + hLid; r++) {
      for (let c = colLidL; c <= colLidR; c++) {
        const dxn = clamp((c - cx) / (halfLid + 0.001), -1, 1);
        const lit = clamp(0.5 - 0.42 * dxn, 0, 1);
        const rib = isRib(c);
        const top = r === rowLidT, bot = r === rowLidT + hLid - 1;
        const side = c === colLidL || c === colLidR;
        let ch, h, l, sat;
        if (top) ch = side ? '.' : '=';
        else if (bot) ch = side ? "'" : '=';
        else ch = side ? '|' : '=';
        if (rib && !side) {
          h = hueNorm(43 + 8 * Math.sin(time * 1.4 + r * 0.5));
          l = 58 + 14 * lit; sat = 96;
        } else if (side || top || bot) {
          h = rib ? 44 : 348; l = 58 + 14 * lit; sat = 92;
        } else {
          h = 342; l = 40 + 16 * lit; sat = 88;
        }
        put(c, r, ch, h, sat, l);
      }
    }

    /* бант */
    const knotU = rowLidT * AR - 0.2;
    const loopRx = bw * 0.17;
    const loopRy = Math.max(AR * 1.25, bw * 0.115);
    const loopOff = loopRx * 0.98 + 0.9;
    const loopU = knotU - loopRy * 0.85;
    const bcMin = Math.max(0, Math.floor(cx - loopOff - loopRx - 2));
    const bcMax = Math.min(cols - 1, Math.ceil(cx + loopOff + loopRx + 2));
    const brMin = Math.max(0, Math.floor((loopU - loopRy) / AR) - 1);
    const brMax = Math.min(rowLidT, Math.ceil((knotU + 1.5) / AR) + 1);
    for (let r = brMin; r <= brMax; r++) {
      const u = r * AR;
      for (let c = bcMin; c <= bcMax; c++) {
        const dx = c - cx;
        let done = false;
        for (let side = -1; side <= 1 && !done; side += 2) {
          const lx = dx - side * loopOff;
          const ly = u - loopU;
          const q = Math.sqrt((lx / loopRx) * (lx / loopRx) + (ly / loopRy) * (ly / loopRy));
          const dist = Math.abs(q - 1) * loopRx;
          if (dist < 0.62) {
            const tx = -ly / (loopRy * loopRy);
            const ty = lx / (loopRx * loopRx);
            const ax = Math.abs(tx), ay = Math.abs(ty);
            let ch;
            if (ax > ay * 1.35) ch = '~';
            else if (ay > ax * 1.35) ch = lx < 0 ? '(' : ')';
            else ch = (tx * ty > 0) ? '\\' : '/';
            const lit = clamp(0.5 - 0.35 * (dx / (loopOff + loopRx)) - 0.35 * ((u - loopU) / loopRy), 0, 1);
            put(c, r, ch, hueNorm(44 + 8 * Math.sin(time * 1.6 + side)), 96, 54 + 24 * lit);
            done = true;
          }
        }
        if (done) continue;
        const kdx = Math.abs(dx), kdy = Math.abs(u - (knotU - 0.4));
        if (kdx <= 1.6 && kdy <= loopRy * 0.42) {
          put(c, r, '#', hueNorm(45 + 6 * Math.sin(time * 1.5 + r)), 96, 66 - 8 * (kdx > 0.9 ? 1 : 0) + 6 * Math.sin(time * 2.1 + c));
        }
      }
    }

    /* блёстки вокруг подарка */
    const spN = 14;
    for (let i = 0; i < spN; i++) {
      const a = (i / spN) * TAU + 0.35 + i * 0.7;
      const radX = halfLid + bw * 0.18 + (i % 3) * bw * 0.09;
      const radU = totalH * 0.5 + bw * 0.22 + (i % 2) * bw * 0.12;
      const sx = cx + Math.cos(a) * radX;
      const sy = (cyU + Math.sin(a) * radU) / AR;
      const alpha = clamp(Math.sin(time * 1.7 + i * 1.9) * 0.5 + 0.55, 0, 1);
      if (alpha < 0.2) continue;
      const ch = ['*', '+', '.', '~', '*'][i % 5];
      const hue = i % 3 === 0 ? 335 + 10 * Math.sin(time + i) : 44 + 8 * Math.sin(time * 1.3 + i);
      put(Math.round(sx), Math.round(sy), ch, hueNorm(hue), 95, 28 + 54 * alpha);
    }
  }

  /* ================= Кадр ================= */
  function computeFrame(cols, rows, AR, time, bloom, scene, opts) {
    opts = opts || {};
    const cells = new Array(cols * rows).fill(null);
    function put(c, r, ch, h, sat, l) {
      if (c < 0 || c >= cols || r < 0 || r >= rows) return;
      cells[r * cols + c] = { ch: ch, h: h, sat: sat, l: l };
    }

    /* ---------- стартовый экран: подарок ---------- */
    if (opts.phase === 'gift') {
      drawGift(put, cols, rows, AR, time);
      if (scene) {
        for (let i = 0; i < scene.motes.length; i++) {
          const p = scene.motes[i];
          const alpha = Math.sin(Math.PI * (p.age / p.max));
          if (alpha < 0.12) continue;
          put(Math.round(p.x), Math.round(p.y), p.ch, hueNorm(p.hue + 6 * Math.sin(time + p.ph)), 90, 26 + 52 * alpha);
        }
        for (let i = 0; i < scene.sparks.length; i++) {
          const p = scene.sparks[i];
          put(Math.round(p.x), Math.round(p.y), p.ch, hueNorm(p.hue), 95, 40 + 48 * (1 - p.age / p.max));
        }
      }
      const gt = opts.giftT != null ? opts.giftT : time;
      drawTyping(put, cols, 1, NAME_TYPING, gt, 342, 390);
      return cells;
    }

    /* ---------- переход «подарок → цветок» ---------- */
    if (opts.phase === 'transition') {
      const k = clamp(opts.k != null ? opts.k : 0, 0, 1);
      const days = opts.days != null ? opts.days : daysTogether(new Date());
      const lt = opts.loveT != null ? opts.loveT : 0;
      const giftClock = opts.giftT != null ? opts.giftT : time;
      const cx0 = (cols - 1) / 2;
      const cy0 = Math.round(rows * 0.52);

      /* роза распускается ускоренно и «проявляется» из искр */
      const bloomK = easeOutCubic(clamp((k - 0.12) / 0.78, 0, 1));
      const roseCells = computeFrame(cols, rows, AR, time, bloomK, scene, {
        phase: 'rose', loveT: lt, days: days, noText: true
      });
      const emerge = smoothstep(0.05, 0.5, k);
      if (emerge > 0) {
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const cell = roseCells[r * cols + c];
            if (!cell) continue;
            if (emerge < 1 && hash2(c * 37 + 11, r * 53 + 7) > emerge) continue;
            cells[r * cols + c] = cell;
          }
        }
      }

      /* подарок: сначала дрожит, потом разлетается искрами и тает */
      const burst = easeOutCubic(clamp((k - 0.16) / 0.84, 0, 1));
      const wob = k < 0.16 ? Math.sin(k * 95) * 0.9 : 0;
      drawGift(function (c, r, ch, h, sat, l) {
        const g = hash2(c * 19 + 3, r * 23 + 5);
        const g2 = hash2(c * 7 + 41, r * 31 + 17);
        const lifeT = 0.30 + 0.62 * g;
        if (k >= lifeT) return;
        const dx = c - cx0, dy = r - cy0;
        const dist = Math.sqrt(dx * dx + dy * dy) + 0.001;
        const x = c + wob * (0.4 + g2) + burst * ((dx / dist) * (2.5 + 13 * g) + (g2 - 0.5) * 4);
        const y = r - wob * 0.4 + burst * ((dy / dist) * (1.5 + 4 * g) - 3.5 - 7 * g2);
        const dying = clamp((k - (lifeT - 0.24)) / 0.24, 0, 1);
        let outCh = ch, outH = h, outSat = sat, outL = l;
        if (dying > 0) {
          const spark = ['*', '+', '.', '~', "'"][Math.floor(g2 * 5) % 5];
          if (g2 < 0.6 || dying > 0.5) outCh = spark;
          outH = hueNorm(g < 0.5 ? 44 + 8 * Math.sin(time * 6 + c) : 338);
          outSat = 96;
          outL = l + (88 - l) * dying * 0.8;
        }
        put(Math.round(x), Math.round(y), outCh, outH, outSat, outL);
      }, cols, rows, AR, giftClock);

      /* частицы сцены */
      if (scene) {
        for (let i = 0; i < scene.motes.length; i++) {
          const p = scene.motes[i];
          const alpha = Math.sin(Math.PI * (p.age / p.max));
          if (alpha < 0.12) continue;
          put(Math.round(p.x), Math.round(p.y), p.ch, hueNorm(p.hue + 6 * Math.sin(time + p.ph)), 90, 26 + 52 * alpha);
        }
        for (let i = 0; i < scene.sparks.length; i++) {
          const p = scene.sparks[i];
          const alpha = 1 - p.age / p.max;
          put(Math.round(p.x), Math.round(p.y), p.ch, hueNorm(p.hue), 95, 40 + 48 * alpha);
        }
      }

      /* текст печатается сразу, как только подарок открыли */
      drawTyping(put, cols, 1, LOVE_TYPING, lt, 338, 380);
      drawCounter(put, cols, 2, time, days);
      return cells;
    }

    const s = easeInOut(clamp(bloom, 0, 1));
    const L = layout(cols, rows, AR);
    const cx = L.cx, cyH = L.cyH, uc = L.uc, Rh = L.Rh;
    const hs = 0.5 + 0.5 * s;
    const Re = Rh * hs;

    /* ---------- стебель (верх спрятан под лепестками) ---------- */
    const stemTop = cyH + Math.max(1, (0.15 + 0.80 * s) * Re / AR);
    const stemBot = rows - 1;
    const stemLen = Math.max(1, stemBot - stemTop);
    const swayAmp = Re * 0.04 * Math.sin(time * 0.7);
    const stemXAt = function (r) {
      const f = clamp((r - stemTop) / stemLen, 0, 1);
      return cx + Re * 0.11 * f * f + swayAmp * f;
    };
    /* откуда начинается «открытая» часть стебля (ниже чашечки цветка на пике цветения) */
    const neckRow = cyH + Rh * 1.0 / AR;
    const neckLen = Math.max(1, stemBot - neckRow);
    const stemHue = 118 + 8 * Math.sin(time * 0.8);
    const thick = Re > 10 ? 2 : 1;
    for (let r = Math.floor(stemTop); r <= stemBot; r++) {
      const X = stemXAt(r), X2 = stemXAt(r + 1);
      const slope = X2 - X;
      let ch = '|';
      if (slope > 0.32) ch = '\\'; else if (slope < -0.32) ch = '/';
      const l = 44 + 11 * Math.sin(r * 0.42 - time * 1.5) + 5 * Math.sin(time * 0.9 + r * 0.13);
      const c0 = Math.round(X);
      if (thick === 2) {
        put(c0 - 1, r, ch, stemHue, 70, l);
        put(c0, r, ch, stemHue, 70, l);
      } else {
        put(c0, r, ch, stemHue, 70, l);
      }
    }

    /* шипы */
    for (let i = 0; i < 3; i++) {
      const tr = Math.round(neckRow + neckLen * (0.12 + 0.32 * i));
      if (tr < 1 || tr > stemBot) continue;
      const side = i % 2 === 0 ? 1 : -1;
      const X = Math.round(stemXAt(tr)) + (thick === 2 ? (side > 0 ? 1 : -2) : 0);
      put(X + side, tr, side > 0 ? '/' : '\\', hueNorm(stemHue - 8), 68, 52);
      put(X + side * 2, tr - 1, '^', hueNorm(stemHue - 14), 62, 46);
    }

    /* ---------- чашечка (зелёные чашелистики под лепестками) ---------- */
    const sepalHue = hueNorm(stemHue - 6);
    const sepRow = cyH + (Rh * 0.9) / AR;
    drawLeaf(put, AR, time, cx + Rh * 0.04, sepRow, 0.95, Rh * 0.42, Rh * 0.10, 0.6, sepalHue);
    drawLeaf(put, AR, time, cx - Rh * 0.04, sepRow, Math.PI - 0.95, Rh * 0.42, Rh * 0.10, 2.4, sepalHue);

    /* ---------- листья ---------- */
    const leafHueBase = 112 + 8 * Math.sin(time * 0.6);
    const leafL = Rh * (0.95 + 0.10 * hs);
    const leafW = leafL * 0.28;
    const ang1 = -0.46, ang2 = -Math.PI + 0.5, ang3 = -0.36;
    const ext1 = Math.abs(Math.sin(ang1)) * leafL / AR;
    const ext2 = Math.abs(Math.sin(ang2)) * leafL * 0.9 / AR;
    const ext3 = Math.abs(Math.sin(ang3)) * leafL * 0.62 / AR;
    const l1Row = Math.max(
      Math.round(neckRow + neckLen * 0.26),
      Math.ceil(neckRow + 1.0 + ext1)
    );
    const l2Row = Math.min(
      Math.round(neckRow + neckLen * 0.58),
      Math.floor(rows - 2 - ext2)
    );
    const l3Row = Math.min(
      Math.round(neckRow + neckLen * 0.84),
      Math.floor(rows - 2 - ext3)
    );
    drawLeaf(put, AR, time, stemXAt(l1Row), l1Row, ang1, leafL, leafW, 0.0, leafHueBase);
    drawLeaf(put, AR, time, stemXAt(l2Row), l2Row, ang2, leafL * 0.9, leafW * 0.9, 1.7, leafHueBase + 4);
    drawLeaf(put, AR, time, stemXAt(l3Row), l3Row, ang3, leafL * 0.62, leafW * 0.66, 3.1, leafHueBase - 4);

    /* ---------- лепестки ---------- */
    const openA = 0.34 + 0.66 * s;
    const openW = 0.36 + 0.64 * s;
    const breath = 1 + 0.016 * Math.sin(time * 1.3) * s;
    const hueShim = 7 * Math.sin(time * 0.7);
    const Rlim = Re * 1.16 + 0.8;
    const cMin = Math.max(0, Math.floor(cx - Rlim));
    const cMax = Math.min(cols - 1, Math.ceil(cx + Rlim));
    const rMin = Math.max(0, Math.floor(cyH - Rlim / AR));
    const rMax = Math.min(rows - 1, Math.ceil(cyH + Rlim / AR));

    const par = [];
    for (let li = LAYERS.length - 1; li >= 0; li--) {
      const Lz = LAYERS[li];
      par.push({
        li: li, Lz: Lz,
        b: Re * Lz.r0 * (0.82 + 0.18 * s),
        A: Re * Lz.amp * openA * breath,
        w: (Math.PI / Lz.n) * 1.16 * openW,
        baseAng: Lz.off + 0.06 * Math.sin(time * 0.45 + li * 1.1)
      });
    }

    for (let r = rMin; r <= rMax; r++) {
      const du = r * AR - uc;
      for (let c = cMin; c <= cMax; c++) {
        const dx = c - cx;
        const rad = Math.sqrt(dx * dx + du * du);
        if (rad > Rlim) continue;
        const ang = Math.atan2(du, dx);
        let chosen = null;

        for (let pi = 0; pi < par.length; pi++) {
          const P = par[pi];
          const Lz = P.Lz;
          if (rad > P.b + P.A + 0.6) continue;
          let hit = null;
          for (let j = 0; j < Lz.n; j++) {
            const phi = P.baseAng + j * TAU / Lz.n + 0.03 * Math.sin(time * 1.15 + P.li * 1.7 + j * 2.1);
            const d = wrapPi(ang - phi);
            if (Math.abs(d) > P.w) continue;
            const t = d / P.w;
            const ct = Math.cos(t * Math.PI / 2);
            const rr = P.b + P.A * Math.pow(ct > 0 ? ct : 0, Lz.p);
            if (rad < P.b * 0.5 || rad > rr + 0.55) continue;
            hit = { P: P, j: j, phi: phi, t: t, rr: rr };
            break;
          }
          if (!hit) continue;
          if (hit.rr - rad < 0.68) {
            hit.edge = true;
          } else {
            const hh = hash2(c * 7 + P.li * 31, r * 13 + hit.j * 17);
            if (hh < 0.09) continue; /* дырочка — видно слой под ним */
            hit.edge = false;
            hit.hh = hh;
          }
          chosen = hit;
        }
        if (!chosen) continue;

        const P = chosen.P, Lz = P.Lz;
        const nx = dx / (Re + 0.001), ny = du / (Re + 0.001);
        const Llight = clamp(0.5 - 0.32 * nx - 0.3 * ny + 0.14 * Math.sin(time * 1.0 + P.li * 0.9 + chosen.j * 1.3), 0, 1);
        const hue = hueNorm(Lz.hue + (chosen.j / Lz.n - 0.5) * 12 + chosen.t * 10 + hueShim + 7 * Math.sin(time * 0.9 + P.li));

        if (chosen.edge) {
          const dt = 0.035;
          let t2 = chosen.t + dt;
          if (t2 > 1) t2 = chosen.t - dt;
          const ct2 = Math.max(0, Math.cos(t2 * Math.PI / 2));
          const rr2 = P.b + P.A * Math.pow(ct2, Lz.p);
          const th2 = chosen.phi + t2 * P.w;
          const X1 = cx + chosen.rr * Math.cos(ang), U1 = uc + chosen.rr * Math.sin(ang);
          const X2 = cx + rr2 * Math.cos(th2), U2 = uc + rr2 * Math.sin(th2);
          const tx = X2 - X1, ty = U2 - U1;
          const ax = Math.abs(tx), ay = Math.abs(ty);
          let ch;
          if (ax > ay * 1.5) ch = '~';
          else if (ay > ax * 1.5) ch = dx < 0 ? '(' : ')';
          else ch = (tx * ty > 0) ? '\\' : '/';
          put(c, r, ch, hue, 96, 50 + 30 * Llight);
        } else {
          const hh = chosen.hh;
          const ch = hh < 0.40 ? '.' : hh < 0.68 ? ':' : hh < 0.86 ? ',' : hh < 0.94 ? "'" : '`';
          put(c, r, ch, hue, 82, 18 + 18 * Llight);
        }
      }
    }

    /* ---------- спираль в серединке ---------- */
    const spR = Re * 0.20;
    if (spR > 0.9) {
      const scMin = Math.max(0, Math.floor(cx - spR - 1));
      const scMax = Math.min(cols - 1, Math.ceil(cx + spR + 1));
      const srMin = Math.max(0, Math.floor(cyH - spR / AR - 1));
      const srMax = Math.min(rows - 1, Math.ceil(cyH + spR / AR + 1));
      for (let r = srMin; r <= srMax; r++) {
        const du = r * AR - uc;
        for (let c = scMin; c <= scMax; c++) {
          const dx = c - cx;
          const rad = Math.sqrt(dx * dx + du * du);
          if (rad > spR || rad < 0.01) continue;
          const ang = Math.atan2(du, dx);
          const pw = 1.9;
          const as = (rad / spR) * pw * TAU + time * 0.55;
          const da = wrapPi(ang - as);
          if (Math.abs(da) * rad > 0.58) continue;
          const tx = -Math.sin(ang), ty = Math.cos(ang);
          const ax = Math.abs(tx), ay = Math.abs(ty);
          let ch;
          if (ax > ay * 1.5) ch = '~';
          else if (ay > ax * 1.5) ch = dx < 0 ? '(' : ')';
          else ch = (tx * ty > 0) ? '\\' : '/';
          const Llight = clamp(0.55 - 0.32 * (dx / Re) - 0.3 * (du / Re), 0, 1);
          put(c, r, ch, hueNorm(44 + 9 * Math.sin(time * 1.8 + rad * 2)), 96, 54 + 26 * Llight);
        }
      }
    }

    /* ---------- пыльца и искры ---------- */
    if (scene) {
      for (let i = 0; i < scene.motes.length; i++) {
        const p = scene.motes[i];
        const alpha = Math.sin(Math.PI * (p.age / p.max));
        if (alpha < 0.12) continue;
        put(Math.round(p.x), Math.round(p.y), p.ch, hueNorm(p.hue + 6 * Math.sin(time + p.ph)), 90, 26 + 52 * alpha);
      }
      for (let i = 0; i < scene.sparks.length; i++) {
        const p = scene.sparks[i];
        const alpha = 1 - p.age / p.max;
        put(Math.round(p.x), Math.round(p.y), p.ch, hueNorm(p.hue), 95, 40 + 48 * alpha);
      }
    }

    /* ---------- печатающийся текст «I love you» и счётчик дней ---------- */
    if (!opts.noText) {
      const lt = opts.loveT != null ? opts.loveT : time;
      drawTyping(put, cols, 1, LOVE_TYPING, lt, 338, 380);
      const days = opts.days != null ? opts.days : daysTogether(new Date());
      drawCounter(put, cols, 2, time, days);
    }

    return cells;
  }

  /* ================= Браузер ================= */
  function boot() {
    const screen = document.getElementById('screen');
    if (!screen) return;
    const hint = document.querySelector('.hint');

    /* Telegram WebApp */
    const tg = root.Telegram && root.Telegram.WebApp;
    if (tg) {
      try {
        tg.ready();
        tg.expand();
        const bg = (tg.themeParams && tg.themeParams.bg_color) || '#0a0b0f';
        const fg = (tg.themeParams && tg.themeParams.text_color) || '#00ff88';
        document.documentElement.style.setProperty('--bg', bg);
        document.documentElement.style.setProperty('--fg', fg);
        document.body.style.background = bg;
        document.body.style.color = fg;
        if (tg.setBackgroundColor) tg.setBackgroundColor(bg);
        if (hint) hint.style.color = fg + '80';
      } catch (e) {}
    }
    const GIFT_HINT = 'Нажми, чтобы открыть сюрприз';
    const ROSE_HINT = 'Нажми — роза распустится снова';
    const TRANS = 1.6; /* длительность перехода «подарок → цветок», сек */
    if (hint) {
      hint.style.whiteSpace = 'nowrap';
      hint.style.fontSize = '11px';
      hint.style.letterSpacing = '1.2px';
      hint.textContent = GIFT_HINT;
    }

    const scene = createScene();
    let cols = 0, rows = 0, AR = AR_DEFAULT, cw = 9, ch = 16;
    let spans = [], cacheCh = [], cacheH = [], cacheS = [], cacheL = [];
    let cycleT = 0, clock = 0, giftT = 0, loveT = 0, opened = false;
    let transT = -1, emitAcc = 0;
    let lastNow = 0, lastPaint = -1, started = false;

    function measure() {
      const rect = screen.getBoundingClientRect();
      const cs = getComputedStyle(screen);
      const temp = document.createElement('span');
      temp.style.position = 'absolute';
      temp.style.visibility = 'hidden';
      temp.style.whiteSpace = 'pre';
      temp.style.fontFamily = cs.fontFamily || "'Courier New', Courier, monospace";
      temp.style.fontSize = cs.fontSize || '16px';
      temp.style.fontWeight = cs.fontWeight || '400';
      temp.style.lineHeight = '1';
      temp.style.letterSpacing = cs.letterSpacing || '0px';
      temp.textContent = 'xxxxxxxxxx';
      document.body.appendChild(temp);
      const tr = temp.getBoundingClientRect();
      cw = (tr.width || 90) / 10;
      ch = tr.height || 16;
      document.body.removeChild(temp);

      AR = ch / cw;
      cols = Math.max(24, Math.floor((rect.width - 2) / cw));
      rows = Math.max(16, Math.floor((rect.height - 72) / ch));
      buildDom();
      lastPaint = -1;
    }

    function buildDom() {
      spans = new Array(cols * rows);
      cacheCh = new Array(cols * rows).fill('\u0000');
      cacheH = new Array(cols * rows).fill(-1);
      cacheS = new Array(cols * rows).fill(-1);
      cacheL = new Array(cols * rows).fill(-1);
      const frag = document.createDocumentFragment();
      let idx = 0;
      for (let r = 0; r < rows; r++) {
        const line = document.createElement('div');
        line.style.whiteSpace = 'pre';
        line.style.height = ch + 'px';
        line.style.lineHeight = '1';
        for (let c = 0; c < cols; c++) {
          const sp = document.createElement('span');
          sp.className = 'char';
          sp.textContent = ' ';
          line.appendChild(sp);
          spans[idx++] = sp;
        }
        frag.appendChild(line);
      }
      screen.innerHTML = '';
      screen.appendChild(frag);
    }

    function paint(cells) {
      for (let i = 0; i < cells.length; i++) {
        const cell = cells[i];
        const sp = spans[i];
        if (!cell) {
          if (cacheCh[i] !== ' ') { sp.textContent = ' '; cacheCh[i] = ' '; }
          continue;
        }
        if (cacheCh[i] !== cell.ch) { sp.textContent = cell.ch; cacheCh[i] = cell.ch; }
        const hq = Math.round(cell.h) % 360;
        const lq = Math.round(cell.l);
        if (cacheH[i] !== hq || cacheL[i] !== lq || cacheS[i] !== cell.sat) {
          sp.style.color = 'hsl(' + hq + ',' + cell.sat + '%,' + lq + '%)';
          cacheH[i] = hq; cacheL[i] = lq; cacheS[i] = cell.sat;
        }
      }
    }

    function frame(now) {
      if (!started) { started = true; lastNow = now; }
      let dt = (now - lastNow) / 1000;
      lastNow = now;
      if (!(dt > 0)) dt = 0.016;
      if (dt > 0.1) dt = 0.1;
      clock += dt;
      giftT += dt;
      if (opened) { cycleT += dt; loveT += dt; }
      if (transT >= 0) {
        transT += dt;
        loveT += dt;
        emitAcc += dt;
        while (emitAcc >= 0.1) {
          emitAcc -= 0.1;
          const gx = (cols - 1) / 2 + (Math.random() - 0.5) * cols * 0.36;
          const gy = Math.round(rows * 0.52) + (Math.random() - 0.5) * rows * 0.16;
          spawnBurst(scene, gx, gy, 9);
        }
        if (transT >= TRANS) {
          transT = -1;
          opened = true;
          cycleT = OPEN; /* роза уже полностью раскрыта — продолжаем цикл с удержания */
        }
      }
      updateScene(scene, dt, cols, rows, AR, clock);
      if (lastPaint < 0 || now - lastPaint >= 42) {
        lastPaint = now;
        const days = daysTogether(new Date());
        let opts, bloom;
        if (transT >= 0) {
          opts = { phase: 'transition', k: clamp(transT / TRANS, 0, 1), giftT: giftT, loveT: loveT, days: days };
          bloom = 0;
        } else if (opened) {
          opts = { phase: 'rose', loveT: loveT, days: days };
          bloom = bloomAt(cycleT);
        } else {
          opts = { phase: 'gift', giftT: giftT };
          bloom = 0;
        }
        paint(computeFrame(cols, rows, AR, clock, bloom, scene, opts));
      }
      root.requestAnimationFrame(frame);
    }

    function clientToCell(e) {
      const rect = screen.getBoundingClientRect();
      const ox = rect.left + (rect.width - cols * cw) / 2;
      const oy = rect.top + (rect.height - rows * ch) / 2;
      return {
        c: Math.floor((e.clientX - ox) / cw),
        r: Math.floor((e.clientY - oy) / ch)
      };
    }

    root.addEventListener('pointerdown', function (e) {
      if (e.target && e.target.closest && e.target.closest('a,button')) return;

      /* Первый тап: запускаем анимацию перехода «подарок → цветок» */
      if (!opened && transT < 0) {
        transT = 0;
        emitAcc = 0;
        cycleT = 0;
        loveT = 0;
        const gx = (cols - 1) / 2;
        const gy = Math.round(rows * 0.52);
        spawnBurst(scene, gx, gy, 70);
        spawnBurst(scene, gx, gy - 4, 40);
        if (hint) {
          hint.textContent = ROSE_HINT;
          hint.style.animation = 'none';
          hint.style.opacity = '0';
          clearTimeout(hint._t);
          hint._t = setTimeout(function () {
            hint.style.animation = '';
            hint.style.opacity = '';
          }, 3200);
        }
        return;
      }
      if (transT >= 0) return; /* во время перехода тапы игнорируем */

      const pos = clientToCell(e);
      spawnBurst(scene, clamp(pos.c, 1, cols - 2), clamp(pos.r, 1, rows - 2), 28);
      cycleT = 0;
      loveT = 0;
      if (hint) {
        hint.style.animation = 'none';
        hint.style.opacity = '0';
        clearTimeout(hint._t);
        hint._t = setTimeout(function () {
          hint.style.animation = '';
          hint.style.opacity = '';
        }, 2600);
      }
    }, { passive: true });

    root.addEventListener('resize', function () { measure(); });
    measure();
    paint(computeFrame(cols, rows, AR, 0, 0, scene, { phase: 'gift', giftT: 0 }));
    root.requestAnimationFrame(frame);
  }

  const api = {
    computeFrame: computeFrame,
    createScene: createScene,
    updateScene: updateScene,
    spawnBurst: spawnBurst,
    bloomAt: bloomAt,
    layout: layout,
    daysTogether: daysTogether,
    daysWord: daysWord,
    makeTyping: makeTyping,
    NAME_TYPING: NAME_TYPING,
    LOVE_TYPING: LOVE_TYPING
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }
})(typeof window !== 'undefined' ? window : globalThis);
