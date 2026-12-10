// 3D Urban Fluctuation-Physics City Simulation Engine (60fps Custom 3D Perspective/Isometric Renderer)
// Simulates two twin 3D urban neighbourhoods (District A vs. District B) with identical 60% average activity
// under continuous-time Glauber transition dynamics, 3D street-grid routing, and 3D power-outage blackouts.

(function () {
  "use strict";

  const N_PER_CITY = 80; // 160 3D urban residents total (exact 40% / 60% integer split in District B)
  const CYCLE_DAYS = 28;

  function mulberry32(a) {
    return function () {
      let t = (a += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function oddsShifted(r, hField) {
    if (r <= 0.001) return 0.001;
    if (r >= 0.999) return 0.999;
    const k = Math.exp(hField);
    return (k * r) / (1 - r + k * r);
  }

  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function setupHiDPICanvas(canvas, logicalH) {
    if (!canvas || !canvas.parentElement) return null;
    const rect = canvas.parentElement.getBoundingClientRect();
    const w = Math.max(280, Math.floor(rect.width));
    const h = logicalH;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.25);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  const world = {
    playing: true,
    holdContinuousShock: false,
    dayFloat: 5.5, // 0..10 => Day -10..-1; 10..17 => Outage Day 0..6; 17..28 => Day +1..+11
    shockMag: 1.00, // -h = 1.00 matches new fig_1_framework_en.png Panel c (24.4 pp vs 11.5 pp!)
    mu: 0.60, // 60% average local activity
    polarization: 1.00, // 40% at r=0.15, 60% at r=0.90 => V=0.135, E=0.105
    currentFieldH: 0.0,
    shockWaveAnim: 0.0,
    wasInOutage: false,
    // 3D Camera state
    camYaw: -0.52, // radians (-30 deg isometric angle)
    camPitch: 0.72, // radians (~41 deg elevation)
    camZoom: 1.04,
    autoOrbit: false,
    dragging: false,
    dragStartX: 0,
    dragStartY: 0,
    yawStart: 0,
    pitchStart: 0,
    // Scene entities
    buildings: [],
    trees: [],
    carsOutside: [],
    agentsA: [],
    agentsB: [],
    selectedAgent: null,
    history: [],
    historyTimer: 0,
    lastTs: 0,
    onParamsChange: null
  };

  // Build 3D Twin-District City Architecture
  // World coordinates: X in [-240, +240] (West = District A [-225..-22], East = District B [+22..+225])
  //                    Z in [-135, +135] (South Z > +22 = Residential Homes; North Z < -18 = Commercial Local Activity; Z ~ -132 = Outside Highway)
  //                    Y >= 0 is vertical height upward
  function initCity3DGeometry() {
    const rng = mulberry32(20261207);
    world.buildings = [];
    world.trees = [];
    world.carsOutside = [];

    const buildDistrict = (cityKey, xCenter) => {
      // 1. South Residential Quarter ("Home" - 15 warm residential houses / low-rise apartments)
      const homeCols = [-74, -37, 0, 37, 74];
      const homeRows = [44, 76, 108];
      let hIdx = 0;
      homeRows.forEach((rz) => {
        homeCols.forEach((rx) => {
          const w = 21 + (rng() - 0.5) * 3;
          const d = 18 + (rng() - 0.5) * 3;
          const h = 11 + rng() * 11; // 2-4 story residential buildings
          world.buildings.push({
            id: `${cityKey}-H-${hIdx++}`,
            city: cityKey,
            zone: "home",
            x: xCenter + rx,
            z: rz,
            w,
            d,
            h,
            floors: Math.max(2, Math.round(h / 5.2)),
            seed: rng()
          });
        });
      });

      // 2. North Local Activity Quarter ("Local activity" - 15 commercial/office/amenity towers)
      const locCols = [-74, -37, 0, 37, 74];
      const locRows = [-32, -66, -100];
      let lIdx = 0;
      locRows.forEach((lz, rIdx) => {
        locCols.forEach((lx, cIdx) => {
          const isCoreTower = (cIdx === 1 || cIdx === 2 || cIdx === 3) && rIdx <= 1;
          const w = 23 + (rng() - 0.5) * 3;
          const d = 21 + (rng() - 0.5) * 3;
          const h = isCoreTower ? 36 + rng() * 28 : 20 + rng() * 18;
          world.buildings.push({
            id: `${cityKey}-L-${lIdx++}`,
            city: cityKey,
            zone: "local",
            x: xCenter + lx,
            z: lz,
            w,
            d,
            h,
            floors: Math.max(3, Math.round(h / 5.5)),
            seed: rng()
          });
        });
      });

      // 3. Green Park Belt & Switching Threshold Trees (Z = +8, separating Home and Local Activity!)
      for (let tx = -86; tx <= 86; tx += 21.5) {
        world.trees.push({
          city: cityKey,
          x: xCenter + tx + (rng() - 0.5) * 3,
          z: 8 + (rng() - 0.5) * 4,
          h: 9 + rng() * 4.5,
          r: 4.2 + rng() * 1.3
        });
      }
    };

    buildDistrict("A", -124);
    buildDistrict("B", 124);

    // 4. Perimeter "Outside travel" expressway vehicles (Z = -132)
    for (let c = 0; c < 8; c++) {
      world.carsOutside.push({
        x: -230 + c * 62,
        z: c % 2 === 0 ? -128 : -134,
        dir: c % 2 === 0 ? 1 : -1,
        speed: 32 + (c % 3) * 9
      });
    }
  }

  function buildCityRates(mu, pol, count, seed) {
    const rng = mulberry32(seed);
    const rates = [];
    const lowPole = clamp(0.15 * (mu / 0.60), 0.05, mu - 0.06);
    const highPole = clamp(1 - (1 - 0.90) * ((1 - mu) / 0.40), mu + 0.06, 0.96);
    const wHigh = clamp((mu - lowPole) / Math.max(1e-6, highPole - lowPole), 0.05, 0.95);
    const nHigh = Math.round(wHigh * count);

    for (let i = 0; i < count; i++) {
      const jitter = (rng() - 0.5) * 0.014;
      const rHomo = clamp(mu + jitter, 0.04, 0.96);
      const rBimodal = i < nHigh
        ? clamp(highPole + (rng() - 0.5) * 0.010, 0.05, 0.97)
        : clamp(lowPole + (rng() - 0.5) * 0.010, 0.03, 0.95);
      rates.push(rHomo * (1 - pol) + rBimodal * pol);
    }
    const meanNow = rates.reduce((a, b) => a + b, 0) / count;
    const shift = mu - meanNow;
    return rates.map((r) => clamp(r + shift, 0.03, 0.97));
  }

  function initAgents(preserveStates) {
    const ratesA = buildCityRates(world.mu, 0.02, N_PER_CITY, 101);
    const ratesB = buildCityRates(world.mu, world.polarization, N_PER_CITY, 202);

    const homesA = world.buildings.filter((b) => b.city === "A" && b.zone === "home");
    const localsA = world.buildings.filter((b) => b.city === "A" && b.zone === "local");
    const homesB = world.buildings.filter((b) => b.city === "B" && b.zone === "home");
    const localsB = world.buildings.filter((b) => b.city === "B" && b.zone === "local");

    const makeCityAgents = (rates, cityKey, homes, locals, prevList, seed) => {
      const rng = mulberry32(seed);
      const xCenter = cityKey === "A" ? -124 : 124;
      const avenueXs = [-55.5, -18.5, 18.5, 55.5].map((dx) => xCenter + dx);

      return rates.map((r, idx) => {
        const prev = preserveStates && prevList && prevList[idx] ? prevList[idx] : null;
        const hb = homes[idx % homes.length];
        const lb = locals[(idx * 7 + 3) % locals.length];
        // Pick nearest North-South avenue between home and local building
        const aveX = avenueXs[idx % avenueXs.length];
        const pEq = oddsShifted(r, world.currentFieldH);
        const initSigma = prev ? prev.sigma : (rng() < pEq ? 1 : 0);
        const initS = prev ? prev.s : (initSigma === 1 ? 0.90 + rng() * 0.08 : 0.04 + rng() * 0.08);
        return {
          id: `${cityKey}-${idx + 1}`,
          city: cityKey,
          idx,
          r,
          h0: Math.log(r / (1 - r)),
          chi: r * (1 - r),
          hx: hb.x + (rng() - 0.5) * 8,
          hz: hb.z - hb.d * 0.55,
          lx: lb.x + (rng() - 0.5) * 8,
          lz: lb.z + lb.d * 0.55,
          aveX: aveX + (rng() - 0.5) * 3.5,
          sigma: initSigma,
          s: initS,
          phase: rng() * Math.PI * 2,
          freq: 2.1 + rng() * 2.2,
          shockFlash: prev ? prev.shockFlash : 0,
          trail3D: prev ? prev.trail3D : [],
          wx: hb.x,
          wz: hb.z,
          screenX: 0,
          screenY: 0
        };
      });
    };

    const prevSelId = world.selectedAgent ? world.selectedAgent.id : null;
    world.agentsA = makeCityAgents(ratesA, "A", homesA, localsA, world.agentsA, 1111);
    world.agentsB = makeCityAgents(ratesB, "B", homesB, localsB, world.agentsB, 2222);

    if (prevSelId) {
      world.selectedAgent =
        world.agentsA.find((a) => a.id === prevSelId) ||
        world.agentsB.find((a) => a.id === prevSelId) ||
        pickDefaultAgent();
    } else {
      world.selectedAgent = pickDefaultAgent();
    }
  }

  // Evaluate 3D street-grid path position (wx, wz) along reaction coordinate s in [0, 1]
  // Segment 1 (s in 0..0.22): Home front door -> N-S Avenue at hz
  // Segment 2 (s in 0.22..0.78): N-S Avenue from hz across Switching Boulevard (Z=8) to lz
  // Segment 3 (s in 0.78..1.00): N-S Avenue at lz -> Commercial tower plaza
  function evalStreetPath3D(a, sVal) {
    const s = clamp(sVal, 0, 1);
    if (s <= 0.22) {
      const u = s / 0.22;
      return { x: a.hx + (a.aveX - a.hx) * u, z: a.hz };
    } else if (s <= 0.78) {
      const u = (s - 0.22) / 0.56;
      return { x: a.aveX, z: a.hz + (a.lz - a.hz) * u };
    } else {
      const u = (s - 0.78) / 0.22;
      return { x: a.aveX + (a.lx - a.aveX) * u, z: a.lz };
    }
  }

  function pickDefaultAgent() {
    let best = world.agentsA[0];
    let bestDiff = 99;
    world.agentsA.forEach((a) => {
      const d = Math.abs(a.r - 0.60);
      if (d < bestDiff) {
        bestDiff = d;
        best = a;
      }
    });
    return best;
  }

  function selectArchetype(targetR) {
    const pool = targetR > 0.35 && targetR < 0.75 ? world.agentsA : world.agentsB.concat(world.agentsA);
    let best = pool[0];
    let bestDiff = 99;
    pool.forEach((a) => {
      const d = Math.abs(a.r - targetR);
      if (d < bestDiff) {
        bestDiff = d;
        best = a;
      }
    });
    world.selectedAgent = best;
  }

  function computeEnsembleStats(agents, hField) {
    const n = agents.length;
    const mu = agents.reduce((acc, a) => acc + a.r, 0) / n;
    const E = agents.reduce((acc, a) => acc + a.chi, 0) / n;
    const V = agents.reduce((acc, a) => acc + (a.r - mu) * (a.r - mu), 0) / n;
    const liveShare = agents.reduce((acc, a) => acc + (a.s > 0.5 ? 1 : 0), 0) / n;
    const eqShare = agents.reduce((acc, a) => acc + oddsShifted(a.r, hField), 0) / n;
    return { mu, E, V, liveShare, eqShare };
  }

  function stepPhysics(dt) {
    if (world.autoOrbit && !world.dragging) {
      world.camYaw += dt * 0.16;
    }

    if (world.playing && !world.holdContinuousShock) {
      world.dayFloat = (world.dayFloat + dt * 1.38) % CYCLE_DAYS;
    }

    const inOutageWindow = world.holdContinuousShock || (world.dayFloat >= 10.0 && world.dayFloat < 17.0);
    if (inOutageWindow && !world.wasInOutage) {
      world.shockWaveAnim = 0.01;
    }
    world.wasInOutage = inOutageWindow;

    if (world.shockWaveAnim > 0) {
      world.shockWaveAnim += dt * 1.2;
      if (world.shockWaveAnim > 1.3) world.shockWaveAnim = 0;
    }

    const targetField = inOutageWindow ? -world.shockMag : 0.0;
    world.currentFieldH += (targetField - world.currentFieldH) * Math.min(1, dt * 7.5);

    // Move highway outside-travel cars
    world.carsOutside.forEach((car) => {
      car.x += car.dir * car.speed * dt;
      if (car.x > 245) car.x = -245;
      if (car.x < -245) car.x = 245;
    });

    const nu0 = 1.6;
    const updateAgent = (a) => {
      const pTarget = oddsShifted(a.r, world.currentFieldH);
      a.phase += dt * a.freq;

      if (a.sigma === 1) {
        const rateToHome = nu0 * (1 - pTarget);
        if (Math.random() < 1 - Math.exp(-rateToHome * dt)) {
          a.sigma = 0;
          if (world.currentFieldH < -0.22 && a.r > 0.25) {
            a.shockFlash = 1.0;
          }
        }
      } else {
        const rateToLocal = nu0 * pTarget;
        if (Math.random() < 1 - Math.exp(-rateToLocal * dt)) {
          a.sigma = 1;
        }
      }

      const targetS = a.sigma === 1 ? 0.94 : 0.06;
      const thermalJitter = Math.sin(a.phase) * Math.sqrt(a.chi) * 0.14;
      a.s += (clamp(targetS + thermalJitter, 0.01, 0.99) - a.s) * Math.min(1, dt * 4.2);

      const pos = evalStreetPath3D(a, a.s);
      a.wx = pos.x;
      a.wz = pos.z;

      a.trail3D.push({ x: a.wx, z: a.wz });
      if (a.trail3D.length > 8) a.trail3D.shift();

      if (a.shockFlash > 0) {
        a.shockFlash = Math.max(0, a.shockFlash - dt * 0.85);
      }
    };

    world.agentsA.forEach(updateAgent);
    world.agentsB.forEach(updateAgent);

    world.historyTimer += dt;
    if (world.historyTimer >= 0.065) {
      world.historyTimer = 0;
      const stA = computeEnsembleStats(world.agentsA, world.currentFieldH);
      const stB = computeEnsembleStats(world.agentsB, world.currentFieldH);
      world.history.push({
        lA: stA.liveShare,
        lB: stB.liveShare,
        eqA: stA.eqShare,
        eqB: stB.eqShare,
        outage: inOutageWindow
      });
      if (world.history.length > 220) world.history.shift();
    }
  }

  // =========================================================================
  // 3D PERSPECTIVE CAMERA & EXTRUDED URBAN RENDERER
  // =========================================================================
  function makeCamera(w, h) {
    const cosY = Math.cos(world.camYaw);
    const sinY = Math.sin(world.camYaw);
    const cosP = Math.cos(world.camPitch);
    const sinP = Math.sin(world.camPitch);
    const fov = 560 * world.camZoom;
    const camDist = 520;
    const cx = w * 0.5;
    const cy = h * 0.54;

    return function project(wx, wy, wz) {
      // Rotate around Y axis (yaw)
      const x1 = wx * cosY - wz * sinY;
      const z1 = wx * sinY + wz * cosY;
      // Tilt by pitch (X axis)
      const y2 = wy * cosP - z1 * sinP;
      const z2 = wy * sinP + z1 * cosP + camDist;
      const scale = fov / Math.max(60, z2);
      return {
        sx: cx + x1 * scale,
        sy: cy - y2 * scale,
        depth: z2,
        scale
      };
    };
  }

  function drawQuad3D(ctx, proj, pts3D, fillStyle, strokeStyle, lineWidth) {
    const p0 = proj(pts3D[0][0], pts3D[0][1], pts3D[0][2]);
    const p1 = proj(pts3D[1][0], pts3D[1][1], pts3D[1][2]);
    const p2 = proj(pts3D[2][0], pts3D[2][1], pts3D[2][2]);
    const p3 = proj(pts3D[3][0], pts3D[3][1], pts3D[3][2]);
    ctx.beginPath();
    ctx.moveTo(p0.sx, p0.sy);
    ctx.lineTo(p1.sx, p1.sy);
    ctx.lineTo(p2.sx, p2.sy);
    ctx.lineTo(p3.sx, p3.sy);
    ctx.closePath();
    if (fillStyle) {
      ctx.fillStyle = fillStyle;
      ctx.fill();
    }
    if (strokeStyle) {
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth || 0.8;
      ctx.stroke();
    }
  }

  function renderCity3DCanvas(lang, theme) {
    const canvas = document.getElementById("world-arena-canvas");
    const setup = setupHiDPICanvas(canvas, 500);
    if (!setup) return;
    const { ctx, w, h } = setup;
    ctx.clearRect(0, 0, w, h);

    const isDark = theme === "dark";
    const inBlackout = world.currentFieldH < -0.18;
    const proj = makeCamera(w, h);

    // Subtle atmospheric horizon gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    if (isDark) {
      skyGrad.addColorStop(0, inBlackout ? "#07090e" : "#080d17");
      skyGrad.addColorStop(1, "#05070b");
    } else {
      skyGrad.addColorStop(0, inBlackout ? "#e4e2da" : "#f1efe8");
      skyGrad.addColorStop(1, "#eae8e0");
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // 1. Draw 3D Ground Baseplate & Twin District Zone Pads
    const groundFill = isDark ? "#0b101b" : "#e2dfd7";
    const groundStroke = isDark ? "rgba(255,255,255,0.12)" : "rgba(15,23,42,0.15)";
    drawQuad3D(ctx, proj, [[-238, 0, -142], [238, 0, -142], [238, 0, 134], [-238, 0, 134]], groundFill, groundStroke, 1.2);

    // District A & B Zone Floor Tints (South = Home warm pad; North = Local commercial teal pad)
    [-124, 124].forEach((xc) => {
      // Home residential pad (Z: +22 .. +126)
      drawQuad3D(
        ctx,
        proj,
        [[xc - 96, 0.1, 22], [xc + 96, 0.1, 22], [xc + 96, 0.1, 126], [xc - 96, 0.1, 126]],
        isDark ? "rgba(217, 164, 65, 0.065)" : "rgba(196, 154, 69, 0.10)",
        isDark ? "rgba(217, 164, 65, 0.20)" : "rgba(180, 134, 48, 0.25)",
        0.9
      );
      // Local commercial downtown pad (Z: -118 .. -12)
      drawQuad3D(
        ctx,
        proj,
        [[xc - 96, 0.1, -118], [xc + 96, 0.1, -118], [xc + 96, 0.1, -12], [xc - 96, 0.1, -12]],
        inBlackout
          ? (isDark ? "rgba(245, 158, 11, 0.05)" : "rgba(15, 23, 42, 0.06)")
          : (isDark ? "rgba(45, 212, 191, 0.075)" : "rgba(78, 145, 163, 0.11)"),
        inBlackout
          ? "rgba(245, 158, 11, 0.28)"
          : (isDark ? "rgba(45, 212, 191, 0.22)" : "rgba(78, 145, 163, 0.28)"),
        0.9
      );

      // 3D Street Avenues (4 North-South avenues + East-West cross streets)
      const roadCol = isDark ? "rgba(255,255,255,0.045)" : "rgba(15,23,42,0.075)";
      [-55.5, -18.5, 18.5, 55.5].forEach((dx) => {
        const ax = xc + dx;
        drawQuad3D(ctx, proj, [[ax - 4, 0.15, -118], [ax + 4, 0.15, -118], [ax + 4, 0.15, 124], [ax - 4, 0.15, 124]], roadCol, null);
      });
      [-83, -49, -15, 26, 60, 92].forEach((rz) => {
        drawQuad3D(ctx, proj, [[xc - 95, 0.15, rz - 3.2], [xc + 95, 0.15, rz - 3.2], [xc + 95, 0.15, rz + 3.2], [xc - 95, 0.15, rz + 3.2]], roadCol, null);
      });
    });

    // Central Dividing Arterial & Switching Threshold Park Corridor (Z = +8)
    drawQuad3D(
      ctx,
      proj,
      [[-3, 0.2, -138], [3, 0.2, -138], [3, 0.2, 130], [-3, 0.2, 130]],
      isDark ? "rgba(255,255,255,0.10)" : "rgba(15,23,42,0.14)",
      null
    );

    // Northern Perimeter "Outside travel" Expressway (Z = -131)
    drawQuad3D(
      ctx,
      proj,
      [[-236, 0.2, -137], [236, 0.2, -137], [236, 0.2, -125], [-236, 0.2, -125]],
      isDark ? "rgba(167, 139, 250, 0.10)" : "rgba(124, 91, 166, 0.12)",
      isDark ? "rgba(167, 139, 250, 0.25)" : "rgba(124, 91, 166, 0.28)",
      0.8
    );

    // Expanding 3D Electromagnetic Blackout Shockwave Ring on Ground Plane
    if (world.shockWaveAnim > 0 && world.shockWaveAnim <= 1.25) {
      const rad = world.shockWaveAnim * 255;
      const alpha = Math.max(0, 0.78 * (1 - world.shockWaveAnim / 1.25));
      ctx.strokeStyle = `rgba(245, 158, 11, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      for (let s = 0; s <= 48; s++) {
        const ang = (s / 48) * Math.PI * 2;
        const p = proj(Math.cos(ang) * rad, 0.8, Math.sin(ang) * rad * 0.62);
        if (s === 0) ctx.moveTo(p.sx, p.sy);
        else ctx.lineTo(p.sx, p.sy);
      }
      ctx.stroke();
    }

    // 2. Build Unified Depth-Sorted 3D Render Queue (Buildings + Trees + Outside Cars + 160 3D Resident Agents!)
    const renderItems = [];

    world.buildings.forEach((b) => {
      const c = proj(b.x, b.h * 0.5, b.z);
      renderItems.push({ type: "building", depth: c.depth, obj: b });
    });

    world.trees.forEach((tr) => {
      const c = proj(tr.x, tr.h * 0.5, tr.z);
      renderItems.push({ type: "tree", depth: c.depth, obj: tr });
    });

    world.carsOutside.forEach((car) => {
      const c = proj(car.x, 2, car.z);
      renderItems.push({ type: "car", depth: c.depth, obj: car });
    });

    world.agentsA.concat(world.agentsB).forEach((a) => {
      const c = proj(a.wx, 4, a.wz);
      renderItems.push({ type: "agent", depth: c.depth, obj: a });
    });

    // Painter's algorithm back-to-front sort
    renderItems.sort((u, v) => v.depth - u.depth);

    // Precompute camera view direction in XZ to determine visible faces of extruded 3D boxes
    const camDirX = Math.sin(world.camYaw);
    const camDirZ = Math.cos(world.camYaw);

    renderItems.forEach((item) => {
      if (item.type === "building") {
        drawExtrudedBuilding3D(ctx, proj, item.obj, camDirX, camDirZ, isDark, inBlackout);
      } else if (item.type === "tree") {
        drawTree3D(ctx, proj, item.obj, isDark);
      } else if (item.type === "car") {
        drawOutsideCar3D(ctx, proj, item.obj);
      } else if (item.type === "agent") {
        drawResidentAgent3D(ctx, proj, item.obj, isDark);
      }
    });

    // 3. 3D In-Scene Spatial Labels (Home, Local Activity, Outside Travel)
    const draw3DBadge = (wx, wy, wz, text, color) => {
      const p = proj(wx, wy, wz);
      ctx.font = "600 10px 'JetBrains Mono', monospace";
      const tw = ctx.measureText(text).width + 12;
      ctx.fillStyle = isDark ? "rgba(6, 8, 13, 0.78)" : "rgba(255, 255, 255, 0.86)";
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.fillRect(p.sx - tw / 2, p.sy - 9, tw, 17);
      ctx.strokeRect(p.sx - tw / 2, p.sy - 9, tw, 17);
      ctx.fillStyle = color;
      ctx.textAlign = "center";
      ctx.fillText(text, p.sx, p.sy + 3);
    };

    draw3DBadge(-124, 2, 129, lang === "zh" ? "社区 A · 居住区 (Home)" : "District A · Home", "#d9a441");
    draw3DBadge(124, 2, 129, lang === "zh" ? "社区 B · 居住区 (Home)" : "District B · Home", "#d9a441");
    draw3DBadge(-124, 66, -72, lang === "zh" ? "社区 A · 商业办公区 (Local)" : "District A · Local Activity", "#2dd4bf");
    draw3DBadge(124, 66, -72, lang === "zh" ? "社区 B · 商业办公区 (Local)" : "District B · Local Activity", "#e56b7b");
    draw3DBadge(0, 8, -135, lang === "zh" ? "区域外干道 (Outside Travel)" : "Outside Travel Highway", "#a78bfa");

    // 4. Top-Left & Top-Right District Live Telemetry Overlay Cards
    const stA = computeEnsembleStats(world.agentsA, world.currentFieldH);
    const stB = computeEnsembleStats(world.agentsB, world.currentFieldH);
    const dropA = (stA.mu - stA.liveShare) * 100;
    const dropB = (stB.mu - stB.liveShare) * 100;
    const eqDropA = (stA.mu - stA.eqShare) * 100;
    const eqDropB = (stB.mu - stB.eqShare) * 100;

    const drawHudCard = (x, y, alignRight, title, sub, col, st, dropLive, dropEq) => {
      const boxW = Math.min(355, w * 0.45);
      const bx = alignRight ? w - boxW - x : x;
      ctx.fillStyle = isDark ? "rgba(9, 13, 22, 0.84)" : "rgba(255, 255, 255, 0.90)";
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.2;
      ctx.fillRect(bx, y, boxW, 64);
      ctx.strokeRect(bx, y, boxW, 64);

      ctx.textAlign = "left";
      ctx.fillStyle = cssVar("--text-primary");
      ctx.font = "700 12.5px 'Inter', sans-serif";
      ctx.fillText(title, bx + 11, y + 19);

      ctx.fillStyle = cssVar("--text-secondary");
      ctx.font = "11px 'Inter', sans-serif";
      ctx.fillText(sub, bx + 11, y + 36);

      ctx.font = "600 11px 'JetBrains Mono', monospace";
      ctx.fillStyle = col;
      const statusTxt = inBlackout
        ? `Live L=${(st.liveShare * 100).toFixed(0)}% (Drop ${dropLive.toFixed(1)} pp | Eq -${dropEq.toFixed(1)} pp)`
        : `Active L=${(st.liveShare * 100).toFixed(0)}%  |  μ=${(st.mu * 100).toFixed(0)}%  E=${st.E.toFixed(3)}  V=${st.V.toFixed(3)}`;
      ctx.fillText(statusTxt, bx + 11, y + 54);
    };

    drawHudCard(
      14,
      12,
      false,
      lang === "zh" ? "3D 西城区 A · 全员居中交替 (高日常起伏)" : "3D District A · All Residents Alternate (~60%)",
      lang === "zh" ? "灾前均值 60%，停电时商业楼宇人流大幅撤回住宅 (-24.4 pp)" : "High everyday fluctuation (E=0.240); downtown empties in blackout",
      "#2dd4bf",
      stA,
      dropA,
      eqDropA
    );

    drawHudCard(
      14,
      12,
      true,
      lang === "zh" ? "3D 东城区 B · 两极分化结构 (低日常起伏)" : "3D District B · Polarized Mix (15% & 90%)",
      lang === "zh" ? "灾前均值同为 60%，但停电期 90% 刚性通勤族仍涌入停电楼宇 (-11.5 pp)" : "Wide spread, low fluctuation (E=0.105, V=0.135); rigid workers stay out",
      "#e56b7b",
      stB,
      dropB,
      eqDropB
    );

    // Bottom legend + 3D mouse interaction hint
    ctx.font = "10.5px 'JetBrains Mono', monospace";
    ctx.textAlign = "left";
    const ly = h - 11;
    const legendParts = lang === "zh"
      ? [
          { c: "#2dd4bf", t: "● 交替高起伏居民 (~60%)" },
          { c: "#d9a441", t: "● 极少外出居民 (15%)" },
          { c: "#e56b7b", t: "● 刚性高频通勤居民 (90%)" },
          { c: cssVar("--text-muted"), t: "拖拽画面 360° 旋转 3D 城市 · 滚轮缩放 · 点击任意 3D 居民追踪势阱" }
        ]
      : [
          { c: "#2dd4bf", t: "● Alternating (~60%)" },
          { c: "#d9a441", t: "● Rarely out (15%)" },
          { c: "#e56b7b", t: "● Almost daily (90%)" },
          { c: cssVar("--text-muted"), t: "Drag to orbit 3D city 360° · Scroll to zoom · Click any 3D resident" }
        ];
    let lx = 16;
    legendParts.forEach((lp) => {
      ctx.fillStyle = lp.c;
      ctx.fillText(lp.t, lx, ly);
      lx += ctx.measureText(lp.t).width + 18;
    });
  }

  function drawExtrudedBuilding3D(ctx, proj, b, camDirX, camDirZ, isDark, inBlackout) {
    const hw = b.w * 0.5;
    const hd = b.d * 0.5;
    const x0 = b.x - hw, x1 = b.x + hw;
    const z0 = b.z - hd, z1 = b.z + hd;
    const y0 = 0.2, y1 = b.h;

    let roofCol, wallLight, wallDark, edgeCol, winCol;
    if (b.zone === "home") {
      // Warm residential ochre/sand palette (matching Fig. 1b houses!)
      roofCol = isDark ? "#463924" : "#dfd0b2";
      wallLight = isDark ? "#352b1c" : "#d2bf9a";
      wallDark = isDark ? "#261e14" : "#bca780";
      edgeCol = isDark ? "rgba(235, 192, 108, 0.34)" : "rgba(140, 105, 45, 0.35)";
      winCol = inBlackout ? "rgba(245, 185, 75, 0.72)" : "rgba(253, 224, 138, 0.52)";
    } else {
      // Commercial / Workplace towers (Senseable slate-teal; dims dramatically during blackout!)
      if (inBlackout) {
        roofCol = isDark ? "#171d29" : "#b8c0cc";
        wallLight = isDark ? "#121722" : "#a3adbc";
        wallDark = isDark ? "#0c1018" : "#8f99a8";
        edgeCol = "rgba(245, 158, 11, 0.28)";
        winCol = "rgba(245, 158, 11, 0.14)"; // Power out! Only faint emergency backup lights
      } else {
        roofCol = isDark ? "#1e4b56" : "#8ab8c4";
        wallLight = isDark ? "#163842" : "#73a4b2";
        wallDark = isDark ? "#0f2830" : "#5d8e9c";
        edgeCol = isDark ? "rgba(45, 212, 191, 0.38)" : "rgba(15, 118, 110, 0.35)";
        winCol = isDark ? "rgba(153, 246, 228, 0.65)" : "rgba(255, 255, 255, 0.72)";
      }
    }

    // Draw the two camera-facing vertical walls
    if (camDirZ >= 0) {
      // Front (+Z) wall visible
      drawQuad3D(ctx, proj, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], wallLight, edgeCol, 0.75);
      drawBuildingWindows(ctx, proj, x0, x1, z1, z1, y0, y1, b.floors, winCol, true);
    } else {
      // Back (-Z) wall visible
      drawQuad3D(ctx, proj, [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], wallLight, edgeCol, 0.75);
      drawBuildingWindows(ctx, proj, x1, x0, z0, z0, y0, y1, b.floors, winCol, true);
    }

    if (camDirX >= 0) {
      // East (+X) wall visible
      drawQuad3D(ctx, proj, [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], wallDark, edgeCol, 0.75);
      drawBuildingWindows(ctx, proj, x1, x1, z1, z0, y0, y1, b.floors, winCol, false);
    } else {
      // West (-X) wall visible
      drawQuad3D(ctx, proj, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], wallDark, edgeCol, 0.75);
      drawBuildingWindows(ctx, proj, x0, x0, z0, z1, y0, y1, b.floors, winCol, false);
    }

    // Roof top plane
    drawQuad3D(ctx, proj, [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], roofCol, edgeCol, 0.85);

    // Rooftop grid-outage warning beacon on tall commercial towers during blackout
    if (inBlackout && b.zone === "local" && b.h > 38) {
      const topP = proj(b.x, y1 + 3.5, b.z);
      const baseP = proj(b.x, y1, b.z);
      ctx.strokeStyle = "rgba(245, 158, 11, 0.65)";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(baseP.sx, baseP.sy);
      ctx.lineTo(topP.sx, topP.sy);
      ctx.stroke();

      ctx.fillStyle = "#f59e0b";
      ctx.beginPath();
      ctx.arc(topP.sx, topP.sy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBuildingWindows(ctx, proj, xa, xb, za, zb, y0, y1, floors, winCol, alongX) {
    ctx.fillStyle = winCol;
    const cols = 3;
    const maxFloors = Math.min(8, floors);
    for (let f = 0; f < maxFloors; f++) {
      const fy0 = y0 + 2.0 + (f / maxFloors) * (y1 - y0 - 3.2);
      const fy1 = fy0 + Math.min(2.2, ((y1 - y0) / maxFloors) * 0.48);
      for (let c = 0; c < cols; c++) {
        const u0 = 0.16 + (c / cols) * 0.72;
        const u1 = u0 + 0.14;
        const wx0 = alongX ? xa + (xb - xa) * u0 : xa;
        const wx1 = alongX ? xa + (xb - xa) * u1 : xa;
        const wz0 = alongX ? za : za + (zb - za) * u0;
        const wz1 = alongX ? za : za + (zb - za) * u1;
        const p0 = proj(wx0, fy0, wz0);
        const p1 = proj(wx1, fy0, wz1);
        const p2 = proj(wx1, fy1, wz1);
        const p3 = proj(wx0, fy1, wz0);
        ctx.beginPath();
        ctx.moveTo(p0.sx, p0.sy);
        ctx.lineTo(p1.sx, p1.sy);
        ctx.lineTo(p2.sx, p2.sy);
        ctx.lineTo(p3.sx, p3.sy);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  function drawTree3D(ctx, proj, tr, isDark) {
    const base = proj(tr.x, 0.2, tr.z);
    const crown = proj(tr.x, tr.h * 0.68, tr.z);
    ctx.strokeStyle = isDark ? "#5c4934" : "#785c3e";
    ctx.lineWidth = Math.max(1.2, 2.0 * base.scale);
    ctx.beginPath();
    ctx.moveTo(base.sx, base.sy);
    ctx.lineTo(crown.sx, crown.sy);
    ctx.stroke();

    ctx.fillStyle = isDark ? "rgba(74, 158, 120, 0.78)" : "rgba(105, 168, 122, 0.85)";
    ctx.beginPath();
    ctx.arc(crown.sx, crown.sy, Math.max(2.5, tr.r * crown.scale), 0, Math.PI * 2);
    ctx.fill();
  }

  function drawOutsideCar3D(ctx, proj, car) {
    const p1 = proj(car.x - 4, 1.4, car.z);
    const p2 = proj(car.x + 4, 1.4, car.z);
    ctx.strokeStyle = "#a78bfa";
    ctx.lineWidth = Math.max(2.0, 3.2 * p1.scale);
    ctx.beginPath();
    ctx.moveTo(p1.sx, p1.sy);
    ctx.lineTo(p2.sx, p2.sy);
    ctx.stroke();
  }

  function drawResidentAgent3D(ctx, proj, a, isDark) {
    // Match exact palette of fig_1_framework_en.png Panel b & c:
    // Teal = alternating (~60%), Ochre = rarely out (<=25%), Coral-Rose = almost daily (>=78%), Amber flash = shock retreat
    let col = "#2dd4bf";
    if (a.shockFlash > 0.2) {
      col = "#f59e0b";
    } else if (a.r >= 0.77) {
      col = "#e56b7b";
    } else if (a.r <= 0.25) {
      col = "#d9a441";
    }

    // 3D street-level glowing trajectory ribbon
    if (a.trail3D.length >= 2) {
      ctx.strokeStyle = col;
      ctx.globalAlpha = a.shockFlash > 0.2 ? 0.62 : 0.30;
      ctx.lineWidth = a.shockFlash > 0.2 ? 2.2 : 1.5;
      ctx.beginPath();
      a.trail3D.forEach((pt, ti) => {
        const tp = proj(pt.x, 0.8, pt.z);
        if (ti === 0) ctx.moveTo(tp.sx, tp.sy);
        else ctx.lineTo(tp.sx, tp.sy);
      });
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    const pGround = proj(a.wx, 0.5, a.wz);
    const pillarH = 4.5 + a.chi * 22; // High everyday fluctuation residents carry taller glowing light-pillars!
    const pHead = proj(a.wx, pillarH, a.wz);

    a.screenX = pHead.sx;
    a.screenY = pHead.sy;

    // Ground shadow disc
    ctx.fillStyle = isDark ? "rgba(0,0,0,0.45)" : "rgba(15,23,42,0.20)";
    ctx.beginPath();
    ctx.ellipse(pGround.sx, pGround.sy, Math.max(2, 3.4 * pGround.scale), Math.max(1.2, 1.9 * pGround.scale), 0, 0, Math.PI * 2);
    ctx.fill();

    // Vertical 3D light-pillar stem
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.78;
    ctx.lineWidth = Math.max(1.4, 2.2 * pGround.scale);
    ctx.beginPath();
    ctx.moveTo(pGround.sx, pGround.sy);
    ctx.lineTo(pHead.sx, pHead.sy);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Glowing 3D beacon head
    const rad = Math.max(2.4, (a.chi >= 0.18 ? 3.8 : 3.2) * pHead.scale);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(pHead.sx, pHead.sy, rad, 0, Math.PI * 2);
    ctx.fill();

    // Shock cancellation ripple in 3D ground plane
    if (a.shockFlash > 0.2) {
      ctx.strokeStyle = "#f59e0b";
      ctx.globalAlpha = a.shockFlash * 0.8;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(pHead.sx, pHead.sy, rad + (1 - a.shockFlash) * 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Selected resident 3D floating target reticle & callout!
    if (world.selectedAgent && world.selectedAgent.id === a.id) {
      const textPri = cssVar("--text-primary");
      ctx.strokeStyle = textPri;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(pHead.sx, pHead.sy, rad + 5.5, 0, Math.PI * 2);
      ctx.stroke();

      const tag = `${a.id} (r=${Math.round(a.r * 100)}%)`;
      ctx.font = "600 10px 'JetBrains Mono', monospace";
      const tw = ctx.measureText(tag).width + 10;
      ctx.fillStyle = isDark ? "rgba(6,8,13,0.90)" : "rgba(255,255,255,0.94)";
      ctx.fillRect(pHead.sx - tw / 2, pHead.sy - rad - 24, tw, 16);
      ctx.strokeRect(pHead.sx - tw / 2, pHead.sy - rad - 24, tw, 16);
      ctx.fillStyle = col;
      ctx.textAlign = "center";
      ctx.fillText(tag, pHead.sx, pHead.sy - rad - 12);
    }
  }

  // =========================================================================
  // LIVE OSCILLOSCOPE & INDIVIDUAL DOUBLE-WELL POTENTIAL INSPECTOR
  // =========================================================================
  function renderOscilloscope(lang) {
    const canvas = document.getElementById("world-osc-canvas");
    const setup = setupHiDPICanvas(canvas, 205);
    if (!setup) return;
    const { ctx, w, h } = setup;
    ctx.clearRect(0, 0, w, h);

    const pad = { l: 44, r: 16, t: 18, b: 28 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;
    const yOf = (val) => pad.t + ph - clamp(val, 0, 1) * ph;

    ctx.font = "10px 'JetBrains Mono', monospace";
    [0.2, 0.4, 0.6, 0.8].forEach((yv) => {
      const yy = yOf(yv);
      ctx.strokeStyle = Math.abs(yv - world.mu) < 0.02 ? cssVar("--zero-line") : cssVar("--grid-line");
      ctx.beginPath();
      ctx.moveTo(pad.l, yy);
      ctx.lineTo(w - pad.r, yy);
      ctx.stroke();
      ctx.fillStyle = cssVar("--text-muted");
      ctx.textAlign = "right";
      ctx.fillText(Math.round(yv * 100) + "%", pad.l - 6, yy + 3);
    });

    const hist = world.history;
    if (hist.length < 2) return;
    const maxPts = 220;

    ctx.fillStyle = cssVar("--accent-amber-dim");
    for (let i = 0; i < hist.length; i++) {
      if (hist[i].outage) {
        const x1 = pad.l + (i / maxPts) * pw;
        const x2 = pad.l + ((i + 1.1) / maxPts) * pw;
        ctx.fillRect(x1, pad.t, Math.max(1.5, x2 - x1), ph);
      }
    }

    ctx.strokeStyle = cssVar("--zero-line");
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(pad.l, yOf(world.mu));
    ctx.lineTo(w - pad.r, yOf(world.mu));
    ctx.stroke();
    ctx.setLineDash([]);

    const drawTrace = (key, color, lw) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      ctx.beginPath();
      hist.forEach((pt, i) => {
        const xx = pad.l + (i / maxPts) * pw;
        const yy = yOf(pt[key]);
        if (i === 0) ctx.moveTo(xx, yy);
        else ctx.lineTo(xx, yy);
      });
      ctx.stroke();
    };

    drawTrace("lB", "#e56b7b", 2.1);
    drawTrace("lA", "#2dd4bf", 2.4);

    const last = hist[hist.length - 1];
    const gapPP = (last.lB - last.lA) * 100;
    ctx.font = "600 10.5px 'JetBrains Mono', monospace";
    ctx.textAlign = "left";
    ctx.fillStyle = "#2dd4bf";
    ctx.fillText(`District A: ${(last.lA * 100).toFixed(1)}%`, pad.l + 8, pad.t + 13);
    ctx.fillStyle = "#e56b7b";
    ctx.fillText(`District B: ${(last.lB * 100).toFixed(1)}%`, pad.l + 128, pad.t + 13);
    ctx.fillStyle = cssVar("--accent-amber");
    ctx.fillText(
      lang === "zh"
        ? `差值 Δ(B - A) = ${gapPP >= 0 ? "+" : ""}${gapPP.toFixed(1)} pp`
        : `Gap (B - A) = ${gapPP >= 0 ? "+" : ""}${gapPP.toFixed(1)} pp`,
      pad.l + 248,
      pad.t + 13
    );

    ctx.fillStyle = cssVar("--text-muted");
    ctx.textAlign = "center";
    ctx.font = "10px 'JetBrains Mono', monospace";
    ctx.fillText(
      lang === "zh" ? "3D 双城实时本地活动率（琥珀色阴影 = 城市停电期）" : "Live 3D Downtown Activity Share (Amber Shading = Active City Blackout)",
      pad.l + pw / 2,
      h - 7
    );
  }

  function renderDoubleWell(lang) {
    const canvas = document.getElementById("world-well-canvas");
    const setup = setupHiDPICanvas(canvas, 205);
    if (!setup) return;
    const { ctx, w, h } = setup;
    ctx.clearRect(0, 0, w, h);

    const a = world.selectedAgent || pickDefaultAgent();
    const pad = { l: 26, r: 22, t: 36, b: 30 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    const totalField = a.h0 + world.currentFieldH;
    const barrierB = 2.4;
    const tiltScale = 0.24;
    const evalU = (s) => barrierB * s * s * (1 - s) * (1 - s) - tiltScale * clamp(totalField, -3.4, 3.4) * (s - 0.5);

    let uMin = 1e9, uMax = -1e9;
    const samples = [];
    for (let i = 0; i <= 100; i++) {
      const s = -0.12 + (i / 100) * 1.24;
      const u = evalU(s);
      samples.push({ s, u });
      if (u < uMin) uMin = u;
      if (u > uMax) uMax = u;
    }
    const span = Math.max(0.35, (uMax - uMin) * 1.22);
    const xOf = (s) => pad.l + ((s + 0.12) / 1.24) * pw;
    const yOf = (u) => pad.t + ph - ((u - uMin + span * 0.08) / span) * ph;

    const pShift = oddsShifted(a.r, -world.shockMag);
    const expDropPP = (a.r - pShift) * 100;

    ctx.font = "600 10.5px 'JetBrains Mono', monospace";
    ctx.textAlign = "left";
    ctx.fillStyle = cssVar("--text-primary");
    ctx.fillText(
      `3D Resident ${a.id} · Usual r = ${(a.r * 100).toFixed(0)}%  |  Fluctuation r(1-r) = ${a.chi.toFixed(3)}`,
      14,
      17
    );
    ctx.font = "10px 'JetBrains Mono', monospace";
    ctx.fillStyle = cssVar("--text-secondary");
    ctx.fillText(
      `Expected drop at -h=${world.shockMag.toFixed(2)}: -${expDropPP.toFixed(1)} pp  (Current state: ${a.s > 0.5 ? "Downtown Local" : "Residential Home"})`,
      14,
      31
    );

    if (Math.abs(world.currentFieldH) > 0.05) {
      ctx.strokeStyle = cssVar("--text-muted");
      ctx.lineWidth = 1.3;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      for (let i = 0; i <= 100; i++) {
        const s = -0.12 + (i / 100) * 1.24;
        const u0 = barrierB * s * s * (1 - s) * (1 - s) - tiltScale * clamp(a.h0, -3.4, 3.4) * (s - 0.5);
        if (i === 0) ctx.moveTo(xOf(s), yOf(u0));
        else ctx.lineTo(xOf(s), yOf(u0));
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.strokeStyle = world.currentFieldH < -0.15 ? "#f59e0b" : "#2dd4bf";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    samples.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(xOf(pt.s), yOf(pt.u));
      else ctx.lineTo(xOf(pt.s), yOf(pt.u));
    });
    ctx.stroke();

    const ballS = clamp(a.s, 0, 1);
    const bx = xOf(ballS);
    const by = yOf(evalU(ballS)) - 5;
    ctx.fillStyle = a.r >= 0.77 ? "#e56b7b" : a.r <= 0.25 ? "#d9a441" : "#2dd4bf";
    ctx.beginPath();
    ctx.arc(bx, by, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = cssVar("--text-primary");
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.font = "600 10px 'JetBrains Mono', monospace";
    ctx.fillStyle = cssVar("--text-secondary");
    ctx.textAlign = "center";
    ctx.fillText(lang === "zh" ? "住宅势阱 (Home)" : "Home Well (s=0)", xOf(0.02), h - 8);
    ctx.fillText(lang === "zh" ? "街区势垒" : "Barrier", xOf(0.50), h - 8);
    ctx.fillText(lang === "zh" ? "商业办公势阱 (Local)" : "Local Well (s=1)", xOf(0.98), h - 8);
  }

  function formatDayReadout(lang) {
    if (world.holdContinuousShock) {
      return {
        dayStr: lang === "zh" ? "3D 城市停电锁定" : "3D BLACKOUT HOLD",
        phaseStr: lang === "zh" ? `停电外场 -h = ${world.shockMag.toFixed(2)}` : `BLACKOUT SHIFT -h = ${world.shockMag.toFixed(2)}`,
        isOutage: world.shockMag > 0.05
      };
    }
    const d = Math.floor(world.dayFloat);
    if (d < 10) {
      return {
        dayStr: `DAY ${d - 10}`,
        phaseStr: lang === "zh" ? "灾前城市日常通勤涨落 (h = 0)" : "ROUTINE 3D URBAN COMMUTE (h = 0)",
        isOutage: false
      };
    } else if (d < 17) {
      return {
        dayStr: lang === "zh" ? `停电第 ${d - 10} 天` : `BLACKOUT DAY ${d - 10}`,
        phaseStr: lang === "zh" ? `城市电网停电冲击 (-h = ${world.shockMag.toFixed(2)})` : `3D CITY POWER OUTAGE (-h = ${world.shockMag.toFixed(2)})`,
        isOutage: true
      };
    } else {
      return {
        dayStr: `DAY +${d - 16}`,
        phaseStr: lang === "zh" ? "电网复电后日常涨落恢复 (h = 0)" : "POST-RESTORATION URBAN FLOW (h = 0)",
        isOutage: false
      };
    }
  }

  function updateHUD(lang) {
    const info = formatDayReadout(lang);
    const dayEl = document.getElementById("world-day-readout");
    const phaseEl = document.getElementById("world-phase-pill");
    if (dayEl) dayEl.textContent = info.dayStr;
    if (phaseEl) {
      phaseEl.textContent = info.phaseStr;
      phaseEl.classList.toggle("outage", info.isOutage);
    }
    const playBtn = document.getElementById("btn-world-play");
    if (playBtn) {
      playBtn.textContent = world.playing
        ? (lang === "zh" ? "⏸ 暂停演化" : "⏸ Pause")
        : (lang === "zh" ? "▶ 继续演化" : "▶ Play");
    }
    const holdBtn = document.getElementById("btn-world-hold");
    if (holdBtn) holdBtn.classList.toggle("active", world.holdContinuousShock);
    const orbitBtn = document.getElementById("btn-cam-orbit");
    if (orbitBtn) orbitBtn.classList.toggle("active", world.autoOrbit);
  }

  function bindSandboxDOM(getStateFn) {
    initCity3DGeometry();
    const arenaCanvas = document.getElementById("world-arena-canvas");
    if (arenaCanvas) {
      let moved = false;
      arenaCanvas.addEventListener("mousedown", (ev) => {
        world.dragging = true;
        moved = false;
        world.dragStartX = ev.clientX;
        world.dragStartY = ev.clientY;
        world.yawStart = world.camYaw;
        world.pitchStart = world.camPitch;
        arenaCanvas.style.cursor = "grabbing";
      });

      window.addEventListener("mousemove", (ev) => {
        if (!world.dragging) return;
        const dx = ev.clientX - world.dragStartX;
        const dy = ev.clientY - world.dragStartY;
        if (Math.hypot(dx, dy) > 4) moved = true;
        world.camYaw = world.yawStart + dx * 0.0075;
        world.camPitch = clamp(world.pitchStart + dy * 0.006, 0.28, 1.18);
      });

      window.addEventListener("mouseup", (ev) => {
        if (!world.dragging) return;
        world.dragging = false;
        arenaCanvas.style.cursor = "grab";
        if (!moved) {
          // Click-pick 3D resident in 3D projected space!
          const rect = arenaCanvas.getBoundingClientRect();
          const mx = ev.clientX - rect.left;
          const my = ev.clientY - rect.top;
          let best = null, bestDist = 24;
          world.agentsA.concat(world.agentsB).forEach((a) => {
            const d = Math.hypot(mx - a.screenX, my - a.screenY);
            if (d < bestDist) {
              bestDist = d;
              best = a;
            }
          });
          if (best) world.selectedAgent = best;
        }
      });

      arenaCanvas.addEventListener(
        "wheel",
        (ev) => {
          ev.preventDefault();
          world.camZoom = clamp(world.camZoom * (ev.deltaY < 0 ? 1.07 : 0.93), 0.68, 1.65);
        },
        { passive: false }
      );
      arenaCanvas.style.cursor = "grab";
    }

    // 3D Camera Preset Buttons
    const btnIso = document.getElementById("btn-cam-iso");
    if (btnIso) {
      btnIso.addEventListener("click", () => {
        world.camYaw = -0.52;
        world.camPitch = 0.72;
        world.camZoom = 1.04;
      });
    }
    const btnStreet = document.getElementById("btn-cam-street");
    if (btnStreet) {
      btnStreet.addEventListener("click", () => {
        world.camYaw = 0.24;
        world.camPitch = 0.34;
        world.camZoom = 1.24;
      });
    }
    const btnTop = document.getElementById("btn-cam-top");
    if (btnTop) {
      btnTop.addEventListener("click", () => {
        world.camYaw = 0.0;
        world.camPitch = 1.14;
        world.camZoom = 0.98;
      });
    }
    const btnOrbit = document.getElementById("btn-cam-orbit");
    if (btnOrbit) {
      btnOrbit.addEventListener("click", () => {
        world.autoOrbit = !world.autoOrbit;
      });
    }

    const playBtn = document.getElementById("btn-world-play");
    if (playBtn) {
      playBtn.addEventListener("click", () => {
        world.holdContinuousShock = false;
        world.playing = !world.playing;
      });
    }

    const shockBtn = document.getElementById("btn-world-shock");
    if (shockBtn) {
      shockBtn.addEventListener("click", () => {
        world.holdContinuousShock = false;
        world.playing = true;
        world.dayFloat = 10.02;
        world.wasInOutage = false;
      });
    }

    const holdBtn = document.getElementById("btn-world-hold");
    if (holdBtn) {
      holdBtn.addEventListener("click", () => {
        world.holdContinuousShock = !world.holdContinuousShock;
        if (world.holdContinuousShock) world.shockWaveAnim = 0.01;
      });
    }

    const resetBtn = document.getElementById("btn-world-reset");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        world.shockMag = 1.00;
        world.mu = 0.60;
        world.polarization = 1.00;
        world.camYaw = -0.52;
        world.camPitch = 0.72;
        world.camZoom = 1.04;
        world.holdContinuousShock = false;
        world.playing = true;
        world.dayFloat = 9.1;
        syncSlidersToWorld();
        initAgents(false);
        if (world.onParamsChange) world.onParamsChange();
      });
    }

    document.querySelectorAll("[data-pick-r]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tr = parseFloat(btn.getAttribute("data-pick-r"));
        selectArchetype(tr);
        document.querySelectorAll("[data-pick-r]").forEach((b) => b.classList.toggle("active", b === btn));
      });
    });

    const slShock = document.getElementById("sl-shock-mag");
    const slMu = document.getElementById("sl-world-mu");
    const slPol = document.getElementById("sl-world-pol");

    if (slShock) {
      slShock.addEventListener("input", (e) => {
        world.shockMag = parseFloat(e.target.value);
        syncSliderReadouts();
        if (world.onParamsChange) world.onParamsChange();
      });
    }
    if (slMu) {
      slMu.addEventListener("input", (e) => {
        world.mu = parseFloat(e.target.value);
        initAgents(true);
        syncSliderReadouts();
        if (world.onParamsChange) world.onParamsChange();
      });
    }
    if (slPol) {
      slPol.addEventListener("input", (e) => {
        world.polarization = parseFloat(e.target.value);
        initAgents(true);
        syncSliderReadouts();
        if (world.onParamsChange) world.onParamsChange();
      });
    }

    syncSlidersToWorld();
    initAgents(false);

    for (let i = 0; i < 60; i++) {
      const stA = computeEnsembleStats(world.agentsA, 0);
      const stB = computeEnsembleStats(world.agentsB, 0);
      world.history.push({ lA: stA.liveShare, lB: stB.liveShare, eqA: stA.eqShare, eqB: stB.eqShare, outage: false });
    }

    function loop(ts) {
      if (!world.lastTs) world.lastTs = ts;
      const dt = Math.min(0.05, Math.max(0.005, (ts - world.lastTs) / 1000));
      world.lastTs = ts;

      const sec = document.getElementById("sec-world");
      const rect = sec ? sec.getBoundingClientRect() : null;
      const visible = !rect || (rect.bottom > -200 && rect.top < window.innerHeight + 300);

      stepPhysics(dt);
      if (visible) {
        const appState = getStateFn();
        updateHUD(appState.lang);
        renderCity3DCanvas(appState.lang, appState.theme);
        renderOscilloscope(appState.lang);
        renderDoubleWell(appState.lang);
      }
      requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
  }

  function syncSlidersToWorld() {
    const slShock = document.getElementById("sl-shock-mag");
    const slMu = document.getElementById("sl-world-mu");
    const slPol = document.getElementById("sl-world-pol");
    if (slShock) slShock.value = String(world.shockMag);
    if (slMu) slMu.value = String(world.mu);
    if (slPol) slPol.value = String(world.polarization);
    syncSliderReadouts();
  }

  function syncSliderReadouts() {
    const stB = world.agentsB.length ? computeEnsembleStats(world.agentsB, 0) : { V: 0.135 };
    const vShock = document.getElementById("val-shock-mag");
    const vMu = document.getElementById("val-world-mu");
    const vPol = document.getElementById("val-world-pol");
    if (vShock) vShock.textContent = `-h = ${world.shockMag.toFixed(2)} (${Math.exp(-world.shockMag).toFixed(2)}x odds)`;
    if (vMu) vMu.textContent = `μ = ${(world.mu * 100).toFixed(0)}%`;
    if (vPol) vPol.textContent = `V_B = ${stB.V.toFixed(3)} (E_B = ${(world.mu * (1 - world.mu) - stB.V).toFixed(3)})`;
  }

  window.__FFR_SANDBOX_WORLD__ = {
    world,
    bindSandboxDOM,
    syncSliderReadouts,
    computeEnsembleStats
  };
})();
