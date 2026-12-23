(() => {
  "use strict";

  /* =========================================================================
   * CONSTANTS, BITMASKS & LEVEL DEFINITIONS
   * ========================================================================= */
  const LOGICAL_W = 1100;
  const LOGICAL_H = 620;
  const SAVE_KEY = "conduit_alembic_save_v1";

  const N = 1;
  const E = 2;
  const S = 4;
  const W = 8;

  const DIRS = [
    { bit: N, opp: S, dr: -1, dc: 0 },
    { bit: E, opp: W, dr: 0,  dc: 1 },
    { bit: S, opp: N, dr: 1,  dc: 0 },
    { bit: W, opp: E, dr: 0,  dc: -1 }
  ];

  const BASE_MASKS = {
    straight: N | S,
    elbow: N | E,
    tee: N | E | W,
    cross: N | E | S | W,
    source: E,
    alembic: W | E,
    flask: W,
    blocker: 0
  };

  function rotateMask(mask, rot) {
    let m = mask;
    const steps = ((rot % 4) + 4) % 4;
    for (let i = 0; i < steps; i++) {
      m = ((m << 1) | (m >> 3)) & 15;
    }
    return m;
  }

  function makeCell(type, rot = 0, opts = {}) {
    return {
      type,
      rot: ((rot % 4) + 4) % 4,
      fixed: Boolean(opts.fixed),
      exposed: Boolean(opts.exposed),
      customMask: opts.customMask || 0,
      name: opts.name || "",
      isTarget: Boolean(opts.isTarget),
      temp: 26,
      maxTemp: opts.maxTemp || 100,
      fill: 0,
      wrongFill: 0
    };
  }

  function getCellMask(cell) {
    if (cell.customMask) return cell.customMask;
    return rotateMask(BASE_MASKS[cell.type] || 0, cell.rot);
  }

  // Level builders ensure every board is cleanly structured and 100% solvable
  const LEVELS = [
    {
      id: 1,
      name: "Relay Trench Tutorial",
      subtitle: "Learn to rotate plasma conduits, route vapor through the Alembic, and start flow.",
      cols: 5,
      rows: 4,
      totalTime: 90,
      fogMax: 0,
      fogRampSec: 1,
      surges: [],
      buildGrid() {
        const g = Array.from({ length: 4 }, () => Array.from({ length: 5 }, () => makeCell("blocker", 0, { fixed: true })));
        // Winning path: (1,0)[Source]->(1,1)[W-S]->(2,1)[N-E]->(2,2)[Alembic]->(2,3)[W-N]->(1,3)[S-E]->(1,4)[Target Flask]
        g[1][0] = makeCell("source", 0, { fixed: true, name: "Vapor Core" });
        g[1][1] = makeCell("elbow", 0); // needs rot 2 (S-W)
        g[2][1] = makeCell("elbow", 1); // needs rot 0 (N-E)
        g[2][2] = makeCell("alembic", 0, { fixed: true, name: "Alembic" });
        g[2][3] = makeCell("elbow", 1); // needs rot 3 (W-N)
        g[1][3] = makeCell("elbow", 2); // needs rot 1 (E-S)
        g[1][4] = makeCell("flask", 0, { fixed: true, name: "Pure Vessel", isTarget: true });

        // Extra relay conduit pieces for visual trench continuity
        g[0][2] = makeCell("straight", 0);
        g[3][2] = makeCell("elbow", 0);
        return g;
      }
    },
    {
      id: 2,
      name: "Arcing Substation",
      subtitle: "Branching conduits, 2 flasks (one wrong sump), raw-vapor bypass trap, and a moving voltage surge.",
      cols: 6,
      rows: 5,
      totalTime: 70,
      fogMax: 0.22,
      fogRampSec: 40,
      surges: [
        { col: 4, minRow: 0.4, maxRow: 4.3, period: 5.8, phase: 0.2 }
      ],
      buildGrid() {
        const g = Array.from({ length: 5 }, () => Array.from({ length: 6 }, () => makeCell("blocker", 0, { fixed: true })));
        // Source & Splitter: W-S goes into Alembic; W-N bypasses Alembic (Overheat trap!)
        g[2][0] = makeCell("source", 0, { fixed: true, name: "Vapor Core" });
        g[2][1] = makeCell("elbow", 3); // starts pointing W-N (trap)! Rotate to 2 (S-W) for Alembic

        // Upper raw-vapor bypass lane -> row 0 directly into Target Flask N inlet (overheats!)
        g[1][1] = makeCell("straight", 0); // N-S
        g[0][1] = makeCell("elbow", 1); // E-S
        g[0][2] = makeCell("straight", 1); // E-W
        g[0][3] = makeCell("straight", 1); // E-W
        g[0][4] = makeCell("straight", 1); // E-W
        g[0][5] = makeCell("elbow", 2); // S-W -> feeds Target Flask from North!
        g[1][3] = makeCell("elbow", 2); // needs rot 1 (E-S) for pure path
        g[1][4] = makeCell("straight", 0, { exposed: true }); // Exposed relay! Needs rot 1 (E-W)
        g[1][5] = makeCell("flask", 0, { fixed: true, name: "Target Flask", isTarget: true, customMask: N | W });

        // Lower Alembic lane
        g[3][1] = makeCell("elbow", 1); // needs rot 0 (N-E)
        g[3][2] = makeCell("alembic", 0, { fixed: true, name: "Alembic" });
        g[3][3] = makeCell("elbow", 2); // needs rot 3 (W-N) to climb to Target, rot 2 (S-W) sends to Wrong Flask!

        // Pure climb from (3,3) -> (2,3) -> (1,3)
        g[2][3] = makeCell("straight", 1); // needs rot 0 (N-S)

        // Wrong route branch down to Wrong Flask at (4,5)
        g[4][3] = makeCell("elbow", 0); // N-E
        g[4][4] = makeCell("straight", 1, { exposed: true }); // E-W
        g[4][5] = makeCell("flask", 0, { fixed: true, name: "Waste Sump", isTarget: false });

        return g;
      }
    },
    {
      id: 3,
      name: "Fogbound Distillery",
      subtitle: "3 flasks, randomized target under thickening fog, dual voltage surges, and tight heat limits.",
      cols: 7,
      rows: 5,
      totalTime: 60,
      fogMax: 0.94,
      fogRampSec: 32,
      surges: [
        { col: 4, minRow: 0.4, maxRow: 4.2, period: 6.4, phase: 0.0 },
        { col: 5, minRow: 0.4, maxRow: 4.3, period: 7.2, phase: 2.3 }
      ],
      buildGrid(targetChoice = null) {
        const g = Array.from({ length: 5 }, () => Array.from({ length: 7 }, () => makeCell("blocker", 0, { fixed: true })));
        const choice = targetChoice === null ? Math.floor(Math.random() * 3) : targetChoice;

        // Source & Bypass trap
        g[2][0] = makeCell("source", 0, { fixed: true, name: "Vapor Core" });
        g[2][1] = makeCell("elbow", 3); // starts pointing W-N (trap)! Needs rot 2 (S-W)

        // Upper raw-vapor bypass (trap -> rejoins at (2,3) tee and overheats Flask!)
        g[1][1] = makeCell("elbow", 1); // E-S
        g[1][2] = makeCell("straight", 1, { exposed: true }); // E-W
        g[1][3] = makeCell("elbow", 2); // S-W -> connects down to (2,3) N port!

        // Alembic path
        g[3][1] = makeCell("elbow", 2); // needs rot 0 (N-E)
        g[3][2] = makeCell("alembic", 0, { fixed: true, name: "Alembic" });
        g[3][3] = makeCell("elbow", 1); // rot 3 (W-N) -> Upper branch (A/B); rot 2 (S-W) -> Lower branch (C)

        // Upper pure branch: (3,3)->(2,3)[tee]->(2,4)[W-N]->(1,4)[E-S, exposed]->(1,5)[W-N or S-W]
        g[2][3] = makeCell("tee", 0); // needs rot 1 (N-E-S)
        g[2][4] = makeCell("elbow", 1); // needs rot 3 (W-N)
        g[1][4] = makeCell("elbow", 2, { exposed: true }); // needs rot 1 (E-S)
        g[1][5] = makeCell("elbow", 0); // rot 3 (W-N)->Flask A, rot 2 (S-W)->Flask B

        // To Flask A (0,6)
        g[0][5] = makeCell("elbow", 2); // needs rot 1 (E-S)
        g[0][6] = makeCell("flask", 0, { fixed: true, name: "Flask Alpha", isTarget: choice === 0 });

        // To Flask B (2,6)
        g[2][5] = makeCell("elbow", 1); // needs rot 0 (N-E)
        g[2][6] = makeCell("flask", 0, { fixed: true, name: "Flask Beta", isTarget: choice === 1 });

        // Lower pure branch: (3,3)[S-W]->(4,3)[N-E]->(4,4)[E-W]->(4,5)[E-W, exposed]->(4,6)[Flask C]
        g[4][3] = makeCell("elbow", 1); // needs rot 0 (N-E)
        g[4][4] = makeCell("straight", 0); // needs rot 1 (E-W)
        g[4][5] = makeCell("straight", 0, { exposed: true }); // needs rot 1 (E-W)
        g[4][6] = makeCell("flask", 0, { fixed: true, name: "Flask Gamma", isTarget: choice === 2 });

        return g;
      }
    }
  ];

  /* =========================================================================
   * SOUND ENGINE (Procedural Web Audio API)
   * ========================================================================= */
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.lastWarnTime = 0;
      this.lastTickTime = 0;
    }

    ensureContext() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    playTone(freq, duration, type = "sine", volume = 0.11, slideTo = null) {
      const ctx = this.ensureContext();
      if (!ctx || this.muted) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
      }
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playRotate() {
      this.playTone(420, 0.07, "triangle", 0.09, 560);
    }

    playValveToggle(open) {
      this.playTone(open ? 280 : 480, 0.14, "sine", 0.11, open ? 540 : 240);
    }

    playPurifyPulse(progress) {
      const now = performance.now();
      if (now - this.lastTickTime < 420) return;
      this.lastTickTime = now;
      this.playTone(500 + progress * 360, 0.09, "sine", 0.07);
    }

    playWarning() {
      const now = performance.now();
      if (now - this.lastWarnTime < 550) return;
      this.lastWarnTime = now;
      this.playTone(840, 0.09, "sawtooth", 0.06, 620);
    }

    playSurgeZap() {
      this.playTone(190, 0.22, "sawtooth", 0.14, 70);
      setTimeout(() => this.playTone(720, 0.14, "square", 0.08, 180), 40);
    }

    playVictory() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        setTimeout(() => this.playTone(f, 0.24, "triangle", 0.11), i * 85);
      });
    }

    playDefeat() {
      this.playTone(250, 0.24, "sawtooth", 0.12, 110);
      setTimeout(() => this.playTone(140, 0.34, "sawtooth", 0.11, 60), 120);
    }
  }

  /* =========================================================================
   * LOCAL STORAGE PERSISTENCE
   * ========================================================================= */
  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return { unlockedLevel: 1, bestTimes: {}, muted: false };
      const parsed = JSON.parse(raw);
      return {
        unlockedLevel: Math.min(3, Math.max(1, Number(parsed.unlockedLevel) || 1)),
        bestTimes: parsed.bestTimes && typeof parsed.bestTimes === "object" ? parsed.bestTimes : {},
        muted: Boolean(parsed.muted)
      };
    } catch {
      return { unlockedLevel: 1, bestTimes: {}, muted: false };
    }
  }

  function writeSave(data) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage restrictions
    }
  }

  /* =========================================================================
   * DOM REFERENCES & GAME STATE
   * ========================================================================= */
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const hudLevelPill = document.getElementById("hudLevelPill");
  const hudTime = document.getElementById("hudTime");
  const hudFlasks = document.getElementById("hudFlasks");
  const hudRoute = document.getElementById("hudRoute");
  const hudHazards = document.getElementById("hudHazards");

  const titleOverlay = document.getElementById("titleOverlay");
  const resultOverlay = document.getElementById("resultOverlay");
  const levelCardsContainer = document.getElementById("levelCardsContainer");

  const resultBadge = document.getElementById("resultBadge");
  const resultTitle = document.getElementById("resultTitle");
  const resultMsg = document.getElementById("resultMsg");
  const resultStats = document.getElementById("resultStats");
  const btnResultNext = document.getElementById("btnResultNext");
  const btnResultRetry = document.getElementById("btnResultRetry");
  const btnResultMenu = document.getElementById("btnResultMenu");

  const btnMute = document.getElementById("btnMute");
  const btnTitleMute = document.getElementById("btnTitleMute");
  const btnRestart = document.getElementById("btnRestart");
  const btnMenu = document.getElementById("btnMenu");
  const btnResetSave = document.getElementById("btnResetSave");

  const btnRotateCCW = document.getElementById("btnRotateCCW");
  const btnRotateCW = document.getElementById("btnRotateCW");
  const btnFlowToggle = document.getElementById("btnFlowToggle");

  const sound = new SoundEngine();
  let saveData = loadSave();
  sound.muted = saveData.muted;

  const state = {
    screen: "title", // "title" | "playing" | "victory" | "defeat"
    levelIndex: 0,
    grid: [],
    rows: 4,
    cols: 5,
    cursor: { r: 1, c: 1 },
    flowing: false,
    elapsed: 0,
    timeRemaining: 90,
    totalTime: 90,
    fogDensity: 0,
    surges: [],
    network: {
      visited: new Map(),
      reachedFlasks: [],
      deadEnds: [],
      exposedActive: []
    },
    particles: [],
    defeatReason: "",
    defeatType: ""
  };

  /* =========================================================================
   * LAYOUT GEOMETRY HELPERS
   * ========================================================================= */
  function getGridMetrics() {
    const padX = 110;
    const padTop = 76;
    const padBot = 58;
    const availW = LOGICAL_W - padX * 2;
    const availH = LOGICAL_H - padTop - padBot;
    const tileSize = Math.floor(Math.min(availW / state.cols, availH / state.rows));
    const gridW = tileSize * state.cols;
    const gridH = tileSize * state.rows;
    const originX = Math.floor((LOGICAL_W - gridW) / 2);
    const originY = Math.floor(padTop + (availH - gridH) / 2);
    return { tileSize, originX, originY, gridW, gridH };
  }

  /* =========================================================================
   * NETWORK & FLOW EVALUATION
   * ========================================================================= */
  function evaluateNetwork() {
    const visited = new Map();
    const reachedFlasks = [];
    const deadEnds = [];
    const exposedActive = [];

    let sourcePos = null;
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        if (state.grid[r][c].type === "source") {
          sourcePos = { r, c };
          break;
        }
      }
      if (sourcePos) break;
    }
    if (!sourcePos) {
      state.network = { visited, reachedFlasks, deadEnds, exposedActive };
      return;
    }

    const queue = [{ r: sourcePos.r, c: sourcePos.c, fluid: "vapor", inDir: 0 }];
    visited.set(`${sourcePos.r},${sourcePos.c}`, { fluid: "vapor", cell: state.grid[sourcePos.r][sourcePos.c] });

    while (queue.length > 0) {
      const cur = queue.shift();
      const cell = state.grid[cur.r][cur.c];

      if (cell.exposed) {
        exposedActive.push({ r: cur.r, c: cur.c, fluid: cur.fluid });
      }

      // Alembic only outputs pure elixir from its East port when entered from West
      let outFluid = cur.fluid;
      let mask = getCellMask(cell);
      if (cell.type === "alembic") {
        if (cur.inDir !== W) continue;
        outFluid = "elixir";
        mask = E;
      } else if (cell.type === "flask") {
        continue; // Flasks terminate flow
      }

      for (const d of DIRS) {
        if (!(mask & d.bit)) continue;
        if (cur.inDir === d.bit) continue; // Don't bounce back the way we entered

        const nr = cur.r + d.dr;
        const nc = cur.c + d.dc;
        if (nr < 0 || nr >= state.rows || nc < 0 || nc >= state.cols) {
          deadEnds.push({ r: cur.r, c: cur.c, dir: d });
          continue;
        }

        const neighbor = state.grid[nr][nc];
        const nMask = getCellMask(neighbor);
        if (!(nMask & d.opp)) {
          deadEnds.push({ r: cur.r, c: cur.c, dir: d });
          continue;
        }

        if (neighbor.type === "alembic" && d.opp !== W) {
          deadEnds.push({ r: cur.r, c: cur.c, dir: d });
          continue;
        }

        if (neighbor.type === "flask") {
          reachedFlasks.push({ r: nr, c: nc, cell: neighbor, fluid: outFluid });
        }

        const key = `${nr},${nc}`;
        if (!visited.has(key)) {
          visited.set(key, { fluid: outFluid, cell: neighbor });
          queue.push({ r: nr, c: nc, fluid: outFluid, inDir: d.opp });
        }
      }
    }

    state.network = { visited, reachedFlasks, deadEnds, exposedActive };
  }

  /* =========================================================================
   * LEVEL MANAGEMENT & CONTROLS
   * ========================================================================= */
  function renderLevelCards() {
    levelCardsContainer.innerHTML = "";
    LEVELS.forEach((lvl, idx) => {
      const unlocked = lvl.id <= saveData.unlockedLevel;
      const best = saveData.bestTimes[lvl.id];
      const card = document.createElement("div");
      card.className = "level-card" + (unlocked ? "" : " locked");
      card.innerHTML = `
        <div>
          <h3>
            <span>${lvl.id}. ${lvl.name}</span>
            <span>${unlocked ? "🔓" : "🔒"}</span>
          </h3>
          <p>${lvl.subtitle}</p>
        </div>
        <div class="level-meta">
          <span>${lvl.cols}×${lvl.rows} Grid &bull; ${lvl.totalTime}s</span>
          <span>${best != null ? `Best: ${best.toFixed(1)}s` : "No clear yet"}</span>
        </div>
        <button class="primary-btn" ${unlocked ? "" : "disabled"} data-start-level="${idx}">
          ${unlocked ? `Play Level ${lvl.id}` : `Complete Lv ${lvl.id - 1} to Unlock`}
        </button>
      `;
      const playBtn = card.querySelector("[data-start-level]");
      if (unlocked) {
        playBtn.addEventListener("click", () => startLevel(idx));
      }
      levelCardsContainer.appendChild(card);
    });
  }

  function updateMuteUI() {
    btnMute.textContent = sound.muted ? "🔇 Muted" : "🔊 Sound";
    btnTitleMute.textContent = sound.muted ? "🔇 Sound Off" : "🔊 Sound On";
  }

  function toggleMute() {
    sound.muted = !sound.muted;
    saveData.muted = sound.muted;
    writeSave(saveData);
    updateMuteUI();
  }

  function startLevel(index, fixedChoice = null) {
    const lvl = LEVELS[index];
    state.levelIndex = index;
    state.screen = "playing";
    state.rows = lvl.rows;
    state.cols = lvl.cols;
    state.grid = lvl.buildGrid(fixedChoice);
    state.cursor = { r: Math.floor(lvl.rows / 2), c: 1 };
    state.flowing = false;
    state.elapsed = 0;
    state.totalTime = lvl.totalTime;
    state.timeRemaining = lvl.totalTime;
    state.fogDensity = 0;
    state.defeatReason = "";
    state.defeatType = "";
    state.particles = [];
    state.surges = lvl.surges.map((s) => ({
      ...s,
      rowPos: s.minRow
    }));

    evaluateNetwork();
    titleOverlay.classList.add("hidden");
    resultOverlay.classList.add("hidden");
    syncControlsUI();
    updateHUD();
    sound.ensureContext();
  }

  function showTitleScreen() {
    state.screen = "title";
    state.flowing = false;
    resultOverlay.classList.add("hidden");
    titleOverlay.classList.remove("hidden");
    renderLevelCards();
    syncControlsUI();
  }

  function rotateTile(r, c, delta = 1) {
    if (state.screen !== "playing") return;
    const cell = state.grid[r] && state.grid[r][c];
    if (!cell || cell.fixed || cell.type === "blocker") return;
    cell.rot = (((cell.rot + delta) % 4) + 4) % 4;
    state.cursor = { r, c };
    sound.playRotate();
    evaluateNetwork();
  }

  function toggleFlow() {
    if (state.screen !== "playing") return;
    state.flowing = !state.flowing;
    sound.playValveToggle(state.flowing);
    syncControlsUI();
  }

  function syncControlsUI() {
    const playing = state.screen === "playing";
    btnRestart.disabled = state.screen === "title";
    btnRotateCCW.disabled = !playing;
    btnRotateCW.disabled = !playing;
    btnFlowToggle.disabled = !playing;
    btnFlowToggle.classList.toggle("active", playing && state.flowing);
    btnFlowToggle.textContent = state.flowing ? "⏸ Pause Flow (Space)" : "▶ Start Flow (Space)";
  }

  function updateHUD() {
    const lvl = LEVELS[state.levelIndex];
    hudLevelPill.textContent = `Lv ${lvl.id}: ${lvl.name}`;

    const tRatio = state.timeRemaining / state.totalTime;
    hudTime.textContent = `${Math.max(0, state.timeRemaining).toFixed(1)}s`;
    hudTime.className = "metric-val " + (tRatio > 0.45 ? "ok" : tRatio > 0.22 ? "warn" : "danger");

    // Summarize flasks
    const flasks = [];
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        if (state.grid[r][c].type === "flask") flasks.push(state.grid[r][c]);
      }
    }
    const target = flasks.find((f) => f.isTarget) || flasks[0];
    const maxTemp = flasks.reduce((m, f) => Math.max(m, f.temp), 26);
    if (target) {
      hudFlasks.textContent = `${Math.round(target.fill)}% / ${Math.round(maxTemp)}°C`;
      hudFlasks.className = "metric-val " + (maxTemp > 80 ? "danger" : maxTemp > 60 ? "warn" : "ok");
    }

    // Route status
    const rf = state.network.reachedFlasks;
    const hasDead = state.network.deadEnds.length > 0;
    if (rf.some((x) => x.fluid === "vapor")) {
      hudRoute.textContent = "Raw Vapor Bypass!";
      hudRoute.className = "metric-val danger";
    } else if (rf.some((x) => x.fluid === "elixir") && !hasDead) {
      hudRoute.textContent = state.flowing ? "Purifying..." : "Elixir Route Ready";
      hudRoute.className = "metric-val ok";
    } else if (hasDead) {
      hudRoute.textContent = "Blocked Path";
      hudRoute.className = "metric-val warn";
    } else {
      hudRoute.textContent = "Unrouted";
      hudRoute.className = "metric-val warn";
    }

    // Hazards status
    if (lvl.id === 1) {
      hudHazards.textContent = "Clear";
      hudHazards.className = "metric-val ok";
    } else {
      const fogPct = Math.round((state.fogDensity / Math.max(0.01, lvl.fogMax)) * 100);
      const surgeDanger = isSurgeNearActiveExposed();
      if (surgeDanger) {
        hudHazards.textContent = "⚡ Surge Crossing!";
        hudHazards.className = "metric-val danger";
      } else if (lvl.fogMax > 0.4) {
        hudHazards.textContent = `Fog ${Math.min(100, fogPct)}%`;
        hudHazards.className = "metric-val " + (fogPct > 65 ? "violet" : "warn");
      } else {
        hudHazards.textContent = "Surges Active";
        hudHazards.className = "metric-val warn";
      }
    }
  }

  function isSurgeNearActiveExposed() {
    for (const s of state.surges) {
      for (const ex of state.network.exposedActive) {
        if (ex.c === s.col && Math.abs(s.rowPos - ex.r) < 0.42) {
          return true;
        }
      }
    }
    return false;
  }

  function triggerVictory() {
    state.screen = "victory";
    state.flowing = false;
    sound.playVictory();

    const lvl = LEVELS[state.levelIndex];
    const clearTime = state.elapsed;
    let isNewBest = false;
    if (saveData.bestTimes[lvl.id] == null || clearTime < saveData.bestTimes[lvl.id]) {
      saveData.bestTimes[lvl.id] = Number(clearTime.toFixed(2));
      isNewBest = true;
    }
    if (lvl.id < LEVELS.length && saveData.unlockedLevel < lvl.id + 1) {
      saveData.unlockedLevel = lvl.id + 1;
    }
    writeSave(saveData);

    resultBadge.className = "result-badge win";
    resultBadge.textContent = isNewBest ? "★ New Best Time!" : "Elixir Isolated";
    resultTitle.textContent = `${lvl.name} Complete!`;
    resultMsg.textContent =
      lvl.id < LEVELS.length
        ? `Pure elixir safely condensed and routed! Level ${lvl.id + 1} is now unlocked.`
        : "Master Alchemist! You conquered the Fogbound Distillery and isolated pure elixir under pressure.";

    resultStats.innerHTML = `
      <div class="stat-pill">Clear Time: <b>${clearTime.toFixed(1)}s</b></div>
      <div class="stat-pill">Time Left: <b>${state.timeRemaining.toFixed(1)}s</b></div>
    `;

    if (lvl.id < LEVELS.length) {
      btnResultNext.style.display = "inline-flex";
      btnResultNext.textContent = `Next: Level ${lvl.id + 1} →`;
    } else {
      btnResultNext.style.display = "none";
    }

    resultOverlay.classList.remove("hidden");
    syncControlsUI();
  }

  function triggerDefeat(type, reason) {
    state.screen = "defeat";
    state.flowing = false;
    state.defeatType = type;
    state.defeatReason = reason;
    if (type === "Voltage Surge") sound.playSurgeZap();
    else sound.playDefeat();

    const lvl = LEVELS[state.levelIndex];
    resultBadge.className = "result-badge lose";
    resultBadge.textContent = type;
    resultTitle.textContent = `${lvl.name} Failed`;
    resultMsg.textContent = reason;

    resultStats.innerHTML = `
      <div class="stat-pill">Cause: <b>${type}</b></div>
      <div class="stat-pill">Time Elapsed: <b>${state.elapsed.toFixed(1)}s</b></div>
    `;
    btnResultNext.style.display = "none";
    resultOverlay.classList.remove("hidden");
    syncControlsUI();
  }

  /* =========================================================================
   * SIMULATION LOOP
   * ========================================================================= */
  function spawnSpark(x, y, color, count = 4) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 30 + Math.random() * 80;
      state.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 2 + Math.random() * 2.5,
        color,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7
      });
    }
  }

  function updateSimulation(dt) {
    // Update particles
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }

    if (state.screen !== "playing") return;

    const lvl = LEVELS[state.levelIndex];
    state.elapsed += dt;
    state.timeRemaining = Math.max(0, state.timeRemaining - dt);

    if (state.timeRemaining <= 0) {
      triggerDefeat("Time Ran Out", "The substation timer expired before pure elixir filled the target flask!");
      return;
    }

    // Fog buildup
    if (lvl.fogMax > 0) {
      state.fogDensity = Math.min(lvl.fogMax, (state.elapsed / lvl.fogRampSec) * lvl.fogMax);
    }

    // Moving voltage surges
    for (const s of state.surges) {
      const wave = 0.5 - 0.5 * Math.cos(((state.elapsed + s.phase) / s.period) * Math.PI * 2);
      s.rowPos = s.minRow + wave * (s.maxRow - s.minRow);
    }

    const { tileSize, originX, originY } = getGridMetrics();

    // Check surge collision with actively flowing exposed conduits
    if (state.flowing && isSurgeNearActiveExposed()) {
      const s = state.surges[0];
      spawnSpark(originX + (s.col + 0.5) * tileSize, originY + (s.rowPos + 0.5) * tileSize, "#a78bfa", 24);
      triggerDefeat("Voltage Surge", "An arcing voltage surge struck an exposed conduit while plasma was flowing!");
      return;
    }

    // Cool inactive flasks gently; process active flow into reached flasks
    const reachedSet = new Set(state.network.reachedFlasks.map((rf) => rf.cell));

    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const cell = state.grid[r][c];
        if (cell.type !== "flask") continue;
        if (!state.flowing || !reachedSet.has(cell)) {
          cell.temp = Math.max(26, cell.temp - 10 * dt);
          cell.wrongFill = Math.max(0, cell.wrongFill - 35 * dt);
        }
      }
    }

    if (state.flowing) {
      // Dead end steam sparks
      if (state.network.deadEnds.length > 0 && Math.random() < dt * 8) {
        const de = state.network.deadEnds[0];
        const cx = originX + (de.c + 0.5 + de.dir.dc * 0.4) * tileSize;
        const cy = originY + (de.r + 0.5 + de.dir.dr * 0.4) * tileSize;
        spawnSpark(cx, cy, "#fb923c", 3);
      }

      for (const rf of state.network.reachedFlasks) {
        const f = rf.cell;
        const fx = originX + (rf.c + 0.5) * tileSize;
        const fy = originY + (rf.r + 0.5) * tileSize;

        if (rf.fluid === "vapor") {
          // Raw vapor bypasses Alembic -> spikes temperature!
          f.temp += 48 * dt;
          sound.playWarning();
          if (Math.random() < dt * 10) spawnSpark(fx, fy, "#fb923c", 3);
          if (f.temp >= f.maxTemp) {
            spawnSpark(fx, fy, "#f43f5e", 24);
            triggerDefeat("Overheating", `Uncondensed raw vapor overheated ${f.name} past ${f.maxTemp}°C!`);
            return;
          }
        } else {
          // Pure elixir
          if (!f.isTarget) {
            f.wrongFill += 145 * dt;
            f.temp += 18 * dt;
            sound.playWarning();
            if (Math.random() < dt * 10) spawnSpark(fx, fy, "#f43f5e", 3);
            if (f.wrongFill >= 100) {
              triggerDefeat("Wrong Route", `Pure elixir was routed into the wrong flask (${f.name}) instead of the target flask!`);
              return;
            }
          } else {
            f.fill = Math.min(100, f.fill + 44 * dt);
            f.temp += 6.5 * dt;
            sound.playPurifyPulse(f.fill / 100);
            if (Math.random() < dt * 8) spawnSpark(fx, fy, "#22d3ee", 2);
            if (f.temp >= f.maxTemp) {
              triggerDefeat("Overheating", `${f.name} exceeded its ${f.maxTemp}°C thermal limit!`);
              return;
            }
            if (f.fill >= 100) {
              spawnSpark(fx, fy, "#34d399", 26);
              triggerVictory();
              return;
            }
          }
        }
      }
    }

    syncControlsUI();
  }

  /* =========================================================================
   * CANVAS RENDERING
   * ========================================================================= */
  function drawRoundedRect(x, y, w, h, r) {
    ctx.beginPath();
    if (typeof ctx.roundRect === "function") {
      ctx.roundRect(x, y, w, h, r);
      return;
    }
    const rad = Math.min(r, w / 2, h / 2);
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function renderScene() {
    const nowSec = performance.now() * 0.001;
    const { tileSize, originX, originY, gridW, gridH } = getGridMetrics();

    // Substation floor backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
    bg.addColorStop(0, "#070f1d");
    bg.addColorStop(1, "#040811");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    // Subtle blueprint grid lines
    ctx.strokeStyle = "rgba(56, 189, 248, 0.05)";
    ctx.lineWidth = 1;
    for (let x = 0; x < LOGICAL_W; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, LOGICAL_H);
      ctx.stroke();
    }
    for (let y = 0; y < LOGICAL_H; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(LOGICAL_W, y);
      ctx.stroke();
    }

    // Board tray frame
    ctx.fillStyle = "rgba(10, 19, 34, 0.9)";
    ctx.strokeStyle = "rgba(217, 130, 43, 0.35)";
    ctx.lineWidth = 2;
    drawRoundedRect(originX - 14, originY - 14, gridW + 28, gridH + 28, 18);
    ctx.fill();
    ctx.stroke();

    // Draw Voltage Surge rails behind tiles
    for (const s of state.surges) {
      const rx = originX + (s.col + 0.5) * tileSize;
      const ry0 = originY + (s.minRow + 0.5) * tileSize;
      const ry1 = originY + (s.maxRow + 0.5) * tileSize;
      ctx.save();
      ctx.strokeStyle = "rgba(167, 139, 250, 0.32)";
      ctx.lineWidth = 4;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.moveTo(rx, ry0);
      ctx.lineTo(rx, ry1);
      ctx.stroke();
      ctx.restore();
    }

    // Draw Grid Tiles
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        drawTile(r, c, state.grid[r][c], originX + c * tileSize, originY + r * tileSize, tileSize, nowSec);
      }
    }

    // Draw Dead-end warning sparks
    if (state.flowing) {
      for (const de of state.network.deadEnds) {
        const dx = originX + (de.c + 0.5 + de.dir.dc * 0.44) * tileSize;
        const dy = originY + (de.r + 0.5 + de.dir.dr * 0.44) * tileSize;
        ctx.save();
        ctx.fillStyle = "#fb923c";
        ctx.shadowColor = "#fb923c";
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(dx, dy, 5 + Math.sin(nowSec * 16) * 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Draw Moving Voltage Surge Arcs on top of exposed conduits
    for (const s of state.surges) {
      const sx = originX + (s.col + 0.5) * tileSize;
      const sy = originY + (s.rowPos + 0.5) * tileSize;
      ctx.save();
      ctx.shadowColor = "#a78bfa";
      ctx.shadowBlur = 22;
      ctx.fillStyle = "rgba(167, 139, 250, 0.25)";
      ctx.beginPath();
      ctx.arc(sx, sy, tileSize * 0.34, 0, Math.PI * 2);
      ctx.fill();

      // Jagged electric ring
      ctx.strokeStyle = "#e9d5ff";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let a = 0; a <= 12; a++) {
        const ang = (a / 12) * Math.PI * 2 + nowSec * 5;
        const rad = tileSize * (0.2 + (a % 2) * 0.11);
        const px = sx + Math.cos(ang) * rad;
        const py = sy + Math.sin(ang) * rad;
        if (a === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = "#f5f3ff";
      ctx.font = "bold 12px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("⚡", sx, sy + 4);
      ctx.restore();
    }

    // Draw Drifting Fog (heaviest over flask columns in Level 3)
    if (state.fogDensity > 0.01) {
      const fogStartX = originX + (state.cols - 2.3) * tileSize;
      const fogGrad = ctx.createLinearGradient(fogStartX - 60, 0, originX + gridW + 30, 0);
      fogGrad.addColorStop(0, "rgba(14, 30, 38, 0)");
      fogGrad.addColorStop(0.45, `rgba(18, 42, 48, ${state.fogDensity * 0.88})`);
      fogGrad.addColorStop(1, `rgba(16, 36, 42, ${state.fogDensity})`);
      ctx.fillStyle = fogGrad;
      ctx.fillRect(fogStartX - 60, originY - 14, gridW + 74 - (fogStartX - 60 - originX), gridH + 28);

      // Swirling fog puffs
      ctx.save();
      for (let i = 0; i < 6; i++) {
        const fx = originX + (state.cols - 1.2 + Math.sin(nowSec * 0.6 + i) * 0.6) * tileSize;
        const fy = originY + ((i + 0.5) / 6) * gridH + Math.cos(nowSec * 0.8 + i * 1.4) * 14;
        ctx.fillStyle = `rgba(148, 197, 190, ${state.fogDensity * 0.24})`;
        ctx.beginPath();
        ctx.ellipse(fx, fy, tileSize * 0.72, tileSize * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Draw Particles
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Tutorial / Status Banner
    drawBanner();
  }

  function drawTile(r, c, cell, x, y, size, nowSec) {
    const cx = x + size / 2;
    const cy = y + size / 2;
    const isCursor = state.screen === "playing" && state.cursor.r === r && state.cursor.c === c;
    const netInfo = state.network.visited.get(`${r},${c}`);

    // Tile base plate
    ctx.save();
    ctx.fillStyle = cell.type === "blocker" ? "#0b1424" : "#112036";
    drawRoundedRect(x + 4, y + 4, size - 8, size - 8, 12);
    ctx.fill();

    if (cell.exposed) {
      ctx.strokeStyle = "rgba(167, 139, 250, 0.85)";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = isCursor ? "#fbbf24" : "rgba(125, 211, 252, 0.16)";
      ctx.lineWidth = isCursor ? 3 : 1;
      ctx.stroke();
    }

    if (cell.type === "blocker") {
      // Relay pillar details
      ctx.fillStyle = "#182842";
      drawRoundedRect(x + 16, y + 16, size - 32, size - 32, 8);
      ctx.fill();
      ctx.restore();
      return;
    }

    // Draw pipe arms
    const mask = getCellMask(cell);
    const armLen = size * 0.5;
    const pipeW = Math.max(12, size * 0.22);

    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Outer metallic pipe casing
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = pipeW + 6;
    drawMaskArms(cx, cy, armLen, mask);

    // Inner pipe core (colored by vapor / elixir / preview / idle)
    let coreColor = "#1e293b";
    if (netInfo) {
      if (state.flowing) {
        coreColor = netInfo.fluid === "elixir" ? "#22d3ee" : "#fb923c";
      } else {
        coreColor = netInfo.fluid === "elixir" ? "rgba(34, 211, 238, 0.45)" : "rgba(251, 146, 60, 0.45)";
      }
    }
    ctx.strokeStyle = coreColor;
    ctx.lineWidth = pipeW - 2;
    drawMaskArms(cx, cy, armLen, mask);

    // Animated flow pulse dots when open
    if (netInfo && state.flowing) {
      ctx.fillStyle = "#ffffff";
      const t = (nowSec * 2.5) % 1;
      for (const d of DIRS) {
        if (mask & d.bit) {
          const px = cx + d.dc * armLen * t;
          const py = cy + d.dr * armLen * t;
          ctx.beginPath();
          ctx.arc(px, py, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Special station renderings
    if (cell.type === "source") {
      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, size * 0.34);
      grad.addColorStop(0, "#fef08a");
      grad.addColorStop(0.6, "#fb923c");
      grad.addColorStop(1, "#7c2d12");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 10.5px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("VAPOR", cx, cy + 4);
    } else if (cell.type === "alembic") {
      // Copper boiler + cyan condenser dome
      ctx.fillStyle = "#0f172a";
      ctx.strokeStyle = "#d9822b";
      ctx.lineWidth = 3;
      drawRoundedRect(x + 12, y + 12, size - 24, size - 24, 14);
      ctx.fill();
      ctx.stroke();

      const aGrad = ctx.createLinearGradient(x + 14, y, x + size - 14, y);
      aGrad.addColorStop(0, "#fb923c");
      aGrad.addColorStop(0.5, "#fbbf24");
      aGrad.addColorStop(1, "#22d3ee");
      ctx.fillStyle = aGrad;
      ctx.beginPath();
      ctx.arc(cx, cy - 2, size * 0.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#eef6ff";
      ctx.font = "800 9.5px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("ALEMBIC", cx, y + size - 15);
    } else if (cell.type === "flask") {
      drawFlaskTile(cell, x, y, size, nowSec);
    }

    if (cell.exposed) {
      ctx.fillStyle = "#ddd6fe";
      ctx.font = "800 9px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("EXPOSED", cx, y + 14);
    }

    ctx.restore();
  }

  function drawMaskArms(cx, cy, len, mask) {
    ctx.beginPath();
    for (const d of DIRS) {
      if (mask & d.bit) {
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + d.dc * len, cy + d.dr * len);
      }
    }
    ctx.stroke();
  }

  function drawFlaskTile(cell, x, y, size, nowSec) {
    const cx = x + size / 2;
    const cy = y + size / 2;
    const fw = size * 0.46;
    const fh = size * 0.52;
    const fx = cx - fw / 2;
    const fy = cy - fh / 2 + 2;

    // Glass flask vessel
    ctx.fillStyle = "rgba(10, 22, 38, 0.9)";
    ctx.strokeStyle = cell.isTarget ? "#34d399" : "#64748b";
    ctx.lineWidth = cell.isTarget ? 3 : 2;
    drawRoundedRect(fx, fy, fw, fh, 10);
    ctx.fill();
    ctx.stroke();

    // Liquid fill
    const fillPct = cell.isTarget ? cell.fill / 100 : cell.wrongFill / 100;
    if (fillPct > 0) {
      const lh = Math.max(4, (fh - 6) * Math.min(1, fillPct));
      ctx.fillStyle = cell.isTarget ? "#22d3ee" : "#f43f5e";
      drawRoundedRect(fx + 3, fy + fh - 3 - lh, fw - 6, lh, 6);
      ctx.fill();
    }

    // Target Beacon vs Wrong Sump X (this gets hidden by Fog in Level 3!)
    if (cell.isTarget) {
      const pulse = 0.7 + 0.3 * Math.sin(nowSec * 5);
      ctx.fillStyle = `rgba(52, 211, 153, ${pulse})`;
      ctx.font = "800 10px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("★ TARGET", cx, y + 15);
    } else {
      ctx.fillStyle = "#fda4af";
      ctx.font = "800 10px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("✕ WRONG", cx, y + 15);
    }

    // Temperature readout
    const hot = cell.temp > 75;
    ctx.fillStyle = hot ? "#fda4af" : "#eef6ff";
    ctx.font = "bold 10.5px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`${Math.round(cell.temp)}°C`, cx, cy + 4);
    ctx.fillStyle = "#93b4d4";
    ctx.font = "600 9.5px Segoe UI, sans-serif";
    ctx.fillText(cell.isTarget ? `${Math.round(cell.fill)}%` : "No Vapor", cx, y + size - 10);
  }

  function drawBanner() {
    if (state.screen !== "playing") return;
    const lvl = LEVELS[state.levelIndex];
    let text = "";
    if (lvl.id === 1) {
      const hasRoute = state.network.reachedFlasks.some((f) => f.fluid === "elixir");
      if (!hasRoute) {
        text = "Tutorial: Click conduits (or use Arrows + E) to connect Vapor -> Alembic -> Pure Vessel!";
      } else if (!state.flowing) {
        text = "Path ready! Press SPACE or click 'Start Flow' below to purify the elixir.";
      } else {
        text = "Pure cyan elixir is filling the vessel! Keep routing clean until 100%.";
      }
    } else if (lvl.id === 2) {
      text = "Route through the Alembic (avoid top bypass!), dodge the ⚡ Surge on Exposed tile, avoid Waste Sump!";
    } else {
      text = "Spot the ★ TARGET flask before thick fog rolls in! Dodge dual ⚡ Surges and keep heat < 100°C.";
    }

    ctx.save();
    ctx.fillStyle = "rgba(7, 15, 29, 0.88)";
    ctx.strokeStyle = "rgba(34, 211, 238, 0.5)";
    ctx.lineWidth = 1.5;
    drawRoundedRect(LOGICAL_W / 2 - 360, 14, 720, 34, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#bae6fd";
    ctx.font = "700 12.5px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(text, LOGICAL_W / 2, 35);
    ctx.restore();
  }

  /* =========================================================================
   * RESPONSIVE CANVAS & INPUT HANDLERS
   * ========================================================================= */
  function resizeCanvas() {
    const wrap = canvas.parentElement;
    const rect = wrap.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const aspect = LOGICAL_W / LOGICAL_H;

    let drawW = rect.width;
    let drawH = rect.width / aspect;
    if (drawH > rect.height) {
      drawH = rect.height;
      drawW = drawH * aspect;
    }

    canvas.style.width = `${Math.floor(drawW)}px`;
    canvas.style.height = `${Math.floor(drawH)}px`;
    canvas.width = Math.floor(LOGICAL_W * dpr);
    canvas.height = Math.floor(LOGICAL_H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (state.screen !== "playing") return;
    const rect = canvas.getBoundingClientRect();
    const lx = ((e.clientX - rect.left) / rect.width) * LOGICAL_W;
    const ly = ((e.clientY - rect.top) / rect.height) * LOGICAL_H;
    const { tileSize, originX, originY } = getGridMetrics();

    const c = Math.floor((lx - originX) / tileSize);
    const r = Math.floor((ly - originY) / tileSize);
    if (r >= 0 && r < state.rows && c >= 0 && c < state.cols) {
      state.cursor = { r, c };
      rotateTile(r, c, 1);
    }
  });

  window.addEventListener("keydown", (e) => {
    const key = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
      e.preventDefault();
    }

    if (key === "m") {
      toggleMute();
      return;
    }
    if (key === "r" && state.screen !== "title") {
      startLevel(state.levelIndex);
      return;
    }
    if (key === "escape" && state.screen !== "title") {
      showTitleScreen();
      return;
    }

    if (state.screen === "victory" && (key === "enter" || key === " ")) {
      if (state.levelIndex + 1 < LEVELS.length) startLevel(state.levelIndex + 1);
      else showTitleScreen();
      return;
    }
    if (state.screen === "defeat" && (key === "enter" || key === " ")) {
      startLevel(state.levelIndex);
      return;
    }

    if (state.screen !== "playing") return;

    if (key === "arrowup" || key === "w") state.cursor.r = Math.max(0, state.cursor.r - 1);
    else if (key === "arrowdown" || key === "s") state.cursor.r = Math.min(state.rows - 1, state.cursor.r + 1);
    else if (key === "arrowleft" || key === "a") state.cursor.c = Math.max(0, state.cursor.c - 1);
    else if (key === "arrowright" || key === "d") state.cursor.c = Math.min(state.cols - 1, state.cursor.c + 1);
    else if (key === "e" || key === "enter") rotateTile(state.cursor.r, state.cursor.c, 1);
    else if (key === "q") rotateTile(state.cursor.r, state.cursor.c, -1);
    else if (key === " ") toggleFlow();
  });

  btnRotateCCW.addEventListener("click", () => rotateTile(state.cursor.r, state.cursor.c, -1));
  btnRotateCW.addEventListener("click", () => rotateTile(state.cursor.r, state.cursor.c, 1));
  btnFlowToggle.addEventListener("click", toggleFlow);

  btnMute.addEventListener("click", toggleMute);
  btnTitleMute.addEventListener("click", toggleMute);
  btnRestart.addEventListener("click", () => {
    if (state.screen !== "title") startLevel(state.levelIndex);
  });
  btnMenu.addEventListener("click", showTitleScreen);

  btnResultNext.addEventListener("click", () => {
    if (state.levelIndex + 1 < LEVELS.length) startLevel(state.levelIndex + 1);
  });
  btnResultRetry.addEventListener("click", () => startLevel(state.levelIndex));
  btnResultMenu.addEventListener("click", showTitleScreen);

  btnResetSave.addEventListener("click", () => {
    saveData = { unlockedLevel: 1, bestTimes: {}, muted: sound.muted };
    writeSave(saveData);
    renderLevelCards();
  });

  window.addEventListener("resize", resizeCanvas);

  /* =========================================================================
   * MAIN LOOP
   * ========================================================================= */
  let lastFrame = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    updateSimulation(dt);
    if (state.screen === "playing") updateHUD();
    renderScene();
    requestAnimationFrame(frame);
  }

  // Boot preview grid behind title overlay
  state.grid = LEVELS[0].buildGrid();
  state.rows = LEVELS[0].rows;
  state.cols = LEVELS[0].cols;
  evaluateNetwork();
  updateMuteUI();
  renderLevelCards();
  syncControlsUI();
  resizeCanvas();
  requestAnimationFrame(frame);
})();
