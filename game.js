/* ===========================================================================
   Meadow Walk — a tiny pixel-art meadow stroll
   ---------------------------------------------------------------------------
   Everything (tiles, flowers, trees, rocks, butterflies and the character) is
   generated procedurally on tiny canvases, so the game is fully self-contained.
   The world is rendered at 320×180 and scaled up with crisp, nearest-neighbour
   pixels.
   =========================================================================== */
(() => {
  'use strict';

  // ---------------------------------------------------------------------------
  // Config & canvas
  // ---------------------------------------------------------------------------
  const VIEW_W = 320;
  const VIEW_H = 180;
  const TILE = 16;
  const WORLD_W = 960;
  const WORLD_H = 640;
  const SPAWN_X = WORLD_W / 2;
  const SPAWN_Y = WORLD_H / 2;
  const PLAYER_SPEED = 68;
  const RUN_SPEED = 104;

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // ---------------------------------------------------------------------------
  // Tiny helpers
  // ---------------------------------------------------------------------------
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const rand = mulberry32(0x5eed2026);
  const rnd = (a, b) => a + rand() * (b - a);
  const rndInt = (a, b) => Math.floor(rnd(a, b + 1));
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    return [c, g];
  }

  function rect(g, x, y, w, h, color) {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  }

  function px(g, x, y, color) {
    g.fillStyle = color;
    g.fillRect(x, y, 1, 1);
  }

  function spriteFromMap(rows, palette) {
    const h = rows.length;
    const w = rows[0].length;
    const [c, g] = makeCanvas(w, h);
    for (let y = 0; y < h; y++) {
      const row = rows[y];
      if (row.length !== w) throw new Error(`Sprite row ${y} has length ${row.length}, expected ${w}`);
      for (let x = 0; x < w; x++) {
        const color = palette[row[x]];
        if (color) px(g, x, y, color);
      }
    }
    return c;
  }

  // ===========================================================================
  // 1. Ground — grass tiles, soft patches, flowers and tufts
  // ===========================================================================
  const GRASS_BASE = '#6ca843';

  function buildGrassTiles() {
    const tiles = [];
    for (let v = 0; v < 10; v++) {
      const [c, g] = makeCanvas(TILE, TILE);
      const r = mulberry32(9001 + v * 131);
      rect(g, 0, 0, TILE, TILE, GRASS_BASE);

      // very quiet mottling: just a few pixels a shade apart from the base
      for (let i = 0; i < 9; i++) {
        px(g, Math.floor(r() * 16), Math.floor(r() * 16), r() < 0.5 ? '#6eab45' : '#69a440');
      }
      // one modest blade on some tiles; bigger tufts are stamped separately
      if (v % 2 === 0) {
        const x = 2 + Math.floor(r() * 12);
        const y = 4 + Math.floor(r() * 9);
        px(g, x, y, '#79b64c');
        px(g, x, y + 1, '#5f993a');
        if (r() < 0.5) px(g, x, y + 2, '#5b9437');
      }
      if (v % 3 === 0) {
        const x = 2 + Math.floor(r() * 12);
        const y = 5 + Math.floor(r() * 8);
        px(g, x, y, '#7ab74d');
        px(g, x + 1, y + 1, '#79b64c');
      }
      tiles.push(c);
    }
    return tiles;
  }

  function drawFlower(g, x, y, kind) {
    // little stem + leaves
    rect(g, x, y + 2, 1, 2, '#3f7028');
    if (kind === 0) {
      // white daisy
      px(g, x, y - 1, '#fbf7e6');
      px(g, x - 1, y, '#fbf7e6');
      px(g, x + 1, y, '#f7f1da');
      px(g, x, y, '#f2c64a');
      px(g, x, y + 1, '#ece4c9');
      px(g, x - 1, y + 1, '#d9d2b6');
      px(g, x + 1, y + 1, '#d9d2b6');
    } else if (kind === 1) {
      // yellow buttercup
      px(g, x, y - 1, '#f9d857');
      px(g, x - 1, y, '#f9d857');
      px(g, x + 1, y, '#f2c63f');
      px(g, x, y, '#d99b2b');
      px(g, x, y + 1, '#e9b93a');
    } else if (kind === 2) {
      // pink clover
      px(g, x, y - 1, '#f4b3cc');
      px(g, x - 1, y, '#ea93b3');
      px(g, x + 1, y, '#f7c3d8');
      px(g, x, y, '#fde4ef');
      px(g, x, y + 1, '#d97fa3');
    } else {
      // forget-me-not blue
      px(g, x, y - 1, '#b3d4f5');
      px(g, x - 1, y, '#8bb9ec');
      px(g, x + 1, y, '#8bb9ec');
      px(g, x, y, '#f6f1da');
      px(g, x, y + 1, '#6f9fda');
    }
  }

  function drawTuft(g, x, y, r) {
    const n = 3 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const bx = x + i * 2 - n + 1;
      const h = 2 + Math.floor(r() * 3);
      rect(g, bx, y - h, 1, h, r() < 0.5 ? '#447a2d' : '#4c8533');
      px(g, bx, y - h, r() < 0.55 ? '#7ab94d' : '#66a443');
    }
  }

  function paintPatches(g, r) {
    // Soft washes of sunlight and shade break up the flat base colour...
    const washes = [];
    for (let i = 0; i < 36; i++) {
      const cx = r() * WORLD_W;
      const cy = r() * WORLD_H;
      const radius = 36 + r() * 78;
      const light = r() < 0.56;
      washes.push({ cx, cy, radius, light });

      const grad = g.createRadialGradient(cx, cy, 0, cx, cy, radius);
      if (light) {
        grad.addColorStop(0, 'rgba(190, 232, 118, 0.20)');
        grad.addColorStop(0.55, 'rgba(190, 232, 118, 0.10)');
      } else {
        grad.addColorStop(0, 'rgba(24, 78, 30, 0.17)');
        grad.addColorStop(0.55, 'rgba(24, 78, 30, 0.08)');
      }
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = grad;
      g.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    }

    // ...with a sparse pixel speckle so the washes still feel hand-pixelled.
    for (const w of washes) {
      const count = Math.floor(w.radius * w.radius * 0.045);
      for (let k = 0; k < count; k++) {
        const a = r() * Math.PI * 2;
        const d = Math.sqrt(r()) * w.radius;
        const x = Math.floor(w.cx + Math.cos(a) * d);
        const y = Math.floor(w.cy + Math.sin(a) * d);
        if (x < 0 || y < 0 || x >= WORLD_W || y >= WORLD_H) continue;
        px(g, x, y, w.light ? (r() < 0.3 ? '#86c258' : '#7bb84e') : (r() < 0.5 ? '#5b9237' : '#619a3b'));
      }
    }
  }

  function buildGround() {
    const [c, g] = makeCanvas(WORLD_W, WORLD_H);
    const tiles = buildGrassTiles();
    const r = mulberry32(0x424242);

    for (let ty = 0; ty < WORLD_H / TILE; ty++) {
      for (let tx = 0; tx < WORLD_W / TILE; tx++) {
        g.drawImage(tiles[Math.floor(r() * tiles.length)], tx * TILE, ty * TILE);
      }
    }

    paintPatches(g, r);

    // grass tufts, gathered in loose clumps
    let tufts = 0;
    let tries = 0;
    while (tufts < 135 && tries++ < 600) {
      const cx = 8 + r() * (WORLD_W - 16);
      const cy = 12 + r() * (WORLD_H - 22);
      const n = 1 + Math.floor(r() * 3);
      for (let k = 0; k < n && tufts < 135; k++) {
        const x = Math.floor(clamp(cx + (r() - 0.5) * 34, 8, WORLD_W - 12));
        const y = Math.floor(clamp(cy + (r() - 0.5) * 24, 12, WORLD_H - 8));
        drawTuft(g, x, y, r);
        tufts++;
      }
    }

    // flowers, mostly in loose clusters
    const kinds = [0, 0, 0, 1, 1, 2, 3];
    let placed = 0;
    let guard = 0;
    while (placed < 140 && guard++ < 400) {
      const cx = 16 + r() * (WORLD_W - 32);
      const cy = 20 + r() * (WORLD_H - 44);
      const cluster = 1 + Math.floor(r() * 4);
      const kind = kinds[Math.floor(r() * kinds.length)];
      for (let k = 0; k < cluster && placed < 140; k++) {
        const x = Math.floor(clamp(cx + (r() - 0.5) * 24, 10, WORLD_W - 12));
        const y = Math.floor(clamp(cy + (r() - 0.5) * 18, 14, WORLD_H - 14));
        drawFlower(g, x, y, r() < 0.72 ? kind : kinds[Math.floor(r() * kinds.length)]);
        placed++;
      }
    }

    return c;
  }

  // ===========================================================================
  // 2. World objects — trees & rocks
  // ===========================================================================
  function buildTreeSprite(variant) {
    const W = 40;
    const H = 48;
    const [c, g] = makeCanvas(W, H);
    const r = mulberry32(4100 + variant * 977);

    const pal = variant === 1
      ? { top: '#6ba94a', mid: '#5b9741', low: '#4b8336', dark: '#3e702e', hi: '#84c260', outline: '#2d5125' }
      : { top: '#609d44', mid: '#518b3a', low: '#447830', dark: '#38672a', hi: '#75b353', outline: '#2c4f24' };

    // trunk
    rect(g, 17, 27, 6, 20, '#392819');
    rect(g, 18, 27, 4, 20, '#6c4a2e');
    rect(g, 18, 27, 1, 20, '#805b3a');
    rect(g, 20, 31, 1, 16, '#563923');
    rect(g, 22, 38, 1, 9, '#4a3120');
    // roots
    rect(g, 15, 45, 2, 2, '#392819');
    rect(g, 23, 45, 2, 2, '#392819');
    rect(g, 16, 44, 2, 2, '#6c4a2e');
    rect(g, 22, 44, 2, 2, '#563923');

    // canopy mask: three overlapping blobs
    const lobes = [
      { cx: 20 + (r() - 0.5) * 2, cy: 15 + (r() - 0.5) * 1.5, rx: 14, ry: 11.5 },
      { cx: 11 + (r() - 0.5) * 2, cy: 21 + (r() - 0.5) * 2, rx: 8.5, ry: 7.5 },
      { cx: 29 + (r() - 0.5) * 2, cy: 20 + (r() - 0.5) * 2, rx: 9, ry: 8 },
    ];
    const inside = (x, y) => {
      for (const e of lobes) {
        const dx = (x - e.cx) / e.rx;
        const dy = (y - e.cy) / e.ry;
        if (dx * dx + dy * dy <= 1) return true;
      }
      return false;
    };

    for (let y = 0; y < 38; y++) {
      for (let x = 0; x < W; x++) {
        if (!inside(x, y)) continue;
        const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
        if (edge) {
          px(g, x, y, pal.outline);
          continue;
        }
        const n = r();
        let col;
        if (y < 11) col = pal.top;
        else if (y < 19) col = n < 0.28 ? pal.top : pal.mid;
        else if (y < 27) col = n < 0.3 ? pal.mid : pal.low;
        else col = n < 0.28 ? pal.low : pal.dark;

        // sun from the top-left
        if (x < 17 && y < 22 && n > 0.6) col = pal.hi;
        else if (x > 26 && y > 19 && n > 0.68) col = pal.dark;
        px(g, x, y, col);
      }
    }

    // leaf clumps (2×2 accents fully inside the canopy)
    for (let i = 0; i < 54; i++) {
      const x = 4 + Math.floor(r() * 32);
      const y = 4 + Math.floor(r() * 29);
      const ok =
        inside(x, y) && inside(x + 1, y) && inside(x, y + 1) && inside(x + 1, y + 1) &&
        inside(x - 1, y) && inside(x + 2, y) && inside(x, y - 1) && inside(x, y + 2);
      if (!ok) continue;
      const light = r() < 0.52;
      const col = light ? (y < 19 ? pal.hi : pal.top) : (y > 16 ? pal.dark : pal.low);
      px(g, x, y, col);
      px(g, x + 1, y + 1, col);
      if (r() < 0.35) px(g, x + 1, y, light ? pal.top : pal.low);
    }

    // apple variant — a few tiny red apples
    if (variant === 2) {
      let apples = 0;
      for (let i = 0; i < 40 && apples < 6; i++) {
        const x = 6 + Math.floor(r() * 27);
        const y = 9 + Math.floor(r() * 20);
        const ok =
          inside(x, y) && inside(x + 1, y) && inside(x, y + 1) && inside(x + 1, y + 1) &&
          inside(x - 1, y) && inside(x + 2, y) && inside(x, y - 1) && inside(x, y + 2);
        if (!ok) continue;
        px(g, x, y, '#f18a6a');
        px(g, x + 1, y, '#e0563f');
        px(g, x, y + 1, '#d24a35');
        px(g, x + 1, y + 1, '#b23a29');
        apples++;
      }
    }

    return c;
  }

  const ROCK_MAPS = [
    [
      '..OOOO..',
      '.OLLMMO.',
      'OLLMMMMO',
      'OLMMMMDO',
      '.OMMDDO.',
      '..OOOO..',
    ],
    [
      '....OOOO....',
      '..OOLLMMOO..',
      '.OLLLMMMMMO.',
      'OLLMMMMMMDDO',
      'OLMMMMMDDDDO',
      '.OMMMMDDDDO.',
      '..OODDDDOO..',
    ],
  ];
  const ROCK_PALETTE = { O: '#4b5048', L: '#bcc1b2', M: '#93998c', D: '#70766b' };

  // ===========================================================================
  // 3. World state & placement
  // ===========================================================================
  const ground = buildGround();
  const treeSprites = [buildTreeSprite(0), buildTreeSprite(1), buildTreeSprite(2)];
  const rockSprites = [spriteFromMap(ROCK_MAPS[0], ROCK_PALETTE), spriteFromMap(ROCK_MAPS[1], ROCK_PALETTE)];

  const trees = [];
  const rocks = [];
  const solids = []; // collision boxes: { x, y, w, h }

  function tryAddTree(x, y, minDist = 26, clearance = 80) {
    if (x < 22 || x > WORLD_W - 22 || y < 44 || y > WORLD_H - 12) return false;
    const dsx = x - SPAWN_X;
    const dsy = y - SPAWN_Y;
    if (dsx * dsx + dsy * dsy < clearance * clearance) return false;
    for (const t of trees) {
      const dx = t.x - x;
      const dy = t.y - y;
      if (dx * dx + dy * dy < minDist * minDist) return false;
    }
    const roll = rand();
    const variant = roll < 0.3 ? 2 : roll < 0.65 ? 0 : 1;
    trees.push({ x, y, spr: treeSprites[variant], variant });
    solids.push({ x: x - 4, y: y - 5, w: 8, h: 5 });
    return true;
  }

  function placeForest() {
    // A leafy wall around the meadow: two rows per edge.
    function addRow(horizontal, fixedMin, fixedMax, alongMin, alongMax, step, jitter, minDist) {
      let a = alongMin + rnd(0, step * 0.4);
      while (a <= alongMax) {
        const fixed = rnd(fixedMin, fixedMax);
        const x = Math.round(horizontal ? a : fixed);
        const y = Math.round(horizontal ? fixed : a);
        tryAddTree(x, y, minDist);
        a += step + rnd(-jitter, jitter);
      }
    }

    // top & bottom
    addRow(true, 44, 55, 26, WORLD_W - 26, 32, 7, 24);
    addRow(true, 65, 79, 40, WORLD_W - 40, 38, 8, 24);
    addRow(true, WORLD_H - 22, WORLD_H - 13, 26, WORLD_W - 26, 32, 7, 24);
    addRow(true, WORLD_H - 50, WORLD_H - 34, 40, WORLD_W - 40, 38, 8, 24);
    // left & right
    addRow(false, 24, 36, 70, WORLD_H - 34, 32, 7, 24);
    addRow(false, 48, 62, 86, WORLD_H - 56, 38, 8, 24);
    addRow(false, WORLD_W - 36, WORLD_W - 24, 70, WORLD_H - 34, 32, 7, 24);
    addRow(false, WORLD_W - 62, WORLD_W - 48, 86, WORLD_H - 56, 38, 8, 24);

    // a handful of small groves inside the meadow
    const centers = [];
    let attempts = 0;
    while (centers.length < 9 && attempts++ < 120) {
      const cx = rnd(150, WORLD_W - 150);
      const cy = rnd(130, WORLD_H - 130);
      const dsx = cx - SPAWN_X;
      const dsy = cy - SPAWN_Y;
      if (dsx * dsx + dsy * dsy < 130 * 130) continue;
      let far = true;
      for (const o of centers) {
        const dx = o.x - cx;
        const dy = o.y - cy;
        if (dx * dx + dy * dy < 125 * 125) { far = false; break; }
      }
      if (!far) continue;
      centers.push({ x: cx, y: cy });
      const want = rndInt(2, 5);
      let made = 0;
      for (let k = 0; k < 20 && made < want; k++) {
        const x = Math.round(cx + rnd(-40, 40));
        const y = Math.round(cy + rnd(-26, 26));
        if (tryAddTree(x, y, 25, 128)) made++;
      }
    }

    // lone landmark trees
    let lone = 0;
    for (let k = 0; k < 60 && lone < 5; k++) {
      const x = Math.round(rnd(110, WORLD_W - 110));
      const y = Math.round(rnd(120, WORLD_H - 100));
      if (tryAddTree(x, y, 64, 122)) lone++;
    }
  }

  function placeRocks() {
    let made = 0;
    let attempts = 0;
    while (made < 22 && attempts++ < 500) {
      const big = rand() < 0.42;
      const spr = rockSprites[big ? 1 : 0];
      const x = Math.round(rnd(46, WORLD_W - 46));
      const y = Math.round(rnd(84, WORLD_H - 28));
      const dsx = x - SPAWN_X;
      const dsy = y - SPAWN_Y;
      if (dsx * dsx + dsy * dsy < 54 * 54) continue;

      const w = big ? 10 : 6;
      const h = big ? 4 : 3;
      const box = { x: x - w / 2, y: y - h, w, h };

      let blocked = false;
      for (const s of solids) {
        if (box.x - 4 < s.x + s.w && box.x + box.w + 4 > s.x && box.y - 3 < s.y + s.h && box.y + box.h + 3 > s.y) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;
      for (const r of rocks) {
        const dx = r.x - x;
        const dy = r.y - y;
        if (dx * dx + dy * dy < 32 * 32) { blocked = true; break; }
      }
      if (blocked) continue;

      rocks.push({ x, y, spr, big });
      solids.push(box);
      made++;
    }
  }

  placeForest();
  placeRocks();

  // ===========================================================================
  // 4. Player
  // ===========================================================================
  const player = {
    x: SPAWN_X - 8,
    y: SPAWN_Y - 11,
    vx: 0,
    vy: 0,
    dir: 'down',
    moving: false,
    walkClock: 0,
    dustClock: 0,
    blinkTimer: rnd(1.6, 3.8),
    blinking: 0,
  };

  const cam = { x: 0, y: 0 };

  function collidesAt(x, y) {
    // Stay wholly inside the world.
    if (x < 2 || y < -1 || x + 16 > WORLD_W - 2 || y + 20 > WORLD_H - 2) return true;
    const bx = x + 4;
    const by = y + 13;
    const bw = 8;
    const bh = 6;
    for (let i = 0; i < solids.length; i++) {
      const s = solids[i];
      if (bx < s.x + s.w && bx + bw > s.x && by < s.y + s.h && by + bh > s.y) return true;
    }
    return false;
  }

  // ---------------------------------------------------------------------------
  // Character art (drawn from rectangles on the 320×180 pixel grid)
  // ---------------------------------------------------------------------------
  const PAL = {
    hairOutline: '#472a16',
    hair: '#6d4526',
    hairLight: '#8f5e35',
    hairShade: '#57351c',
    skin: '#f2c79b',
    skinShade: '#d5a074',
    blush: '#eba987',
    mouth: '#b37b55',
    eye: '#2a1b12',
    tunicOutline: '#24395f',
    tunic: '#3f6fb5',
    tunicLight: '#5f90d4',
    tunicShade: '#315a96',
    sleeve: '#2e5490',
    scarf: '#cf5340',
    scarfDark: '#9f3a2c',
    belt: '#5c3e27',
    beltDark: '#3c2919',
    buckle: '#f1c75b',
    pants: '#4b3a2b',
    pantsShade: '#3a2c20',
    boot: '#3a2a1d',
    bootLight: '#5d432d',
    bootSole: '#281c13',
  };

  function drawLeg(x, y) {
    // 3px wide leg; y = 15 planted, y = 14 when lifted mid-step
    rect(ctx, x, y, 3, 2, PAL.pants);
    px(ctx, x + 2, y, PAL.pantsShade);
    px(ctx, x + 2, y + 1, PAL.pantsShade);
    rect(ctx, x, y + 2, 3, 1, PAL.boot);
    px(ctx, x, y + 2, PAL.bootLight);
    rect(ctx, x, y + 3, 3, 1, PAL.bootSole);
  }

  function drawBody(f) {
    // silhouette
    rect(ctx, 5, 10, 6, 1, PAL.tunicOutline);
    rect(ctx, 4, 11, 8, 3, PAL.tunicOutline);
    rect(ctx, 5, 14, 6, 1, PAL.tunicOutline);
    // tunic
    rect(ctx, 6, 10, 4, 1, PAL.tunic);
    rect(ctx, 5, 11, 6, 1, PAL.tunic);
    rect(ctx, 5, 12, 6, 1, PAL.tunicShade);
    // chest highlight
    px(ctx, 7, 10, PAL.tunicLight);
    px(ctx, 8, 10, PAL.tunicLight);
    px(ctx, 8, 11, PAL.tunicLight);
    px(ctx, 7, 11, PAL.tunicShade);
    // belt + buckle
    rect(ctx, 5, 13, 6, 1, PAL.belt);
    px(ctx, 5, 13, PAL.beltDark);
    px(ctx, 10, 13, PAL.beltDark);
    rect(ctx, 7, 13, 2, 1, PAL.buckle);
    // arms swing 1px opposite to the legs
    const swingL = f === 3 ? 1 : 0;
    const swingR = f === 1 ? 1 : 0;
    rect(ctx, 3, 11 + swingL, 1, 2, PAL.sleeve);
    px(ctx, 3, 13 + swingL, PAL.skin);
    rect(ctx, 12, 11 + swingR, 1, 2, PAL.sleeve);
    px(ctx, 12, 13 + swingR, PAL.skin);
  }

  function drawHead(dir, blink) {
    const O = PAL.hairOutline;
    // dark silhouette (also acts as the hair outline)
    rect(ctx, 6, 1, 4, 1, O);
    rect(ctx, 5, 2, 6, 1, O);
    rect(ctx, 4, 3, 8, 5, O);
    rect(ctx, 5, 8, 6, 1, O);

    // hair base + top shine
    rect(ctx, 7, 1, 2, 1, PAL.hairLight);
    rect(ctx, 6, 2, 4, 1, PAL.hairLight);
    px(ctx, 9, 2, PAL.hair);
    rect(ctx, 5, 3, 6, 1, PAL.hair);
    px(ctx, 5, 3, PAL.hairLight);
    px(ctx, 6, 3, PAL.hairLight);

    if (dir === 'up') {
      rect(ctx, 5, 4, 6, 4, PAL.hair);
      rect(ctx, 6, 8, 4, 1, PAL.hair);
      // strands & gentle shading on the back of the head
      px(ctx, 8, 4, PAL.hairShade);
      px(ctx, 9, 5, PAL.hairShade);
      px(ctx, 6, 6, PAL.hairShade);
      px(ctx, 7, 7, PAL.hairShade);
      px(ctx, 8, 6, PAL.hairLight);
      px(ctx, 5, 7, PAL.hairShade);
      px(ctx, 10, 7, PAL.hairShade);
      px(ctx, 7, 8, PAL.hairShade);
      px(ctx, 9, 8, PAL.hairShade);
      return;
    }

    if (dir === 'down') {
      rect(ctx, 5, 4, 6, 1, PAL.hair);
      // face
      rect(ctx, 5, 5, 6, 3, PAL.skin);
      rect(ctx, 6, 8, 4, 1, PAL.skin);
      // fringe
      rect(ctx, 5, 5, 6, 1, PAL.hair);
      px(ctx, 7, 5, PAL.hairShade);
      px(ctx, 8, 5, PAL.hairLight);
      // sideburns
      px(ctx, 5, 6, PAL.hair); px(ctx, 5, 7, PAL.hair);
      px(ctx, 10, 6, PAL.hair); px(ctx, 10, 7, PAL.hair);
      // eyes (or a blink)
      px(ctx, 6, 6, blink ? PAL.skinShade : PAL.eye);
      px(ctx, 9, 6, blink ? PAL.skinShade : PAL.eye);
      // blush & tiny mouth
      px(ctx, 6, 7, PAL.blush);
      px(ctx, 9, 7, PAL.blush);
      px(ctx, 7, 8, PAL.mouth);
    } else {
      // side profile, facing right (left is mirrored later)
      rect(ctx, 5, 4, 6, 1, PAL.hair);
      rect(ctx, 5, 5, 6, 1, PAL.hair);
      // face
      rect(ctx, 7, 6, 4, 2, PAL.skin);
      rect(ctx, 7, 8, 3, 1, PAL.skin);
      // hair at the back of the head
      rect(ctx, 5, 6, 2, 3, PAL.hair);
      px(ctx, 6, 6, PAL.hairShade);
      px(ctx, 6, 7, PAL.hairShade);
      px(ctx, 8, 5, PAL.hairShade);
      // eye, cheek & mouth
      px(ctx, 9, 6, blink ? PAL.skinShade : PAL.eye);
      px(ctx, 8, 7, PAL.blush);
      px(ctx, 9, 8, PAL.mouth);
    }
  }

  function drawScarf() {
    rect(ctx, 4, 9, 8, 1, PAL.scarf);
    px(ctx, 4, 9, PAL.scarfDark);
    px(ctx, 9, 9, PAL.scarfDark);
    px(ctx, 11, 9, PAL.scarfDark);
    rect(ctx, 11, 10, 2, 1, PAL.scarf);
    px(ctx, 12, 11, PAL.scarfDark);
  }

  function drawPlayerAt(sx, sy) {
    const dir = player.dir;
    const f = player.moving ? Math.floor(player.walkClock) % 4 : 0;
    const liftL = f === 1 ? 1 : 0;
    const liftR = f === 3 ? 1 : 0;
    // on stepping frames the torso and head bob up by one pixel
    const bob = f === 1 || f === 3 ? -1 : 0;
    const blink = player.blinking > 0;

    ctx.save();
    ctx.translate(sx, sy);
    if (dir === 'left') {
      ctx.translate(16, 0);
      ctx.scale(-1, 1);
    }
    // hidden hip row keeps the legs connected to the tunic while bobbing
    rect(ctx, 4, 14, 8, 1, PAL.pantsShade);
    drawLeg(4, 15 - liftL);
    drawLeg(9, 15 - liftR);
    ctx.save();
    ctx.translate(0, bob);
    drawBody(f);
    drawHead(dir === 'left' ? 'right' : dir, blink);
    drawScarf();
    ctx.restore();
    ctx.restore();
  }

  // ===========================================================================
  // 5. Little living details — dust, butterflies, pollen
  // ===========================================================================
  const dust = [];

  const butterflies = [
    { ax: SPAWN_X - 56, ay: SPAWN_Y - 38, rx: 34, ry: 18, phase: 0.2, speed: 0.55, colors: ['#fbf6e4', '#d8cfae'] },
    { ax: SPAWN_X + 62, ay: SPAWN_Y + 18, rx: 30, ry: 16, phase: 1.7, speed: 0.48, colors: ['#f6e27a', '#d3b54a'] },
    { ax: SPAWN_X + 18, ay: SPAWN_Y - 62, rx: 42, ry: 20, phase: 3.1, speed: 0.60, colors: ['#c4e4f6', '#8fbcd4'] },
    { ax: SPAWN_X - 84, ay: SPAWN_Y + 44, rx: 36, ry: 18, phase: 4.4, speed: 0.52, colors: ['#f8cbaa', '#d59d7a'] },
    { ax: 200, ay: 160, rx: 40, ry: 20, phase: 2.2, speed: 0.50, colors: ['#e0d2f8', '#b3a0d8'] },
    { ax: 760, ay: 455, rx: 44, ry: 22, phase: 5.0, speed: 0.58, colors: ['#fbf6e4', '#d8cfae'] },
    { ax: 745, ay: 165, rx: 40, ry: 18, phase: 0.9, speed: 0.46, colors: ['#f6e27a', '#d3b54a'] },
    { ax: 205, ay: 470, rx: 38, ry: 20, phase: 3.8, speed: 0.54, colors: ['#c4e4f6', '#8fbcd4'] },
  ].map((b) => ({ ...b, x: b.ax, y: b.ay }));

  const pollen = [];
  for (let i = 0; i < 60; i++) {
    pollen.push({
      x: rnd(0, WORLD_W),
      y: rnd(0, WORLD_H),
      phase: rnd(0, Math.PI * 2),
      speed: rnd(0.3, 0.85),
      drift: rnd(4, 11),
    });
  }

  let elapsed = 0;

  function updateButterflies() {
    for (const b of butterflies) {
      b.x = b.ax + Math.sin(elapsed * b.speed + b.phase) * b.rx + Math.sin(elapsed * b.speed * 2.1 + b.phase * 2) * 4;
      b.y = b.ay + Math.cos(elapsed * b.speed * 0.8 + b.phase * 1.6) * b.ry + Math.sin(elapsed * 1.6 + b.phase) * 3;
    }
  }

  function updateDust(dt) {
    for (let i = dust.length - 1; i >= 0; i--) {
      const d = dust[i];
      d.life -= dt;
      if (d.life <= 0) {
        dust.splice(i, 1);
        continue;
      }
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= 1 - 1.5 * dt;
    }
  }

  function drawDust(camX, camY) {
    for (const d of dust) {
      const a = (d.life / d.max) * 0.46;
      ctx.fillStyle = `rgba(242, 233, 202, ${a.toFixed(3)})`;
      ctx.fillRect(Math.round(d.x - camX), Math.round(d.y - camY), 1, 1);
    }
  }

  function drawButterflies(camX, camY) {
    for (const b of butterflies) {
      const x = Math.round(b.x - camX);
      const y = Math.round(b.y - camY);
      if (x < -4 || x > VIEW_W + 4 || y < -4 || y > VIEW_H + 4) continue;
      const flap = Math.floor(elapsed * 9 + b.phase * 3) % 2;
      const [wing, accent] = b.colors;
      // body
      px(ctx, x, y, '#3a2b1e');
      if (flap === 0) {
        px(ctx, x - 2, y - 1, wing);
        px(ctx, x - 1, y - 1, wing);
        px(ctx, x + 1, y - 1, wing);
        px(ctx, x + 2, y - 1, wing);
        px(ctx, x - 1, y, accent);
        px(ctx, x + 1, y, accent);
      } else {
        px(ctx, x - 2, y - 2, wing);
        px(ctx, x - 1, y - 1, wing);
        px(ctx, x + 1, y - 1, wing);
        px(ctx, x + 2, y - 2, wing);
        px(ctx, x - 1, y, accent);
        px(ctx, x + 1, y, accent);
      }
    }
  }

  function drawPollen(camX, camY) {
    for (const p of pollen) {
      let x = (p.x + elapsed * p.speed * 6 + Math.sin(elapsed * p.speed + p.phase) * p.drift) % WORLD_W;
      if (x < 0) x += WORLD_W;
      const y = p.y + Math.cos(elapsed * p.speed * 0.8 + p.phase) * 4;
      if (x < camX - 1 || x > camX + VIEW_W || y < camY - 1 || y > camY + VIEW_H) continue;
      const a = Math.max(0.08, 0.27 + 0.25 * Math.sin(elapsed * p.speed * 2.2 + p.phase * 3));
      ctx.fillStyle = `rgba(255, 246, 205, ${a.toFixed(2)})`;
      ctx.fillRect(Math.round(x - camX), Math.round(y - camY), 1, 1);
    }
  }

  function pixelShadow(cx, cy, rx, ry, alpha) {
    // Crisp, pixel-stepped ellipse instead of an anti-aliased one.
    ctx.fillStyle = `rgba(16, 34, 14, ${alpha})`;
    const denom = ry + 0.35;
    for (let dy = -ry; dy <= ry; dy++) {
      const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy / denom) * (dy / denom))));
      if (half > 0) ctx.fillRect(cx - half, cy + dy, half * 2, 1);
    }
  }

  // ===========================================================================
  // 6. Input
  // ===========================================================================
  const keys = new Set();
  const touchDirs = new Set();

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
  };

  const hintEl = document.getElementById('hint');
  let hintHidden = false;
  function hideHint() {
    if (hintHidden) return;
    hintHidden = true;
    hintEl.classList.add('hide');
  }

  const coarse = window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  if (coarse) {
    hintEl.innerHTML = '<span>แตะปุ่มลูกศรเพื่อเดิน</span>';
  }

  window.addEventListener('keydown', (e) => {
    if (KEYMAP[e.code]) {
      e.preventDefault();
      keys.add(e.code);
    } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      keys.add(e.code);
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  window.addEventListener('blur', () => {
    keys.clear();
    touchDirs.clear();
    document.querySelectorAll('.tbtn.on').forEach((b) => b.classList.remove('on'));
  });

  document.querySelectorAll('.tbtn').forEach((btn) => {
    const dir = btn.dataset.dir;
    const press = (e) => {
      e.preventDefault();
      try { btn.setPointerCapture(e.pointerId); } catch (_) { /* older browsers */ }
      touchDirs.add(dir);
      btn.classList.add('on');
      hideHint();
    };
    const release = (e) => {
      if (e) e.preventDefault();
      touchDirs.delete(dir);
      btn.classList.remove('on');
    };
    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  });

  function readInput() {
    const has = (...codes) => codes.some((c) => keys.has(c));
    return {
      up: has('ArrowUp', 'KeyW') || touchDirs.has('up'),
      down: has('ArrowDown', 'KeyS') || touchDirs.has('down'),
      left: has('ArrowLeft', 'KeyA') || touchDirs.has('left'),
      right: has('ArrowRight', 'KeyD') || touchDirs.has('right'),
      run: has('ShiftLeft', 'ShiftRight'),
    };
  }

  // ===========================================================================
  // 7. Update
  // ===========================================================================
  function updateCamera(dt, snap) {
    const tx = clamp(player.x + 8 - VIEW_W / 2, 0, WORLD_W - VIEW_W);
    const ty = clamp(player.y + 10 - VIEW_H / 2, 0, WORLD_H - VIEW_H);
    if (snap) {
      cam.x = tx;
      cam.y = ty;
      return;
    }
    const k = 1 - Math.exp(-7.5 * dt);
    cam.x += (tx - cam.x) * k;
    cam.y += (ty - cam.y) * k;
  }

  function update(dt) {
    elapsed += dt;

    // ---- input & movement ---------------------------------------------------
    const input = readInput();
    let ix = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let iy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    const hasInput = ix !== 0 || iy !== 0;
    if (hasInput) {
      const len = Math.hypot(ix, iy);
      ix /= len;
      iy /= len;
      if (Math.abs(ix) >= Math.abs(iy)) player.dir = ix > 0 ? 'right' : 'left';
      else player.dir = iy > 0 ? 'down' : 'up';
    }

    const topSpeed = input.run ? RUN_SPEED : PLAYER_SPEED;
    const blend = 1 - Math.exp(-16 * dt);
    player.vx += (ix * topSpeed - player.vx) * blend;
    player.vy += (iy * topSpeed - player.vy) * blend;
    if (!hasInput && Math.abs(player.vx) < 1 && Math.abs(player.vy) < 1) {
      player.vx = 0;
      player.vy = 0;
    }

    const nx = player.x + player.vx * dt;
    if (!collidesAt(nx, player.y)) player.x = nx;
    else player.vx = 0;

    const ny = player.y + player.vy * dt;
    if (!collidesAt(player.x, ny)) player.y = ny;
    else player.vy = 0;

    const speedNow = Math.hypot(player.vx, player.vy);
    player.moving = speedNow > 7;
    if (player.moving) {
      player.walkClock += dt * (input.run ? 11.5 : 8.2);
      hideHint();

      // kick up little puffs of dust behind the boots
      player.dustClock -= dt;
      if (player.dustClock <= 0) {
        player.dustClock = input.run ? 0.11 : 0.16;
        const count = input.run ? 3 : 2;
        for (let i = 0; i < count; i++) {
          const life = rnd(0.28, 0.5);
          dust.push({
            x: player.x + 8 + rnd(-3, 3) - Math.sign(player.vx) * 1.5,
            y: player.y + 18 + rnd(-1, 1),
            vx: -player.vx * 0.12 + rnd(-5, 5),
            vy: rnd(-6, -1.5),
            life,
            max: life,
          });
        }
      }
    } else {
      player.walkClock = 0;
      player.dustClock = 0;
    }

    // ---- idle blink ---------------------------------------------------------
    if (player.blinking > 0) {
      player.blinking -= dt;
    } else {
      player.blinkTimer -= dt;
      if (player.blinkTimer <= 0) {
        player.blinking = 0.13;
        player.blinkTimer = rnd(2.4, 5.4);
      }
    }

    updateDust(dt);
    updateButterflies();
    updateCamera(dt, false);
  }

  // ===========================================================================
  // 8. Render
  // ===========================================================================
  const drawList = [];

  function inTreeView(t, camX, camY) {
    return t.x + 24 > camX && t.x - 24 < camX + VIEW_W && t.y + 6 > camY && t.y - 48 < camY + VIEW_H;
  }

  function inRockView(r, camX, camY) {
    return r.x + 10 > camX && r.x - 10 < camX + VIEW_W && r.y + 6 > camY && r.y - 12 < camY + VIEW_H;
  }

  function render() {
    const camX = Math.round(cam.x);
    const camY = Math.round(cam.y);
    ctx.imageSmoothingEnabled = false;

    // ground
    ctx.drawImage(ground, camX, camY, VIEW_W, VIEW_H, 0, 0, VIEW_W, VIEW_H);

    // ---- ground shadows (always beneath the sprites) ------------------------
    for (const t of trees) {
      if (inTreeView(t, camX, camY)) {
        pixelShadow(Math.round(t.x - camX + 2), Math.round(t.y - camY - 1), 11, 3, 0.2);
      }
    }
    for (const r of rocks) {
      if (inRockView(r, camX, camY)) {
        pixelShadow(Math.round(r.x - camX + 1), Math.round(r.y - camY - 1), r.big ? 6 : 4, 1, 0.22);
      }
    }
    const psx = Math.round(player.x - camX);
    const psy = Math.round(player.y - camY);
    pixelShadow(psx + 8, psy + 19, 5, 2, 0.26);

    // ---- dust ---------------------------------------------------------------
    drawDust(camX, camY);

    // ---- y-sorted sprites (trees, rocks, player) ----------------------------
    drawList.length = 0;
    for (const t of trees) {
      if (inTreeView(t, camX, camY)) drawList.push({ y: t.y, type: 0, ref: t });
    }
    for (const r of rocks) {
      if (inRockView(r, camX, camY)) drawList.push({ y: r.y, type: 1, ref: r });
    }
    drawList.push({ y: player.y + 19, type: 2, ref: null });
    drawList.sort((a, b) => a.y - b.y);

    for (const item of drawList) {
      if (item.type === 0) {
        const t = item.ref;
        ctx.drawImage(t.spr, Math.round(t.x - 20 - camX), Math.round(t.y - 46 - camY));
      } else if (item.type === 1) {
        const r = item.ref;
        ctx.drawImage(r.spr, Math.round(r.x - r.spr.width / 2 - camX), Math.round(r.y - r.spr.height - camY));
      } else {
        drawPlayerAt(psx, psy);
      }
    }

    // ---- air: butterflies & drifting pollen ---------------------------------
    drawButterflies(camX, camY);
    drawPollen(camX, camY);
  }

  // ===========================================================================
  // 9. Scaling, main loop & boot
  // ===========================================================================
  function resize() {
    const fit = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
    // Crisp whole-number scaling on roomy screens; fractional fit on phones.
    const scale = fit >= 3 ? Math.floor(fit) : Math.max(0.5, fit);
    canvas.style.width = `${Math.round(VIEW_W * scale)}px`;
    canvas.style.height = `${Math.round(VIEW_H * scale)}px`;
  }

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', resize);

  let last = performance.now();
  document.addEventListener('visibilitychange', () => {
    last = performance.now();
  });

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    update(dt);
    render();
    requestAnimationFrame(frame);
  }

  resize();
  updateCamera(0, true);
  setTimeout(hideHint, 11000);
  requestAnimationFrame(frame);
})();
