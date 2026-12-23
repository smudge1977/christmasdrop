(() => {
  const W = 960;
  const H = 600;
  const BEST_KEY = "christmasdrop_best_v1";
  const MAX_PRESENTS = 12;
  const MAX_LIVES = 3;

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const audio = new window.FestiveAudio();

  // HUD & UI elements
  const ui = {
    score: document.getElementById("hudScore"),
    best: document.getElementById("hudBest"),
    wave: document.getElementById("hudWave"),
    comboWrap: document.getElementById("hudComboWrap"),
    combo: document.getElementById("hudCombo"),
    sackWrap: document.getElementById("hudSackWrap"),
    sackFill: document.getElementById("sackFill"),
    sack: document.getElementById("hudSack"),
    sherryWrap: document.getElementById("hudSherryWrap"),
    sherryFill: document.getElementById("sherryFill"),
    pieWrap: document.getElementById("hudPieWrap"),
    pieFill: document.getElementById("pieFill"),
    wind: document.getElementById("hudWind"),
    lives: document.getElementById("hudLives"),
    btnMute: document.getElementById("btnMute"),
    btnPause: document.getElementById("btnPause"),
    btnStart: document.getElementById("btnStart"),
    btnResume: document.getElementById("btnResume"),
    btnRestartPause: document.getElementById("btnRestartPause"),
    btnRestart: document.getElementById("btnRestart"),
    btnTouchDrop: document.getElementById("btnTouchDrop"),
    overlayStart: document.getElementById("overlayStart"),
    overlayPause: document.getElementById("overlayPause"),
    overlayGameOver: document.getElementById("overlayGameOver"),
    gameOverBadge: document.getElementById("gameOverBadge"),
    gameOverQuip: document.getElementById("gameOverQuip"),
    statScore: document.getElementById("statScore"),
    statBest: document.getElementById("statBest"),
    statDelivered: document.getElementById("statDelivered"),
    statBanks: document.getElementById("statBanks"),
    statSherries: document.getElementById("statSherries"),
    statPies: document.getElementById("statPies"),
  };

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function choice(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function distSq(ax, ay, bx, by) {
    const dx = ax - bx;
    const dy = ay - by;
    return dx * dx + dy * dy;
  }

  function rectOverlap(a, b) {
    return (
      a.x < b.x + b.w &&
      a.x + a.w > b.x &&
      a.y < b.y + b.h &&
      a.y + a.h > b.y
    );
  }

  // Detect small phone screens (portrait or landscape) to reduce obstacles
  let smallPhone = false;
  function checkSmallPhone() {
    smallPhone = window.innerWidth <= 640 || window.innerHeight <= 500;
  }

  // DPR crisp scaling
  function setupCanvas() {
    checkSmallPhone();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  setupCanvas();
  window.addEventListener("resize", setupCanvas);

  // Background stars & snowflakes (persistent across states)
  const stars = Array.from({ length: 72 }, () => ({
    x: rand(0, W),
    y: rand(0, H * 0.65),
    r: rand(0.8, 2.2),
    twinkle: rand(0, Math.PI * 2),
    speed: rand(1.1, 3.0),
  }));

  const snow = Array.from({ length: 70 }, () => ({
    x: rand(0, W),
    y: rand(0, H),
    r: rand(1.2, 3.4),
    vy: rand(24, 72),
    vx: rand(-12, 12),
    alpha: rand(0.35, 0.9),
    layer: Math.random() < 0.4 ? 0.6 : 1,
  }));

  const giftPalettes = [
    { box: "#e11d48", ribbon: "#fde047" },
    { box: "#10b981", ribbon: "#fef3c7" },
    { box: "#3b82f6", ribbon: "#f472b6" },
    { box: "#a855f7", ribbon: "#facc15" },
    { box: "#f97316", ribbon: "#ffffff" },
  ];

  // Input state
  const keys = new Set();
  const pointer = { active: false, x: W / 2, y: 135 };

  // Game state
  let mode = "title"; // title | playing | paused | gameover
  let lastTime = 0;
  let elapsed = 0;
  let bestScore = Number(localStorage.getItem(BEST_KEY) || 0) || 0;

  let state = createFreshState();

  function createFreshState() {
    return {
      score: 0,
      wave: 1,
      waveDeliveries: 0,
      waveGoal: 8,
      lives: MAX_LIVES,
      combo: 0,
      maxCombo: 0,
      delivered: 0,
      bankShots: 0,
      bonks: 0,
      scorched: 0,
      sherries: 0,
      pies: 0,
      emptyWarnTimer: 0,

      // Meters (0..100)
      sherry: 0,
      pie: 0,
      hiccupTimer: 1.5,
      invertTimer: 0,
      glareTimer: 0,
      goldenSackTimer: 0,
      waveBannerTimer: 2.0,
      shake: 0,

      // Wind
      wind: 0,
      windTarget: 0,
      windTimer: 7,

      // Sleigh
      sleigh: {
        x: W * 0.5,
        y: 132,
        vx: 0,
        vy: 0,
        facing: 1,
        tilt: 0,
        presents: MAX_PRESENTS,
        dropCooldown: 0,
        invuln: 0,
      },

      // Entities
      presents: [],
      houses: [],
      nextHouseX: 0,
      formation: {
        dir: 1,
        speed: 44,
        baseY: 268,
        bobPhase: 0,
        units: [],
        fireTimer: 2.5,
      },
      hazards: [],     // upward snowballs / carrots
      rogues: [],      // dashers, sleepy, rudolph, tangled
      treats: [],      // rising sherry, pie, tea
      elfSleigh: null, // cargo flyby
      crates: [],      // parachute restock sacks
      particles: [],
      popups: [],
      rings: [],

      // Timers
      elfTimer: 5.5,
      rogueTimer: smallPhone ? 5.2 : 3.4,
      rudolphTimer: smallPhone ? 18 : 12,
      scrollSpeed: smallPhone ? 54 : 68,
      scrollOffset: 0,
      smokeTimer: 0,
    };
  }

  function populateInitialHouses() {
    state.houses = [];
    let x = -40;
    while (x < W + 240) {
      x = spawnHouse(x);
    }
    state.nextHouseX = x;
  }

  function spawnHouse(startX) {
    const w = rand(96, 152);
    const h = rand(86, 136);
    const gap = rand(18, 42);
    const style = Math.floor(Math.random() * 3); // 0 cottage, 1 tall, 2 chalet
    const roofColors = ["#1e293b", "#273552", "#2f2447", "#1f3338"];
    const wallColors = ["#283454", "#3b2c42", "#2d3b4e", "#3d2e32"];

    const wave = state.wave;
    const roll = Math.random();
    let chimneyType = "normal";
    const fireMinWave = smallPhone ? 3 : 2;
    const fireChance = smallPhone
      ? Math.min(0.16, 0.08 + wave * 0.02)
      : Math.min(0.28, 0.12 + wave * 0.03);
    if (wave >= fireMinWave && roll < fireChance) {
      chimneyType = "fire";
    } else if (roll > 0.8) {
      chimneyType = "golden";
    }

    const chimneyW = chimneyType === "golden" ? 36 : 32;
    const chimneyH = rand(26, 40);
    const chimneyOffsetX = rand(18, Math.max(20, w - chimneyW - 18));

    // Decide if this house sends up a festive treat!
    let treatKind = null;
    if (chimneyType !== "fire") {
      const tRoll = Math.random();
      if (tRoll < 0.24) treatKind = "sherry";
      else if (tRoll < 0.45) treatKind = "pie";
      else if (tRoll < 0.56 && (state.sherry > 25 || state.pie > 25)) treatKind = "tea";
    }

    const windows = [];
    const cols = Math.max(2, Math.floor((w - 22) / 28));
    const rows = h > 110 ? 2 : 1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        windows.push({
          rx: 16 + c * ((w - 32) / Math.max(1, cols - 0.3)),
          ry: 24 + r * 34,
          lit: Math.random() < 0.72,
          warm: Math.random() < 0.75,
        });
      }
    }

    const house = {
      x: startX,
      w,
      h,
      style,
      roofColor: choice(roofColors),
      wallColor: choice(wallColors),
      chimney: {
        rx: chimneyOffsetX,
        w: chimneyW,
        h: chimneyH,
        type: chimneyType,
        delivered: false,
        glow: 0,
      },
      treatKind,
      treatSpawned: false,
      windows,
      hasLights: Math.random() < 0.65,
      smokeAcc: rand(0, 0.4),
    };
    state.houses.push(house);
    return startX + w + gap;
  }

  function spawnFormation() {
    const wave = state.wave;
    const cols = smallPhone
      ? Math.min(5, 3 + Math.floor((wave + 1) / 3))
      : Math.min(7, 4 + Math.floor((wave + 1) / 2));
    const rows = wave >= (smallPhone ? 5 : 3) ? 2 : 1;
    const units = [];
    const spacingX = Math.min(126, (W - 220) / Math.max(1, cols - 1));
    const startX = (W - spacingX * (cols - 1)) / 2;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const isLights = wave >= 2 && (r + c + wave) % 4 === 0;
        units.push({
          ox: startX + c * spacingX - W / 2,
          oy: r * 58,
          x: startX + c * spacingX,
          y: 268 + r * 58,
          w: 48,
          h: 34,
          row: r,
          col: c,
          lights: isLights,
          bonkFlash: 0,
          bobOffset: c * 0.7 + r * 1.4,
          dir: 1,
          antlerShake: 0,
        });
      }
    }
    state.formation = {
      offsetX: 0,
      dir: Math.random() < 0.5 ? 1 : -1,
      speed: smallPhone ? 32 + wave * 8 : 42 + wave * 12,
      baseY: rows > 1 ? 256 : 272,
      bobPhase: 0,
      units,
      fireTimer: smallPhone
        ? Math.max(1.8, 3.6 - wave * 0.2)
        : Math.max(1.2, 2.8 - wave * 0.25),
    };
  }

  function startGame() {
    audio.ensure();
    audio.start();
    state = createFreshState();
    populateInitialHouses();
    spawnFormation();
    mode = "playing";
    ui.overlayStart.hidden = true;
    ui.overlayPause.hidden = true;
    ui.overlayGameOver.hidden = true;
    syncHUD();
  }

  function togglePause() {
    if (mode === "playing") {
      mode = "paused";
      ui.overlayPause.hidden = false;
    } else if (mode === "paused") {
      mode = "playing";
      ui.overlayPause.hidden = true;
      lastTime = performance.now();
    }
  }

  function triggerGameOver() {
    mode = "gameover";
    audio.gameOver();
    if (state.score > bestScore) {
      bestScore = Math.floor(state.score);
      localStorage.setItem(BEST_KEY, String(bestScore));
    }

    // Choose a funny quip based on run highlights
    let badge = "ROOFTOP EMERGENCY";
    let quip = "Santa parked the sleigh squarely in a snowbank.";
    if (state.score >= bestScore && state.score > 400) {
      badge = "NEW NORTH POLE RECORD";
      quip = "Even Mrs. Claus is speechless. Brilliant flying!";
    } else if (state.sherries >= 4) {
      badge = "FESTIVELY WOBBLY";
      quip = "Four+ sherries later, the chimneys started dodging you.";
    } else if (state.pies >= 4) {
      badge = "TOO MANY MINCE PIES";
      quip = "The sleigh runners filed a formal weight complaint.";
    } else if (state.bankShots >= 2) {
      badge = "ANTLER TRICK-SHOT PRO";
      quip = "Those reindeer antlers were basically a pinball machine.";
    } else if (state.scorched >= 2) {
      badge = "EXTRA CRISPY";
      quip = "Half the town got pre-toasted charcoal this year.";
    }

    ui.gameOverBadge.textContent = badge;
    ui.gameOverQuip.textContent = quip;
    ui.statScore.textContent = Math.floor(state.score).toLocaleString();
    ui.statBest.textContent = bestScore.toLocaleString();
    ui.statDelivered.textContent = String(state.delivered);
    ui.statBanks.textContent = String(state.bankShots);
    ui.statSherries.textContent = String(state.sherries);
    ui.statPies.textContent = String(state.pies);
    ui.overlayGameOver.hidden = false;
    syncHUD();
  }

  function addPopup(x, y, text, color = "#fde047", scale = 1, vy = -44, life = 1.05) {
    state.popups.push({ x, y, text, color, scale, vy, life, maxLife: life });
  }

  function addBurst(x, y, count, color, speedMin = 40, speedMax = 140, gravity = 120, size = 3.5) {
    for (let i = 0; i < count; i++) {
      const ang = rand(0, Math.PI * 2);
      const spd = rand(speedMin, speedMax);
      state.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 30,
        size: rand(size * 0.6, size * 1.35),
        color,
        gravity,
        life: rand(0.4, 0.9),
        maxLife: 0.9,
      });
    }
  }

  function addRing(x, y, maxR, color, lineWidth = 4) {
    state.rings.push({ x, y, r: 8, maxR, color, lineWidth, life: 0.55, maxLife: 0.55 });
  }

  function dropPresent() {
    if (mode !== "playing") return;
    const s = state.sleigh;
    if (s.dropCooldown > 0) return;

    const bottomless = state.goldenSackTimer > 0;
    if (!bottomless && s.presents <= 0) {
      audio.empty();
      s.dropCooldown = 0.25;
      if (state.emptyWarnTimer <= 0) {
        addPopup(s.x, s.y - 30, "EMPTY SACK!", "#fca5a5", 1.05);
        state.emptyWarnTimer = 0.9;
      }
      addBurst(s.x, s.y + 12, 6, "#cbd5e1", 20, 60, 20, 2.5);
      // Expedite an elf drop!
      state.elfTimer = Math.min(state.elfTimer, 1.1);
      return;
    }

    if (!bottomless) {
      s.presents -= 1;
    }
    s.dropCooldown = bottomless ? 0.14 : 0.22;

    const pal = choice(giftPalettes);
    const pieHeavy = state.pie / 100;
    state.presents.push({
      x: s.x,
      y: s.y + 20,
      vx: s.vx * 0.24,
      vy: 75 + pieHeavy * 95,
      w: 22,
      h: 22,
      rot: rand(-0.2, 0.2),
      vrot: rand(-1.5, 1.5),
      boxColor: pal.box,
      ribbonColor: pal.ribbon,
      heavy: pieHeavy > 0.4,
      bounced: false,
      bounceCooldown: 0,
      scorched: false,
      life: 4.5,
    });
    audio.drop();
    addBurst(s.x, s.y + 18, 4, "#fef08a", 25, 65, 30, 2);
    syncHUD();
  }

  function damageSleigh(reason = "REINDEER!") {
    const s = state.sleigh;
    if (s.invuln > 0 || mode !== "playing") return;
    state.lives -= 1;
    state.combo = 0;
    s.invuln = 1.9;
    state.shake = 12;
    audio.hit();
    addBurst(s.x, s.y, 18, "#fb7185", 60, 190, 160, 4);
    addRing(s.x, s.y, 68, "rgba(251, 113, 133, 0.85)", 5);
    addPopup(s.x, s.y - 28, reason, "#fda4af", 1.25);

    if (state.lives <= 0) {
      triggerGameOver();
    }
    syncHUD();
  }

  function advanceWave() {
    state.wave += 1;
    state.waveDeliveries = 0;
    state.waveGoal = 8 + (state.wave - 1) * 3;
    state.scrollSpeed = smallPhone
      ? Math.min(104, 54 + (state.wave - 1) * 8)
      : Math.min(132, 68 + (state.wave - 1) * 11);
    state.waveBannerTimer = 2.6;
    if (state.wave % 2 === 1 && state.lives < MAX_LIVES) {
      state.lives += 1;
      addPopup(W / 2, 120, "+1 HEART!", "#fb7185", 1.2);
    }
    // Restock bonus at wave transition
    state.sleigh.presents = Math.min(MAX_PRESENTS, state.sleigh.presents + 4);
    spawnFormation();
    audio.wave();
    addPopup(W / 2, 165, `WAVE ${state.wave}!`, "#fde047", 1.65, -24, 1.5);
  }

  function spawnElfFlyby() {
    const fromLeft = Math.random() < 0.5;
    const isGolden = Math.random() < 0.22 || (state.wave >= 2 && Math.random() < 0.14);
    state.elfSleigh = {
      x: fromLeft ? -90 : W + 90,
      y: rand(64, 82),
      vx: fromLeft ? 190 : -190,
      dir: fromLeft ? 1 : -1,
      dropped: false,
      dropX: rand(190, W - 190),
      golden: isGolden,
    };
  }

  function spawnRogueReindeer() {
    const wave = state.wave;
    const fromLeft = Math.random() < 0.5;
    const roll = Math.random();
    let kind = "dasher";
    if (roll < 0.34) kind = "sleepy";
    else if (wave >= 2 && roll < 0.62) kind = "tangled";
    else kind = "dasher";

    if (kind === "dasher") {
      const y = rand(104, 212);
      state.rogues.push({
        kind: "dasher",
        x: fromLeft ? -54 : W + 54,
        y,
        vx: (fromLeft ? 1 : -1) * (220 + wave * 24),
        vy: 0,
        dir: fromLeft ? 1 : -1,
        w: 52,
        h: 32,
        telegraph: 0.9,
        phase: 0,
      });
      audio.warn();
    } else if (kind === "sleepy") {
      const y = rand(108, 224);
      state.rogues.push({
        kind: "sleepy",
        x: fromLeft ? -48 : W + 48,
        y,
        vx: (fromLeft ? 1 : -1) * rand(72, 108),
        vy: 0,
        baseY: y,
        dir: fromLeft ? 1 : -1,
        w: 48,
        h: 34,
        telegraph: 0,
        phase: rand(0, Math.PI * 2),
        zzzTimer: 0.3,
      });
    } else {
      const y = rand(120, 210);
      state.rogues.push({
        kind: "tangled",
        x: fromLeft ? -62 : W + 62,
        y,
        vx: (fromLeft ? 1 : -1) * rand(105, 145),
        vy: 0,
        dir: fromLeft ? 1 : -1,
        w: 62,
        h: 40,
        telegraph: 0,
        phase: 0,
        spin: 0,
      });
    }
  }

  function spawnRudolphGlare() {
    const fromLeft = Math.random() < 0.5;
    state.rogues.push({
      kind: "rudolph",
      x: fromLeft ? -56 : W + 56,
      y: rand(125, 200),
      vx: (fromLeft ? 1 : -1) * 185,
      vy: 0,
      dir: fromLeft ? 1 : -1,
      w: 50,
      h: 34,
      telegraph: 0.5,
      flashed: false,
      phase: 0,
    });
    audio.warn();
  }

  function update(dt) {
    elapsed += dt;

    // Gentle snow always runs (even on title screen)
    const windNow = mode === "playing" ? state.wind : 12 * Math.sin(elapsed * 0.25);
    for (const f of snow) {
      f.y += f.vy * f.layer * dt;
      f.x += (f.vx + windNow * 0.7) * f.layer * dt;
      if (f.y > H + 6) {
        f.y = -6;
        f.x = rand(-20, W + 20);
      }
      if (f.x > W + 20) f.x = -20;
      if (f.x < -20) f.x = W + 20;
    }

    if (mode === "title") {
      state.scrollOffset = (state.scrollOffset + 32 * dt) % W;
      updateHouses(dt, 38);
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const pt = state.particles[i];
        pt.life -= dt;
        pt.vy += pt.gravity * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        if (pt.life <= 0) state.particles.splice(i, 1);
      }
      state.sleigh.x = W * 0.5 + Math.sin(elapsed * 0.75) * 210;
      state.sleigh.y = 148 + Math.sin(elapsed * 1.9) * 16;
      state.sleigh.facing = Math.cos(elapsed * 0.75) >= 0 ? 1 : -1;
      state.sleigh.tilt = Math.cos(elapsed * 1.2) * 0.08;
      return;
    }

    if (mode !== "playing") return;

    // Decay timers
    if (state.shake > 0) state.shake = Math.max(0, state.shake - 30 * dt);
    if (state.waveBannerTimer > 0) state.waveBannerTimer = Math.max(0, state.waveBannerTimer - dt);
    if (state.emptyWarnTimer > 0) state.emptyWarnTimer = Math.max(0, state.emptyWarnTimer - dt);
    if (state.goldenSackTimer > 0) state.goldenSackTimer = Math.max(0, state.goldenSackTimer - dt);
    if (state.invertTimer > 0) state.invertTimer = Math.max(0, state.invertTimer - dt);
    if (state.glareTimer > 0) state.glareTimer = Math.max(0, state.glareTimer - dt);
    if (state.sherry > 0) state.sherry = Math.max(0, state.sherry - 4.1 * dt);
    if (state.pie > 0) state.pie = Math.max(0, state.pie - 3.8 * dt);

    // Wind changes
    state.windTimer -= dt;
    if (state.windTimer <= 0) {
      if (state.wave === 1) {
        state.windTarget = rand(-18, 18);
      } else {
        const mag = Math.min(82, 24 + state.wave * 13);
        state.windTarget = Math.random() < 0.25 ? 0 : rand(-mag, mag);
      }
      state.windTimer = rand(6.5, 11);
    }
    state.wind += (state.windTarget - state.wind) * Math.min(1, dt * 1.2);

    // Sleigh physics with Sherry wobble & Mince Pie heaviness
    const s = state.sleigh;
    if (s.dropCooldown > 0) s.dropCooldown = Math.max(0, s.dropCooldown - dt);
    if (s.invuln > 0) s.invuln = Math.max(0, s.invuln - dt);

    let ix = 0;
    let iy = 0;
    if (keys.has("ArrowLeft") || keys.has("KeyA")) ix -= 1;
    if (keys.has("ArrowRight") || keys.has("KeyD")) ix += 1;
    if (keys.has("ArrowUp") || keys.has("KeyW")) iy -= 1;
    if (keys.has("ArrowDown") || keys.has("KeyS")) iy += 1;

    // Invert left/right when completely blotto from sherry
    if (state.invertTimer > 0) {
      ix = -ix;
    }

    // Pointer steering if no keyboard arrow held
    if (ix === 0 && iy === 0 && pointer.active) {
      const dx = pointer.x - s.x;
      const dy = pointer.y - s.y;
      if (Math.abs(dx) > 6) ix = clamp(dx / 80, -1, 1);
      if (Math.abs(dy) > 6) iy = clamp(dy / 70, -1, 1);
    }

    const pieFactor = state.pie / 100;
    const sherryFactor = state.sherry / 100;
    const maxSpeedX = 370 * (1 - pieFactor * 0.3);
    const maxSpeedY = 275 * (1 - pieFactor * 0.2);

    // Tipsy sway
    const wobbleX = sherryFactor > 0.3 ? Math.sin(elapsed * 4.4) * (sherryFactor * 110) : 0;
    const wobbleY = sherryFactor > 0.3 ? Math.cos(elapsed * 3.1) * (sherryFactor * 42) : 0;

    // Pie belly gently sags Santa lower
    const sagPull = pieFactor * 52;

    const targetVx = ix * maxSpeedX + wobbleX;
    const targetVy = iy * maxSpeedY + wobbleY + (iy === 0 ? sagPull * 0.45 : 0);

    s.vx += (targetVx - s.vx) * Math.min(1, dt * 8.5);
    s.vy += (targetVy - s.vy) * Math.min(1, dt * 8.5);

    s.x = clamp(s.x + s.vx * dt, 58, W - 58);
    const minY = 58 + pieFactor * 22;
    const maxY = H - 56;
    s.y = clamp(s.y + s.vy * dt, minY, maxY);

    if (Math.abs(ix) > 0.15) s.facing = ix > 0 ? 1 : -1;
    s.tilt = clamp(s.vx / 900, -0.26, 0.26) + (sherryFactor > 0.35 ? Math.sin(elapsed * 5.2) * sherryFactor * 0.16 : 0);

    // Sherry hiccups
    if (sherryFactor > 0.38) {
      state.hiccupTimer -= dt;
      if (state.hiccupTimer <= 0) {
        s.vy -= 120 * sherryFactor;
        audio.hiccup();
        addPopup(s.x + s.facing * 24, s.y - 26, "HIC!", "#fdba74", 0.9, -36, 0.7);
        addBurst(s.x + s.facing * 18, s.y - 8, 4, "#fde68a", 20, 50, -30, 3);
        state.hiccupTimer = rand(1.9, 3.6);
      }
    }

    // Golden sack sparkles
    if (state.goldenSackTimer > 0 && Math.random() < 0.45) {
      addBurst(s.x + rand(-24, 24), s.y + rand(-8, 12), 1, "#fde047", 10, 30, 40, 2.5);
    }

    // Update houses & chimneys
    updateHouses(dt, state.scrollSpeed);

    // Elf cargo flyby & restock drops
    const lowPresents = s.presents <= 3 && state.goldenSackTimer <= 0;
    state.elfTimer -= dt;
    if (!state.elfSleigh && state.elfTimer <= 0) {
      spawnElfFlyby();
      state.elfTimer = lowPresents ? rand(2.6, 4.0) : rand(6.2, 9.2);
    }

    if (state.elfSleigh) {
      const elf = state.elfSleigh;
      elf.x += elf.vx * dt;
      if (!elf.dropped && ((elf.dir === 1 && elf.x >= elf.dropX) || (elf.dir === -1 && elf.x <= elf.dropX))) {
        elf.dropped = true;
        state.crates.push({
          x: elf.x,
          y: elf.y + 18,
          vy: 56,
          swayPhase: rand(0, Math.PI * 2),
          golden: elf.golden,
          w: 30,
          h: 30,
        });
      }
      if (elf.x < -140 || elf.x > W + 140) {
        state.elfSleigh = null;
      }
    }

    // Update parachute restock crates
    for (let i = state.crates.length - 1; i >= 0; i--) {
      const c = state.crates[i];
      c.swayPhase += dt * 2.8;
      c.x += (Math.sin(c.swayPhase) * 24 + state.wind * 0.55) * dt;
      c.y += c.vy * dt;

      if (distSq(c.x, c.y, s.x, s.y) < 52 * 52) {
        if (c.golden) {
          state.goldenSackTimer = 6.5;
          s.presents = MAX_PRESENTS;
          state.score += 150;
          addPopup(c.x, c.y - 16, "GOLDEN SACK! ∞", "#fde047", 1.25);
          addBurst(c.x, c.y, 18, "#fde047", 50, 160, 80, 3.8);
          audio.restock(true);
        } else {
          const added = Math.min(6, MAX_PRESENTS - s.presents);
          s.presents = Math.min(MAX_PRESENTS, s.presents + 6);
          state.score += 60;
          addPopup(c.x, c.y - 16, added > 0 ? `RESTOCK +${added}` : "SACK FULL! +60", "#6ee7b7", 1.1);
          addBurst(c.x, c.y, 12, "#6ee7b7", 40, 120, 90, 3.2);
          audio.restock(false);
        }
        state.crates.splice(i, 1);
        syncHUD();
        continue;
      }

      if (c.y > H + 40) {
        state.crates.splice(i, 1);
      }
    }

    // Update formation reindeer (Space Invaders sweep!)
    const f = state.formation;
    f.bobPhase += dt * 2.1;
    let hitEdge = false;
    f.offsetX += f.dir * f.speed * dt;
    for (const u of f.units) {
      u.x = W / 2 + u.ox + f.offsetX;
      u.y = f.baseY + u.oy + Math.sin(f.bobPhase + u.bobOffset) * 11;
      u.dir = f.dir;
      if (u.bonkFlash > 0) u.bonkFlash = Math.max(0, u.bonkFlash - dt);
      if (u.antlerShake > 0) u.antlerShake = Math.max(0, u.antlerShake - dt * 4);
      if (u.x < 56 || u.x > W - 56) hitEdge = true;

      // Sleigh collision with formation reindeer (if pie belly drops too low!)
      if (Math.abs(u.x - s.x) < 42 && Math.abs(u.y - s.y) < 28) {
        damageSleigh(u.lights ? "ZAPPED!" : "ANTLER CRASH!");
      }
    }
    if (hitEdge) {
      f.dir = -f.dir;
      f.offsetX += f.dir * f.speed * dt * 2;
    }

    // Formation lobs upward snowballs / carrots
    f.fireTimer -= dt;
    if (f.fireTimer <= 0 && f.units.length > 0) {
      const shooter = choice(f.units);
      state.hazards.push({
        kind: Math.random() < 0.45 ? "carrot" : "snowball",
        x: shooter.x,
        y: shooter.y - 16,
        vx: clamp((s.x - shooter.x) * 0.22, -75, 75),
        vy: smallPhone ? -(125 + state.wave * 12) : -(165 + state.wave * 18),
        rot: rand(0, Math.PI * 2),
        r: 9,
      });
      shooter.bonkFlash = 0.22;
      f.fireTimer = smallPhone
        ? Math.max(1.7, rand(3.0, 4.6) - state.wave * 0.18)
        : Math.max(0.95, rand(1.9, 3.2) - state.wave * 0.22);
    }

    // Update upward hazards
    for (let i = state.hazards.length - 1; i >= 0; i--) {
      const h = state.hazards[i];
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      h.rot += dt * 7;

      if (distSq(h.x, h.y, s.x, s.y) < 30 * 30) {
        damageSleigh(h.kind === "carrot" ? "CARROT HIT!" : "SNOWBALL!");
        state.hazards.splice(i, 1);
        continue;
      }
      if (h.y < -30 || h.x < -30 || h.x > W + 30) {
        state.hazards.splice(i, 1);
      }
    }

    // Rogue flight-lane reindeer
    state.rogueTimer -= dt;
    if (state.rogueTimer <= 0) {
      spawnRogueReindeer();
      state.rogueTimer = smallPhone
        ? Math.max(3.6, rand(5.6, 8.2) - state.wave * 0.25)
        : Math.max(2.0, rand(3.6, 6.0) - state.wave * 0.3);
    }
    state.rudolphTimer -= dt;
    if (state.wave >= 2 && state.rudolphTimer <= 0) {
      spawnRudolphGlare();
      state.rudolphTimer = smallPhone
        ? Math.max(15, rand(20, 28) - state.wave * 0.6)
        : Math.max(10, rand(14, 21) - state.wave * 0.8);
    }

    for (let i = state.rogues.length - 1; i >= 0; i--) {
      const r = state.rogues[i];
      if (r.telegraph > 0) {
        r.telegraph -= dt;
        continue;
      }
      r.phase += dt * 3.6;
      r.x += r.vx * dt;
      if (r.kind === "sleepy") {
        r.y = r.baseY + Math.sin(r.phase * 0.8) * 24;
        r.zzzTimer -= dt;
        if (r.zzzTimer <= 0) {
          addPopup(r.x, r.y - 22, "Z", "#bae6fd", 0.72, -26, 0.8);
          r.zzzTimer = 0.7;
        }
      } else if (r.kind === "tangled") {
        r.spin += dt * 5.2;
        r.y += Math.sin(r.phase) * 28 * dt;
      } else if (r.kind === "rudolph") {
        if (!r.flashed && r.x > 160 && r.x < W - 160) {
          r.flashed = true;
          state.glareTimer = 1.65;
          addPopup(r.x, r.y - 28, "DAZZLED!", "#fca5a5", 1.15);
          addRing(r.x, r.y, 120, "rgba(239, 68, 68, 0.7)", 6);
        }
      }

      if (Math.abs(r.x - s.x) < (r.w * 0.5 + 24) && Math.abs(r.y - s.y) < (r.h * 0.5 + 16)) {
        const msg = r.kind === "dasher" ? "DASHED!" : r.kind === "tangled" ? "TANGLED!" : r.kind === "rudolph" ? "BOOPED!" : "SLEEPY BUMP!";
        damageSleigh(msg);
      }

      if (r.x < -110 || r.x > W + 110) {
        state.rogues.splice(i, 1);
      }
    }

    // Update rising chimney treats (Sherry, Mince Pie, Tea/Milk)
    for (let i = state.treats.length - 1; i >= 0; i--) {
      const t = state.treats[i];
      t.phase += dt * 3.1;
      t.x += (-state.scrollSpeed * 0.25 + Math.sin(t.phase) * 28) * dt;
      t.y += t.vy * dt;

      if (distSq(t.x, t.y, s.x, s.y) < 38 * 38) {
        if (t.kind === "sherry") {
          state.sherry = clamp(state.sherry + 29, 0, 100);
          state.sherries += 1;
          state.score += 120;
          audio.sherry();
          addBurst(t.x, t.y, 10, "#fb923c", 35, 110, 60, 3);
          if (state.sherry >= 92) {
            state.invertTimer = 3.0;
            state.shake = 7;
            addPopup(t.x, t.y - 18, "BLOTTO! 2× PTS!", "#fb923c", 1.25);
          } else if (state.sherry >= 60) {
            addPopup(t.x, t.y - 18, "TIPSY! 2× PTS", "#fdba74", 1.15);
          } else {
            addPopup(t.x, t.y - 18, "SHERRY! +120", "#fed7aa", 1.05);
          }
        } else if (t.kind === "pie") {
          state.pie = clamp(state.pie + 32, 0, 100);
          state.pies += 1;
          state.score += 100;
          if (state.pie >= 96) {
            // Hilarious belch blast scatters nearby hazards & stuns rogues!
            state.pie = 62;
            state.shake = 10;
            audio.belch();
            addRing(s.x, s.y, 175, "rgba(253, 224, 71, 0.85)", 7);
            addPopup(s.x, s.y - 34, "BURRRP! CLEAR!", "#fde047", 1.35);
            state.hazards = state.hazards.filter((h) => distSq(h.x, h.y, s.x, s.y) > 175 * 175);
            addBurst(s.x, s.y + 6, 16, "#eab308", 50, 160, 80, 4);
          } else {
            audio.pie();
            addPopup(t.x, t.y - 18, "MINCE PIE! +100", "#fde047", 1.05);
            addBurst(t.x, t.y, 10, "#facc15", 35, 110, 120, 3);
          }
        } else {
          // Tea / Milk sobers up!
          state.sherry = Math.max(0, state.sherry - 55);
          state.pie = Math.max(0, state.pie - 42);
          state.invertTimer = 0;
          state.score += 75;
          audio.tea();
          addPopup(t.x, t.y - 18, "REFRESHED! +75", "#bae6fd", 1.1);
          addBurst(t.x, t.y, 12, "#e0f2fe", 40, 110, 40, 3);
        }
        state.treats.splice(i, 1);
        syncHUD();
        continue;
      }

      if (t.y < -30 || t.x < -50) {
        state.treats.splice(i, 1);
      }
    }

    // Update falling presents
    for (let i = state.presents.length - 1; i >= 0; i--) {
      const p = state.presents[i];
      p.life -= dt;
      if (p.bounceCooldown > 0) p.bounceCooldown -= dt;

      const windMul = p.heavy ? 0.35 : 0.95;
      p.vx += state.wind * windMul * dt;
      p.vy += (p.heavy ? 480 : 350) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;

      // Check bounce off formation reindeer antlers!
      if (p.bounceCooldown <= 0 && !p.scorched) {
        for (const u of f.units) {
          if (Math.abs(p.x - u.x) < 30 && Math.abs(p.y - u.y) < 22) {
            p.vx = (p.x < u.x ? -1 : 1) * rand(120, 195);
            p.vy = -rand(110, 175);
            p.vrot = (p.vx > 0 ? 1 : -1) * 9;
            p.bounced = true;
            p.bounceCooldown = 0.25;
            u.bonkFlash = 0.35;
            u.antlerShake = 1.0;
            state.bonks += 1;
            audio.bonk();
            addPopup(u.x, u.y - 24, "BONK!", "#fef08a", 0.95);
            addBurst(p.x, p.y, 7, "#fef08a", 40, 110, 120, 3);
            break;
          }
        }
      }

      // Check chimney landings
      let removed = false;
      for (const h of state.houses) {
        const cx = h.x + h.chimney.rx;
        const cy = H - 24 - h.h - h.chimney.h;
        const chRect = { x: cx - 10, y: cy - 6, w: h.chimney.w + 20, h: Math.max(28, h.chimney.h + 10) };
        const pRect = { x: p.x - 10, y: p.y - 10, w: 20, h: 20 };

        if (p.vy > 0 && rectOverlap(pRect, chRect)) {
          if (h.chimney.type === "fire") {
            p.scorched = true;
            state.scorched += 1;
            state.combo = 0;
            audio.scorch();
            addBurst(cx + h.chimney.w / 2, cy, 16, "#475569", 40, 130, 80, 4.5);
            addBurst(cx + h.chimney.w / 2, cy, 8, "#f97316", 40, 120, 90, 3.5);
            addPopup(cx + h.chimney.w / 2, cy - 16, "SCORCHED!", "#fb923c", 1.15);
            removed = true;
            break;
          }

          if (!h.chimney.delivered) {
            h.chimney.delivered = true;
            h.chimney.glow = 1.0;
            state.combo += 1;
            state.maxCombo = Math.max(state.maxCombo, state.combo);
            state.delivered += 1;
            state.waveDeliveries += 1;

            const tipsyMult = state.sherry >= 60 ? 2 : 1;
            const comboMult = Math.min(4, 1 + Math.floor((state.combo - 1) / 2) * 0.5);
            let pts = h.chimney.type === "golden" ? 250 : 100;
            if (p.bounced) {
              pts = 300;
              state.bankShots += 1;
              audio.bankShot();
              addPopup(cx + h.chimney.w / 2, cy - 28, `BANK SHOT! +${Math.round(pts * tipsyMult)}`, "#67e8f9", 1.3);
              addBurst(cx + h.chimney.w / 2, cy, 22, "#67e8f9", 60, 190, 120, 4);
              state.shake = 6;
            } else {
              audio.deliver(state.combo, h.chimney.type === "golden");
              const total = Math.round(pts * comboMult * tipsyMult);
              addPopup(
                cx + h.chimney.w / 2,
                cy - 20,
                `${h.chimney.type === "golden" ? "GOLDEN! " : ""}+${total}${tipsyMult > 1 ? " (2×)" : ""}`,
                h.chimney.type === "golden" ? "#fde047" : "#86efac",
                h.chimney.type === "golden" ? 1.25 : 1.08
              );
              addBurst(cx + h.chimney.w / 2, cy, 14, h.chimney.type === "golden" ? "#fde047" : "#86efac", 45, 140, 110, 3.6);
            }
            state.score += Math.round(pts * comboMult * tipsyMult);

            // Good list combo restock!
            if (state.combo > 0 && state.combo % 5 === 0) {
              state.sleigh.presents = Math.min(MAX_PRESENTS, state.sleigh.presents + 2);
              addPopup(state.sleigh.x, state.sleigh.y - 26, "GOOD LIST! +2 🎁", "#6ee7b7", 1.15);
            }

            // Golden chimney pops up an extra gift/tea treat
            if (h.chimney.type === "golden") {
              state.crates.push({
                x: clamp(cx + h.chimney.w / 2, 100, W - 100),
                y: 96,
                vy: 58,
                swayPhase: 0,
                golden: false,
                w: 30,
                h: 30,
              });
            }

            if (state.waveDeliveries >= state.waveGoal) {
              advanceWave();
            }
            removed = true;
            syncHUD();
            break;
          }
        }
      }

      if (removed) {
        state.presents.splice(i, 1);
        continue;
      }

      // Ground miss
      if (p.y > H - 20 || p.life <= 0) {
        addBurst(p.x, Math.min(p.y, H - 22), 7, "#e2e8f0", 30, 85, 120, 3);
        state.combo = 0;
        state.presents.splice(i, 1);
        syncHUD();
      }
    }

    // Update particles, rings, popups
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.life -= dt;
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }

    for (let i = state.rings.length - 1; i >= 0; i--) {
      const rg = state.rings[i];
      rg.life -= dt;
      const t = 1 - rg.life / rg.maxLife;
      rg.r = 8 + (rg.maxR - 8) * t;
      if (rg.life <= 0) state.rings.splice(i, 1);
    }

    for (let i = state.popups.length - 1; i >= 0; i--) {
      const pop = state.popups[i];
      pop.life -= dt;
      pop.y += pop.vy * dt;
      pop.vy *= 0.94;
      if (pop.life <= 0) state.popups.splice(i, 1);
    }

    if (state.score > bestScore) {
      bestScore = Math.floor(state.score);
    }
    syncHUD();
  }

  function updateHouses(dt, speed) {
    for (let i = state.houses.length - 1; i >= 0; i--) {
      const h = state.houses[i];
      h.x -= speed * dt;
      if (h.chimney.glow > 0) h.chimney.glow = Math.max(0, h.chimney.glow - dt * 0.8);

      // Rising chimney smoke
      h.smokeAcc += dt;
      const smokeEvery = h.chimney.type === "fire" ? 0.08 : 0.24;
      if (h.smokeAcc >= smokeEvery) {
        h.smokeAcc = 0;
        const cx = h.x + h.chimney.rx + h.chimney.w / 2;
        const cy = H - 24 - h.h - h.chimney.h;
        state.particles.push({
          x: cx + rand(-6, 6),
          y: cy - 4,
          vx: state.wind * 0.35 + rand(-10, 10),
          vy: h.chimney.type === "fire" ? rand(-75, -45) : rand(-48, -26),
          size: h.chimney.type === "fire" ? rand(7, 12) : rand(5, 9),
          color: h.chimney.type === "fire" ? (Math.random() < 0.3 ? "#fb923c" : "#334155") : "rgba(226, 232, 240, 0.55)",
          gravity: -10,
          life: rand(0.65, 1.15),
          maxLife: 1.15,
        });
      }

      // Release floating chimney treat when house scrolls onto the stage
      if (mode === "playing" && h.treatKind && !h.treatSpawned && h.x < W - 110 && h.x > 160) {
        h.treatSpawned = true;
        const cx = h.x + h.chimney.rx + h.chimney.w / 2;
        const cy = H - 24 - h.h - h.chimney.h - 14;
        state.treats.push({
          kind: h.treatKind,
          x: cx,
          y: cy,
          vy: -rand(68, 92),
          phase: rand(0, Math.PI * 2),
        });
      }

      if (h.x + h.w < -80) {
        state.houses.splice(i, 1);
      }
    }

    state.nextHouseX -= speed * dt;
    while (state.nextHouseX < W + 220) {
      state.nextHouseX = spawnHouse(state.nextHouseX);
    }
  }

  // Rendering
  function render() {
    ctx.save();
    if (state.shake > 0.2) {
      ctx.translate(rand(-state.shake, state.shake), rand(-state.shake, state.shake));
    }

    drawSky();
    drawHills();
    drawHouses();
    drawAimLine();
    drawFormation();
    drawRogues();
    drawHazards();
    drawTreats();
    drawElfSleigh();
    drawCrates();
    drawPresents();
    drawSleigh();
    drawParticles();
    drawRings();
    drawSnow();
    drawPopups();
    drawEffectsOverlay();

    ctx.restore();
  }

  function drawSky() {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, "#090f24");
    grad.addColorStop(0.55, "#16244f");
    grad.addColorStop(0.86, "#233569");
    grad.addColorStop(1, "#2f4479");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle northern aurora ribbon
    ctx.save();
    const auroraGrad = ctx.createLinearGradient(0, 40, W, 200);
    auroraGrad.addColorStop(0, "rgba(52, 211, 153, 0)");
    auroraGrad.addColorStop(0.35, "rgba(52, 211, 153, 0.08)");
    auroraGrad.addColorStop(0.65, "rgba(56, 189, 248, 0.09)");
    auroraGrad.addColorStop(1, "rgba(167, 139, 250, 0)");
    ctx.fillStyle = auroraGrad;
    ctx.beginPath();
    ctx.moveTo(0, 140);
    for (let x = 0; x <= W; x += 60) {
      ctx.lineTo(x, 120 + Math.sin(x * 0.008 + elapsed * 0.5) * 26);
    }
    ctx.lineTo(W, 210);
    ctx.lineTo(0, 210);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Stars
    for (const st of stars) {
      const alpha = 0.4 + 0.55 * (0.5 + 0.5 * Math.sin(elapsed * st.speed + st.twinkle));
      ctx.fillStyle = `rgba(255, 250, 224, ${alpha})`;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Moon
    const mx = 820;
    const my = 92;
    const moonGlow = ctx.createRadialGradient(mx, my, 10, mx, my, 88);
    moonGlow.addColorStop(0, "rgba(254, 249, 195, 0.35)");
    moonGlow.addColorStop(1, "rgba(254, 249, 195, 0)");
    ctx.fillStyle = moonGlow;
    ctx.beginPath();
    ctx.arc(mx, my, 88, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fef9c3";
    ctx.beginPath();
    ctx.arc(mx, my, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#101b3d";
    ctx.beginPath();
    ctx.arc(mx + 13, my - 8, 27, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawHills() {
    // Distant snowy ridge
    ctx.fillStyle = "#17254d";
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W + 40; x += 40) {
      const y = H - 150 - Math.sin((x + elapsed * 14) * 0.008) * 26 - Math.cos(x * 0.003) * 14;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    // Closer pine-hill ridge
    ctx.fillStyle = "#101b3a";
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W + 30; x += 30) {
      const y = H - 96 - Math.sin((x + elapsed * 26) * 0.012) * 16;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  }

  function drawHouses() {
    // Ground snow bank
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(0, H - 26, W, 26);
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(0, H - 26, W, 7);

    for (const h of state.houses) {
      const baseY = H - 24;
      const topY = baseY - h.h;

      // Chimney first (behind roof lip)
      const cx = h.x + h.chimney.rx;
      const cy = topY - h.chimney.h;
      const cw = h.chimney.w;
      const ch = h.chimney.h + 12;

      if (h.chimney.type === "golden") {
        ctx.fillStyle = "#b45309";
        ctx.fillRect(cx, cy, cw, ch);
        ctx.fillStyle = "#facc15";
        ctx.fillRect(cx - 4, cy, cw + 8, 8);
        // Festive wreath dot
        ctx.fillStyle = "#16a34a";
        ctx.beginPath();
        ctx.arc(cx + cw / 2, cy + 18, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ef4444";
        ctx.beginPath();
        ctx.arc(cx + cw / 2, cy + 13, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (h.chimney.type === "fire") {
        ctx.fillStyle = "#475569";
        ctx.fillRect(cx, cy, cw, ch);
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(cx - 4, cy, cw + 8, 8);
        // Roaring orange flames licking out!
        const flicker = Math.sin(elapsed * 22 + cx) * 4;
        ctx.fillStyle = "#f97316";
        ctx.beginPath();
        ctx.moveTo(cx + 4, cy + 2);
        ctx.lineTo(cx + cw * 0.3, cy - 16 - flicker);
        ctx.lineTo(cx + cw * 0.52, cy - 6);
        ctx.lineTo(cx + cw * 0.72, cy - 18 + flicker);
        ctx.lineTo(cx + cw - 4, cy + 2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#fde047";
        ctx.beginPath();
        ctx.moveTo(cx + 9, cy + 2);
        ctx.lineTo(cx + cw * 0.5, cy - 10 - flicker * 0.6);
        ctx.lineTo(cx + cw - 9, cy + 2);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = "#7c2d12";
        ctx.fillRect(cx, cy, cw, ch);
        ctx.fillStyle = "#9a3412";
        ctx.fillRect(cx - 4, cy, cw + 8, 8);
        ctx.fillStyle = "#f8fafc";
        ctx.fillRect(cx - 4, cy - 2, cw + 8, 4);
      }

      // Target glow above undelivered chimneys
      if (!h.chimney.delivered && h.chimney.type !== "fire") {
        const gCol = h.chimney.type === "golden" ? "rgba(250, 204, 21, 0.42)" : "rgba(251, 191, 36, 0.25)";
        const g = ctx.createRadialGradient(cx + cw / 2, cy, 4, cx + cw / 2, cy, 34);
        g.addColorStop(0, gCol);
        g.addColorStop(1, "rgba(251, 191, 36, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx + cw / 2, cy, 34, 0, Math.PI * 2);
        ctx.fill();
      }

      // Delivered check sparkle
      if (h.chimney.delivered) {
        ctx.fillStyle = "#4ade80";
        ctx.font = "bold 14px system-ui";
        ctx.textAlign = "center";
        ctx.fillText("★", cx + cw / 2, cy - 8 - Math.sin(elapsed * 5) * 2);
      }

      // House wall
      ctx.fillStyle = h.wallColor;
      ctx.fillRect(h.x, topY, h.w, h.h);

      // Roof overhang
      ctx.fillStyle = h.roofColor;
      ctx.beginPath();
      ctx.moveTo(h.x - 10, topY + 4);
      ctx.lineTo(h.x + h.w * 0.5, topY - 22);
      ctx.lineTo(h.x + h.w + 10, topY + 4);
      ctx.closePath();
      ctx.fill();

      // Snow on roof
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(h.x - 8, topY + 1);
      ctx.lineTo(h.x + h.w * 0.5, topY - 21);
      ctx.lineTo(h.x + h.w + 8, topY + 1);
      ctx.stroke();

      // Optional fairy lights under eaves
      if (h.hasLights) {
        const lightColors = ["#f43f5e", "#facc15", "#34d399", "#38bdf8"];
        for (let lx = h.x + 8; lx < h.x + h.w - 6; lx += 16) {
          const idx = Math.floor(lx / 16) % lightColors.length;
          ctx.fillStyle = lightColors[idx];
          ctx.beginPath();
          ctx.arc(lx, topY + 8, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Glowing windows
      for (const win of h.windows) {
        const wx = h.x + win.rx;
        const wy = topY + win.ry;
        if (wx + 18 > h.x + h.w - 6) continue;
        ctx.fillStyle = win.lit ? (win.warm ? "#fde68a" : "#fed7aa") : "#162038";
        ctx.fillRect(wx, wy, 16, 20);
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(wx + 8, wy);
        ctx.lineTo(wx + 8, wy + 20);
        ctx.moveTo(wx, wy + 10);
        ctx.lineTo(wx + 16, wy + 10);
        ctx.stroke();
      }
    }
  }

  function drawAimLine() {
    if (mode !== "playing") return;
    const s = state.sleigh;
    const startY = s.y + 22;
    const endY = H - 30;
    if (startY >= endY - 12) return;
    const span = endY - startY;
    const pieHeavy = state.pie / 100;
    const driftScale = clamp(span / 320, 0, 1);
    const windDrift = state.wind * (pieHeavy > 0.4 ? 0.3 : 0.85) * driftScale;
    ctx.save();
    ctx.strokeStyle = state.goldenSackTimer > 0 ? "rgba(250, 204, 21, 0.32)" : "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 7]);
    ctx.beginPath();
    ctx.moveTo(s.x, startY);
    ctx.quadraticCurveTo(s.x + windDrift * 0.4, startY + span * 0.5, s.x + windDrift * 0.9, endY);
    ctx.stroke();
    ctx.restore();
  }

  function drawReindeerBody(x, y, dir, opts = {}) {
    ctx.save();
    ctx.translate(x, y);
    if (opts.spin) ctx.rotate(opts.spin);
    if (dir < 0) ctx.scale(-1, 1);

    // Legs
    ctx.strokeStyle = opts.flash ? "#fef08a" : "#78350f";
    ctx.lineWidth = 3;
    const legSwing = Math.sin(elapsed * 14 + x * 0.05) * 4;
    ctx.beginPath();
    ctx.moveTo(-10, 6);
    ctx.lineTo(-12 - legSwing, 16);
    ctx.moveTo(8, 6);
    ctx.lineTo(10 + legSwing, 16);
    ctx.stroke();

    // Body
    ctx.fillStyle = opts.flash ? "#fde047" : (opts.bodyColor || "#92400e");
    ctx.beginPath();
    ctx.ellipse(0, 2, 17, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tail
    ctx.fillStyle = "#fef3c7";
    ctx.beginPath();
    ctx.arc(-18, -1, 4, 0, Math.PI * 2);
    ctx.fill();

    // Neck & head
    ctx.fillStyle = opts.flash ? "#fde047" : (opts.bodyColor || "#92400e");
    ctx.beginPath();
    ctx.ellipse(15, -7, 8, 6, -0.3, 0, Math.PI * 2);
    ctx.fill();

    // Antlers
    ctx.strokeStyle = "#fde68a";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(11, -12);
    ctx.lineTo(8, -23);
    ctx.moveTo(9, -18);
    ctx.lineTo(4, -22);
    ctx.moveTo(15, -12);
    ctx.lineTo(18, -24);
    ctx.moveTo(17, -18);
    ctx.lineTo(23, -21);
    ctx.stroke();

    // Fairy lights if tangled
    if (opts.lights) {
      const colors = ["#f43f5e", "#34d399", "#38bdf8", "#facc15"];
      const blink = Math.floor(elapsed * 8);
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = colors[(i + blink) % colors.length];
        ctx.beginPath();
        ctx.arc(5 + i * 5.5, -20 + (i % 2) * 3, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Eye
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(17, -8, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Nose
    ctx.fillStyle = opts.redNose ? "#ef4444" : "#451a03";
    ctx.beginPath();
    ctx.arc(23, -6, opts.redNose ? 4.2 : 2.6, 0, Math.PI * 2);
    ctx.fill();

    if (opts.redNose) {
      const g = ctx.createRadialGradient(23, -6, 2, 23, -6, 26);
      g.addColorStop(0, "rgba(239, 68, 68, 0.85)");
      g.addColorStop(1, "rgba(239, 68, 68, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(23, -6, 26, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawFormation() {
    for (const u of state.formation.units) {
      const shakeX = u.antlerShake > 0 ? Math.sin(elapsed * 60) * 4 * u.antlerShake : 0;
      drawReindeerBody(u.x + shakeX, u.y, u.dir, {
        lights: u.lights,
        flash: u.bonkFlash > 0,
      });
    }
  }

  function drawRogues() {
    for (const r of state.rogues) {
      if (r.telegraph > 0) {
        const edgeX = r.dir === 1 ? 26 : W - 26;
        ctx.save();
        ctx.fillStyle = r.kind === "rudolph" ? "rgba(239, 68, 68, 0.9)" : "rgba(250, 204, 21, 0.95)";
        ctx.font = "900 18px system-ui";
        ctx.textAlign = "center";
        ctx.fillText(r.dir === 1 ? "⚠ >>>" : "<<< ⚠", edgeX + r.dir * 20, r.y + 6);
        ctx.restore();
        continue;
      }

      if (r.kind === "tangled") {
        drawReindeerBody(r.x - 12, r.y - 4, 1, { spin: r.spin, lights: true, bodyColor: "#7c2d12" });
        drawReindeerBody(r.x + 12, r.y + 4, -1, { spin: -r.spin, lights: true, bodyColor: "#92400e" });
      } else if (r.kind === "rudolph") {
        drawReindeerBody(r.x, r.y, r.dir, { redNose: true });
      } else if (r.kind === "sleepy") {
        drawReindeerBody(r.x, r.y, r.dir, { bodyColor: "#7c5840" });
      } else {
        // Dasher speed lines
        ctx.strokeStyle = "rgba(254, 240, 138, 0.5)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(r.x - r.dir * 24, r.y - 6);
        ctx.lineTo(r.x - r.dir * 52, r.y - 6);
        ctx.moveTo(r.x - r.dir * 20, r.y + 6);
        ctx.lineTo(r.x - r.dir * 44, r.y + 6);
        ctx.stroke();
        drawReindeerBody(r.x, r.y, r.dir, { bodyColor: "#b45309" });
      }
    }
  }

  function drawHazards() {
    for (const h of state.hazards) {
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.rotate(h.rot);
      if (h.kind === "carrot") {
        ctx.fillStyle = "#f97316";
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(-9, -5);
        ctx.lineTo(-9, 5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#22c55e";
        ctx.fillRect(-13, -3, 5, 6);
      } else {
        ctx.fillStyle = "#f8fafc";
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#93c5fd";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawTreats() {
    for (const t of state.treats) {
      ctx.save();
      ctx.translate(t.x, t.y);
      // Floating aura bubble
      const col =
        t.kind === "sherry"
          ? "rgba(251, 146, 60, 0.28)"
          : t.kind === "pie"
          ? "rgba(250, 204, 21, 0.28)"
          : "rgba(186, 230, 253, 0.34)";
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.font = "22px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(t.kind === "sherry" ? "🥃" : t.kind === "pie" ? "🥧" : "☕", 0, 1);
      ctx.restore();
    }
  }

  function drawElfSleigh() {
    if (!state.elfSleigh) return;
    const e = state.elfSleigh;
    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.dir < 0) ctx.scale(-1, 1);

    // Propeller spinner
    ctx.strokeStyle = "#fef08a";
    ctx.lineWidth = 2.5;
    const pW = 10 + Math.sin(elapsed * 45) * 9;
    ctx.beginPath();
    ctx.moveTo(-pW, -20);
    ctx.lineTo(pW, -20);
    ctx.stroke();

    // Mini drone sled
    ctx.fillStyle = e.golden ? "#facc15" : "#10b981";
    ctx.beginPath();
    ctx.roundRect(-24, -8, 48, 16, 7);
    ctx.fill();
    ctx.fillStyle = "#dc2626";
    ctx.fillRect(-16, -2, 32, 4);

    // Little elf hat
    ctx.fillStyle = "#34d399";
    ctx.beginPath();
    ctx.moveTo(-8, -8);
    ctx.lineTo(0, -22);
    ctx.lineTo(8, -8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(0, -22, 3, 0, Math.PI * 2);
    ctx.fill();

    // Banner tag
    ctx.fillStyle = e.golden ? "#fde047" : "#a7f3d0";
    ctx.font = "bold 10px system-ui";
    ctx.textAlign = "center";
    ctx.fillText(e.golden ? "GOLD!" : "ELF DROP", 0, 22);
    ctx.restore();
  }

  function drawCrates() {
    for (const c of state.crates) {
      ctx.save();
      ctx.translate(c.x, c.y);

      // Parachute strings
      ctx.strokeStyle = "rgba(255,255,255,0.65)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-14, -22);
      ctx.lineTo(-8, -4);
      ctx.moveTo(14, -22);
      ctx.lineTo(8, -4);
      ctx.stroke();

      // Parachute canopy
      ctx.fillStyle = c.golden ? "#fde047" : "#f8fafc";
      ctx.beginPath();
      ctx.arc(0, -20, 17, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = c.golden ? "#f59e0b" : "#ef4444";
      ctx.beginPath();
      ctx.arc(0, -20, 8, Math.PI, 0);
      ctx.closePath();
      ctx.fill();

      // Sack
      ctx.fillStyle = c.golden ? "#facc15" : "#22c55e";
      ctx.beginPath();
      ctx.roundRect(-13, -6, 26, 22, 7);
      ctx.fill();
      ctx.fillStyle = c.golden ? "#92400e" : "#fef08a";
      ctx.font = "bold 12px system-ui";
      ctx.textAlign = "center";
      ctx.fillText(c.golden ? "∞" : "+6", 0, 9);
      ctx.restore();
    }
  }

  function drawPresents() {
    for (const p of state.presents) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.boxColor;
      ctx.beginPath();
      ctx.roundRect(-11, -11, 22, 22, 3);
      ctx.fill();
      ctx.fillStyle = p.ribbonColor;
      ctx.fillRect(-3, -11, 6, 22);
      ctx.fillRect(-11, -3, 22, 6);
      // Bow
      ctx.beginPath();
      ctx.arc(-4, -12, 3.5, 0, Math.PI * 2);
      ctx.arc(4, -12, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawSleigh() {
    const s = state.sleigh;
    if (s.invuln > 0 && Math.floor(elapsed * 16) % 2 === 0) return;

    const bellyScale = 1 + (state.pie / 100) * 0.42;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.tilt);
    if (s.facing < 0) ctx.scale(-1, 1);

    // Golden sack aura
    if (state.goldenSackTimer > 0) {
      const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 56);
      g.addColorStop(0, "rgba(250, 204, 21, 0.35)");
      g.addColorStop(1, "rgba(250, 204, 21, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sleigh runner
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-34, 18);
    ctx.lineTo(28, 18);
    ctx.quadraticCurveTo(40, 18, 38, 8);
    ctx.moveTo(-20, 18);
    ctx.lineTo(-18, 10);
    ctx.moveTo(14, 18);
    ctx.lineTo(16, 10);
    ctx.stroke();

    // Present sack behind Santa (size shrinks as sack empties!)
    const fillRatio = state.goldenSackTimer > 0 ? 1 : s.presents / MAX_PRESENTS;
    if (fillRatio > 0.04) {
      const r = 9 + fillRatio * 10;
      ctx.fillStyle = state.goldenSackTimer > 0 ? "#facc15" : "#991b1b";
      ctx.beginPath();
      ctx.ellipse(-22, 4, r, r * 0.9, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fde047";
      ctx.fillRect(-26, 4 - r * 0.85, 8, 4);
    }

    // Sleigh body
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.moveTo(-32, 12);
    ctx.lineTo(22, 12);
    ctx.quadraticCurveTo(32, 12, 28, -4);
    ctx.lineTo(18, -4);
    ctx.lineTo(12, 4);
    ctx.lineTo(-22, 4);
    ctx.quadraticCurveTo(-30, -10, -34, -4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Santa torso (grows rounder with mince pies!)
    ctx.fillStyle = "#b91c1c";
    ctx.beginPath();
    ctx.ellipse(-2, -4, 11 * bellyScale, 12 * bellyScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Belt
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(-10 * bellyScale, -2, 20 * bellyScale, 4);
    ctx.fillStyle = "#facc15";
    ctx.fillRect(1, -3, 5, 6);

    // Santa head & beard
    ctx.fillStyle = state.sherry >= 60 ? "#fca5a5" : "#fed7aa";
    ctx.beginPath();
    ctx.arc(2, -18, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(5, -13, 6.5, 0, Math.PI);
    ctx.fill();

    // Hat
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.moveTo(-7, -21);
    ctx.lineTo(10, -21);
    ctx.lineTo(-9, -31);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.fillRect(-8, -22, 18, 4);
    ctx.beginPath();
    ctx.arc(-10, -31, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Dizzy stars when sherry blotto
    if (state.invertTimer > 0) {
      for (let i = 0; i < 3; i++) {
        const ang = elapsed * 5 + i * ((Math.PI * 2) / 3);
        ctx.fillStyle = "#fde047";
        ctx.font = "bold 12px system-ui";
        ctx.textAlign = "center";
        ctx.fillText("★", Math.cos(ang) * 18, -32 + Math.sin(ang) * 6);
      }
    }

    ctx.restore();
  }

  function drawParticles() {
    for (const pt of state.particles) {
      const alpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawRings() {
    for (const rg of state.rings) {
      const alpha = clamp(rg.life / rg.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = rg.lineWidth;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawSnow() {
    for (const f of snow) {
      ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPopups() {
    ctx.textAlign = "center";
    for (const pop of state.popups) {
      const alpha = clamp(pop.life / pop.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${Math.round(16 * pop.scale)}px system-ui, sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(10, 15, 32, 0.85)";
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }
  }

  function drawEffectsOverlay() {
    // Rudolph red glare dazzle
    if (state.glareTimer > 0) {
      const a = Math.min(0.42, state.glareTimer * 0.28);
      const g = ctx.createRadialGradient(W * 0.5, 175, 20, W * 0.5, 175, W * 0.58);
      g.addColorStop(0, `rgba(255, 90, 90, ${a})`);
      g.addColorStop(1, "rgba(239, 68, 68, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }

    // Sherry rosy screen edge vignette
    if (state.sherry >= 60) {
      const a = ((state.sherry - 60) / 40) * 0.28;
      const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.65);
      g.addColorStop(0, "rgba(251, 146, 60, 0)");
      g.addColorStop(1, `rgba(249, 115, 22, ${a})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }

    // Wave banner
    if (mode === "playing" && state.waveBannerTimer > 0) {
      const a = clamp(state.waveBannerTimer, 0, 1);
      ctx.save();
      ctx.globalAlpha = a * 0.9;
      ctx.fillStyle = "rgba(15, 23, 42, 0.6)";
      ctx.beginPath();
      ctx.roundRect(W / 2 - 140, 18, 280, 32, 16);
      ctx.fill();
      ctx.fillStyle = "#fde047";
      ctx.font = "800 13px system-ui";
      ctx.textAlign = "center";
      ctx.fillText(`WAVE ${state.wave}  •  ${state.waveDeliveries}/${state.waveGoal} CHIMNEYS`, W / 2, 39);
      ctx.restore();
    }
  }

  function syncHUD() {
    ui.score.textContent = Math.floor(state.score).toLocaleString();
    ui.best.textContent = bestScore.toLocaleString();
    ui.wave.textContent = String(state.wave);

    if (state.combo >= 2) {
      ui.comboWrap.hidden = false;
      ui.combo.textContent = `x${state.combo}`;
    } else {
      ui.comboWrap.hidden = true;
    }

    const bottomless = state.goldenSackTimer > 0;
    const pct = bottomless ? 100 : (state.sleigh.presents / MAX_PRESENTS) * 100;
    ui.sackFill.style.width = `${pct}%`;
    ui.sack.textContent = bottomless ? `∞ ${state.goldenSackTimer.toFixed(0)}s` : `${state.sleigh.presents}/${MAX_PRESENTS}`;
    ui.sackWrap.classList.toggle("low", !bottomless && state.sleigh.presents <= 3);
    ui.sackWrap.classList.toggle("gold", bottomless);

    ui.sherryFill.style.width = `${state.sherry}%`;
    ui.sherryWrap.classList.toggle("warn", state.sherry >= 60);

    ui.pieFill.style.width = `${state.pie}%`;
    ui.pieWrap.classList.toggle("warn", state.pie >= 65);

    const wMag = Math.abs(state.wind);
    if (wMag < 10) {
      ui.wind.textContent = "Calm";
    } else {
      const arrow = state.wind > 0 ? "→" : "←";
      ui.wind.textContent = `${arrow} ${Math.round(wMag)}`;
    }

    ui.lives.textContent = "♥".repeat(Math.max(0, state.lives)) + "♡".repeat(Math.max(0, MAX_LIVES - state.lives));
  }

  // Main loop
  function frame(now) {
    if (!lastTime) lastTime = now;
    const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;

    update(dt);
    render();
    requestAnimationFrame(frame);
  }

  // Event listeners
  window.addEventListener("keydown", (e) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    keys.add(e.code);

    if (e.code === "KeyM") {
      const muted = audio.toggleMute();
      ui.btnMute.textContent = muted ? "🔇" : "🔊";
      return;
    }

    if (e.code === "KeyP" || e.code === "Escape") {
      if (mode === "playing" || mode === "paused") togglePause();
      return;
    }

    if (e.code === "Space" || e.code === "Enter") {
      if (mode === "title") {
        startGame();
      } else if (mode === "gameover") {
        startGame();
      } else if (mode === "playing") {
        dropPresent();
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  });

  function canvasCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * W,
      y: ((clientY - rect.top) / rect.height) * H,
    };
  }

  canvas.addEventListener("pointermove", (e) => {
    if (mode !== "playing") return;
    const pos = canvasCoords(e.clientX, e.clientY);
    pointer.active = true;
    pointer.x = pos.x;
    pointer.y = pos.y;
  });

  canvas.addEventListener("pointerleave", () => {
    pointer.active = false;
  });

  canvas.addEventListener("pointerdown", (e) => {
    if (mode !== "playing") return;
    const pos = canvasCoords(e.clientX, e.clientY);
    pointer.active = true;
    pointer.x = pos.x;
    pointer.y = pos.y;
    audio.ensure();
    dropPresent();
  });

  ui.btnTouchDrop.addEventListener("click", (e) => {
    e.stopPropagation();
    audio.ensure();
    dropPresent();
  });

  ui.btnStart.addEventListener("click", startGame);
  ui.btnResume.addEventListener("click", togglePause);
  ui.btnRestartPause.addEventListener("click", startGame);
  ui.btnRestart.addEventListener("click", startGame);
  ui.btnPause.addEventListener("click", togglePause);
  ui.btnMute.addEventListener("click", () => {
    const muted = audio.toggleMute();
    ui.btnMute.textContent = muted ? "🔇" : "🔊";
  });

  // Initialize title backdrop
  populateInitialHouses();
  spawnFormation();
  syncHUD();
  requestAnimationFrame(frame);
})();
