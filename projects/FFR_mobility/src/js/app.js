(function () {
  "use strict";

  const DATA = window.__FFR_BUNDLE__;
  const I18N = window.__FFR_I18N__;
  const SANDBOX = window.__FFR_SANDBOX_WORLD__;

  const initialReview =
    typeof window !== "undefined" &&
    window.location &&
    typeof window.location.search === "string" &&
    window.location.search.indexOf("review=1") !== -1;

  const state = {
    lang: "en",
    theme: "dark",
    reviewMode: initialReview,
    // Figure 1
    fig1HazardFilter: "all",
    // Figure 2
    fig2Weight: "county",
    fig2HazardFilter: "all",
    // Figure 3
    fig3Weight: "county",
    harrisMapMode: "tri",
    phaseColorBy: "income",
    selectedTract: null,
    hoveredTract: null,
    // Figure 4 (NEW 4-Genre Synthesis: 4a staircase bars, 4b dodged tertiles, 4c spotlight, 4d KDE raincloud)
    fig4aWeight: "county",
    fig4cTrait: "no_vehicle",
    ed3Expanded: false,
    hoveredEvent: null,
    omittedEvent: null,
    // Extended Data Fig. 5 interactive disaster timeline selection
    ed5CustomCase: null
  };

  const FEATURE_ORDER = [
    "household_income",
    "home_work",
    "service_trades_production",
    "no_vehicle",
    "age_65",
    "density"
  ];

  const HAZARD_COLORS = {
    tropical: "#D5697F",
    winter: "#8F7BB8",
    wind_fire: "#C89F4F",
    urban_flood: "#6BA7B7"
  };

  function t(key) {
    return (I18N[state.lang] && I18N[state.lang][key]) || I18N.en[key] || key;
  }

  function featInfo(fk) {
    return I18N[state.lang].features[fk] || I18N.en.features[fk];
  }

  function outInfo(ok) {
    return I18N[state.lang].outcomes[ok] || I18N.en.outcomes[ok];
  }

  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function setupCanvas(canvas, heightPx) {
    if (!canvas || !canvas.parentElement) return null;
    const rect = canvas.parentElement.getBoundingClientRect();
    const w = Math.max(240, Math.floor(rect.width || 640));
    const h = heightPx || Math.max(220, Math.floor(rect.height || 300));
    const dpr = Math.min(window.devicePixelRatio || 1, 2.25);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }

  const tooltipEl = document.getElementById("floating-tooltip");
  function showTooltip(ev, html) {
    if (!tooltipEl) return;
    tooltipEl.innerHTML = html;
    tooltipEl.classList.add("visible");
    const pad = 15;
    const tw = tooltipEl.offsetWidth || 275;
    const th = tooltipEl.offsetHeight || 115;
    let x = (ev.clientX || 0) + pad;
    let y = (ev.clientY || 0) + pad;
    if (x + tw > window.innerWidth - 16) x = (ev.clientX || 0) - tw - pad;
    if (y + th > window.innerHeight - 16) y = (ev.clientY || 0) - th - pad;
    tooltipEl.style.left = Math.max(10, x) + "px";
    tooltipEl.style.top = Math.max(10, y) + "px";
  }

  function hideTooltip() {
    if (tooltipEl) tooltipEl.classList.remove("visible");
  }

  function fmtSigned(val, digits = 2) {
    if (val === null || val === undefined || isNaN(val)) return "N/A";
    const s = Math.abs(val).toFixed(digits);
    return (val < 0 ? "−" : "+") + s;
  }

  function fmtCI(val, lo, hi, digits = 2) {
    const f = (v, plus) => {
      if (v < 0) return "−" + Math.abs(v).toFixed(digits);
      return (plus ? "+" : "") + v.toFixed(digits);
    };
    return `${f(val, true)} [${f(lo, false)}, ${f(hi, false)}]`;
  }

  function oddsPost(r, hField) {
    if (r <= 0) return 0;
    if (r >= 1) return 1;
    const k = Math.exp(hField);
    return (k * r) / (1 - r + k * r);
  }

  function hexToRgb(hex) {
    const h = hex.replace("#", "");
    return [
      parseInt(h.substring(0, 2), 16),
      parseInt(h.substring(2, 4), 16),
      parseInt(h.substring(4, 6), 16)
    ];
  }

  function interpColorRamp(stopsHex, u, alpha = 1) {
    const clamped = Math.max(0, Math.min(1, u));
    const scaled = clamped * (stopsHex.length - 1);
    const i = Math.min(stopsHex.length - 2, Math.floor(scaled));
    const f = scaled - i;
    const a = hexToRgb(stopsHex[i]);
    const b = hexToRgb(stopsHex[i + 1]);
    const r = Math.round(a[0] + (b[0] - a[0]) * f);
    const g = Math.round(a[1] + (b[1] - a[1]) * f);
    const bl = Math.round(a[2] + (b[2] - a[2]) * f);
    return alpha < 1 ? `rgba(${r},${g},${bl},${alpha})` : `rgb(${r},${g},${bl})`;
  }

  function twoSlopeNorm(v, vmin, vcenter, vmax) {
    if (v <= vcenter) {
      return 0.5 * Math.max(0, Math.min(1, (v - vmin) / Math.max(1e-9, vcenter - vmin)));
    }
    return 0.5 + 0.5 * Math.max(0, Math.min(1, (v - vcenter) / Math.max(1e-9, vmax - vcenter)));
  }

  const MU_STOPS = ["#F4F1FA", "#C9BBE6", "#8E7DB7", "#4F3F75"];
  const DIV_STOPS = ["#B94E68", "#E6A9B6", "#FAF7F2", "#9CCCD6", "#2B6F84"];
  const V_STOPS = ["#FFF4D3", "#BDDABC", "#80B8AA", "#3C8C8D", "#165664", "#153749"];

  // =========================================================================
  // 0. HERO AMBIENT TELEMETRY CANVAS
  // =========================================================================
  let heroAnimFrame = 0;
  function renderHeroPulse() {
    const canvas = document.getElementById("hero-pulse-canvas");
    const setup = setupCanvas(canvas, 420);
    if (!setup) return;
    const { ctx, w, h } = setup;
    const rows = 26;
    const cols = 64;
    const padX = 24;
    const padY = 24;
    const cellW = (w - padX * 2) / cols;
    const cellH = (h - padY * 2) / rows;
    const teal = state.theme === "dark" ? "45, 212, 191" : "15, 118, 110";
    const amber = state.theme === "dark" ? "245, 158, 11" : "217, 119, 6";
    const muted = state.theme === "dark" ? "148, 163, 184" : "100, 116, 139";

    const shockStart = Math.floor(cols * 0.62);
    const shockEnd = Math.floor(cols * 0.80);

    for (let r = 0; r < rows; r++) {
      const rate = (r + 0.5) / rows;
      const isMiddle = rate > 0.34 && rate < 0.76;
      for (let c = 0; c < cols; c++) {
        const phase = Math.sin(c * 0.55 + r * 1.37 + heroAnimFrame * 0.028) * 0.5 + 0.5;
        const inShock = c >= shockStart && c <= shockEnd;
        const effRate = inShock ? oddsPost(rate, -1.0) : rate;
        const active = phase < effRate;
        const x = padX + c * cellW;
        const y = padY + r * cellH;
        if (inShock && isMiddle && !active && phase < rate) {
          ctx.fillStyle = `rgba(${amber}, 0.34)`;
          ctx.fillRect(x + 1, y + 2, Math.max(2, cellW - 2.5), Math.max(2, cellH - 4));
        } else if (active) {
          ctx.fillStyle = isMiddle ? `rgba(${teal}, 0.25)` : `rgba(${muted}, 0.16)`;
          ctx.fillRect(x + 1, y + 2, Math.max(2, cellW - 2.5), Math.max(2, cellH - 4));
        }
      }
    }
  }

  // =========================================================================
  // 1. MANUSCRIPT FIGURE 1 (1a CONUS Vector Map, 1b Routines, 1c Arch & Bars)
  // =========================================================================
  let hits1AMap = [];

  function renderFig1() {
    const sbWorld = SANDBOX ? SANDBOX.world : { shockMag: 1.00, mu: 0.60, polarization: 1.00 };
    renderFig1AMap();
    renderFig1B(sbWorld.mu, sbWorld.polarization);
    renderFig1C(sbWorld.shockMag, sbWorld.mu, sbWorld.polarization);
  }

  function dotRadiusMetres(records) {
    return Math.hypot(34000, 78000 * Math.sqrt(records / 100000));
  }

  function renderFig1AMap() {
    const canvas = document.getElementById("fig1a-map-canvas");
    const setup = setupCanvas(canvas, 355);
    if (!setup) return;
    const { ctx, w, h } = setup;
    hits1AMap = [];

    const isDark = state.theme === "dark";
    const sidebarW = Math.min(255, w * 0.27);
    const availW = w - sidebarW - 24;
    const availH = h - 18;

    const b = DATA.fig1.bounds;
    const spanX = b.xmax - b.xmin;
    const spanY = b.ymax - b.ymin;
    const scale = Math.min(availW / spanX, availH / spanY);
    const drawW = spanX * scale;
    const drawH = spanY * scale;
    const ox = 12 + (availW - drawW) * 0.5;
    const oy = 9 + (availH - drawH) * 0.5;

    const proj = (xm, ym) => ({
      x: ox + (xm - b.xmin) * scale,
      y: oy + (b.ymax - ym) * scale
    });

    DATA.fig1.states.forEach((st) => {
      let fill;
      if (st.role === "feb2021") {
        fill = isDark ? "rgba(143, 123, 184, 0.20)" : "#EFEAF6";
      } else if (st.role === "studied") {
        fill = isDark ? "rgba(107, 167, 183, 0.09)" : "#ECF1F4";
      } else {
        fill = isDark ? "rgba(255, 255, 255, 0.032)" : "#F4F6F7";
      }
      ctx.fillStyle = fill;
      ctx.strokeStyle = isDark ? "rgba(255, 255, 255, 0.14)" : "#C7D0D6";
      ctx.lineWidth = 0.75;

      st.polys.forEach((poly) => {
        ctx.beginPath();
        poly.forEach((ring) => {
          ring.forEach((pt, idx) => {
            const p = proj(pt[0], pt[1]);
            if (idx === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          });
          ctx.closePath();
        });
        ctx.fill("evenodd");
        ctx.stroke();
      });
    });

    const countyLookup = {};
    DATA.fig1.counties.forEach((c) => {
      countyLookup[c.county] = c;
      const activeSlices = state.fig1HazardFilter === "all"
        ? c.slices
        : c.slices.filter((s) => s.hazard === state.fig1HazardFilter);
      if (!activeSlices.length) return;

      const filteredRecords = activeSlices.reduce((acc, s) => acc + s.records, 0);
      const p = proj(c.x_m, c.y_m);
      const radPx = Math.max(3.2, dotRadiusMetres(filteredRecords) * scale);

      let startAngle = -Math.PI * 0.5;
      activeSlices.forEach((sl) => {
        const frac = sl.records / filteredRecords;
        const endAngle = startAngle + frac * Math.PI * 2;
        ctx.fillStyle = HAZARD_COLORS[sl.hazard] || "#D5697F";
        ctx.beginPath();
        if (activeSlices.length === 1) {
          ctx.arc(p.x, p.y, radPx, 0, Math.PI * 2);
        } else {
          ctx.moveTo(p.x, p.y);
          ctx.arc(p.x, p.y, radPx, startAngle, endAngle);
          ctx.closePath();
        }
        ctx.fill();
        startAngle = endAngle;
      });

      ctx.strokeStyle = isDark ? "rgba(6, 8, 13, 0.90)" : "#FFFFFF";
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radPx, 0, Math.PI * 2);
      ctx.stroke();

      const evLines = c.events
        .map((e) => {
          const nm = state.lang === "zh" ? e.event_label_zh : e.event_label;
          return `<div class="tt-row"><span>${nm}:</span><strong class="mono">${e.records.toLocaleString()}</strong></div>`;
        })
        .join("");

      hits1AMap.push({
        x: p.x,
        y: p.y,
        r: Math.max(8, radPx + 3),
        html: `<div class="tt-title">${c.county_name} County (FIPS ${c.county})</div>
          <div class="tt-row"><span>Total tracked records:</span><strong class="mono">${c.records.toLocaleString()}</strong></div>
          ${evLines}`
      });
    });

    if (state.fig1HazardFilter === "all") {
      ctx.font = "700 11px 'Inter', sans-serif";
      DATA.fig1.callouts.forEach((co) => {
        const lx = ox + co.fx * drawW;
        const ly = oy + co.fy * drawH;
        const txt = state.lang === "zh" ? co.label_zh : co.label_en;

        co.anchors.forEach((cfips) => {
          const cObj = countyLookup[cfips];
          if (!cObj) return;
          const cp = proj(cObj.x_m, cObj.y_m);
          ctx.strokeStyle = isDark ? "rgba(255,255,255,0.42)" : "#7C8B95";
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.moveTo(cp.x, cp.y);
          ctx.lineTo(lx, ly + 4);
          ctx.stroke();
        });

        ctx.textAlign = co.align;
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = isDark ? "rgba(6,8,13,0.92)" : "rgba(255,255,255,0.95)";
        ctx.strokeText(txt, lx, ly + 8);
        ctx.fillStyle = co.accent ? "#8F7BB8" : cssVar("--text-primary");
        ctx.fillText(txt, lx, ly + 8);
      });
    }

    const sx = w - sidebarW + 12;
    ctx.textAlign = "left";
    ctx.fillStyle = cssVar("--text-primary");
    ctx.font = "700 11.5px 'Inter', sans-serif";
    ctx.fillText(state.lang === "zh" ? "灾害类别 (Hazard class)" : "Hazard class", sx, 34);

    const hazKeys = ["tropical", "winter", "wind_fire", "urban_flood"];
    ctx.font = "11px 'Inter', sans-serif";
    hazKeys.forEach((hk, i) => {
      const yy = 58 + i * 24;
      const hm = DATA.hazards[hk];
      ctx.fillStyle = hm.color;
      ctx.beginPath();
      ctx.arc(sx + 6, yy - 3.5, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = cssVar("--text-secondary");
      ctx.fillText(state.lang === "zh" ? hm.zh : hm.en, sx + 19, yy);
    });

    ctx.fillStyle = cssVar("--text-primary");
    ctx.font = "700 11.5px 'Inter', sans-serif";
    ctx.fillText(state.lang === "zh" ? "每县记录数 (Records per county)" : "Records per county", sx, 174);

    const sizes = [
      [5000, "5k", 0],
      [25000, "25k", 64],
      [100000, "100k", 136]
    ];
    ctx.font = "10.5px 'JetBrains Mono', monospace";
    sizes.forEach((sz) => {
      const r = Math.max(3.2, dotRadiusMetres(sz[0]) * scale);
      const cx = sx + sz[2] + r + 2;
      const cy = 202;
      ctx.fillStyle = isDark ? "rgba(181,193,201,0.45)" : "#B5C1C9";
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = cssVar("--text-secondary");
      ctx.fillText(sz[1], cx + r + 5, cy + 3.5);
    });

    ctx.strokeStyle = cssVar("--border-hairline");
    ctx.beginPath();
    ctx.moveTo(sx, 232);
    ctx.lineTo(w - 14, 232);
    ctx.stroke();

    ctx.font = "600 11.5px 'JetBrains Mono', monospace";
    ctx.fillStyle = cssVar("--text-secondary");
    ctx.fillText(state.lang === "zh" ? "103 个县 (16 个州)" : "103 counties", sx, 258);
    ctx.fillText(state.lang === "zh" ? "10,728 个普查区" : "10,728 census tracts", sx, 282);
    ctx.fillStyle = cssVar("--accent-teal");
    ctx.fillText(state.lang === "zh" ? "975,092 条追踪居民记录" : "975,092 resident records", sx, 306);
  }

  function renderFig1B(mu, pol) {
    const canvas = document.getElementById("fig1b-canvas");
    const setup = setupCanvas(canvas, 335);
    if (!setup) return;
    const { ctx, w } = setup;
    const isDark = state.theme === "dark";

    const regBox = { x: 14, y: 10, w: w * 0.68, h: 118 };
    ctx.fillStyle = isDark ? "rgba(167, 196, 163, 0.06)" : "#F5F8F5";
    ctx.strokeStyle = isDark ? "rgba(167, 196, 163, 0.35)" : "#B4C3B2";
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 3]);
    ctx.fillRect(regBox.x, regBox.y, regBox.w, regBox.h);
    ctx.strokeRect(regBox.x, regBox.y, regBox.w, regBox.h);
    ctx.setLineDash([]);

    ctx.font = "600 10.5px 'Inter', sans-serif";
    ctx.fillStyle = cssVar("--text-muted");
    ctx.textAlign = "left";
    ctx.fillText(state.lang === "zh" ? "周边区域 (Surrounding region)" : "Surrounding region", regBox.x + 10, regBox.y + 18);

    const groundY = regBox.y + 84;
    ctx.fillStyle = isDark ? "rgba(255,255,255,0.06)" : "#E4ECE8";
    ctx.fillRect(regBox.x + 12, groundY, w - 42, 8);

    const hx = regBox.x + 46;
    ctx.fillStyle = isDark ? "#C89F4F" : "#F2E1B6";
    ctx.strokeStyle = "#B39352";
    ctx.lineWidth = 1.3;
    ctx.fillRect(hx - 18, groundY - 26, 36, 26);
    ctx.strokeRect(hx - 18, groundY - 26, 36, 26);
    ctx.beginPath();
    ctx.moveTo(hx - 22, groundY - 26);
    ctx.lineTo(hx, groundY - 44);
    ctx.lineTo(hx + 22, groundY - 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const lx = regBox.x + regBox.w - 66;
    ctx.fillStyle = "#9BC7D2";
    ctx.fillRect(lx - 26, groundY - 32, 19, 32);
    ctx.fillStyle = "#6BA7B7";
    ctx.fillRect(lx - 4, groundY - 48, 25, 48);
    ctx.fillStyle = isDark ? "#0d131f" : "#ffffff";
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 2; c++) {
        ctx.fillRect(lx + 1 + c * 9, groundY - 42 + r * 9, 5, 5);
      }
    }

    const arrY = groundY + 4;
    ctx.strokeStyle = "#4F93A6";
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(hx + 28, arrY);
    ctx.lineTo(lx - 34, arrY);
    ctx.stroke();

    const cx = w - 52;
    ctx.strokeStyle = "#8F7BB8";
    ctx.lineWidth = 1.8;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(lx + 26, arrY);
    ctx.lineTo(cx - 26, arrY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = isDark ? "rgba(143, 123, 184, 0.32)" : "#E6DFF2";
    ctx.strokeStyle = "#8F7BB8";
    ctx.lineWidth = 1.4;
    ctx.fillRect(cx - 20, groundY - 16, 40, 14);
    ctx.strokeRect(cx - 20, groundY - 16, 40, 14);
    ctx.beginPath();
    ctx.arc(cx - 11, groundY, 4, 0, Math.PI * 2);
    ctx.arc(cx + 11, groundY, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = "700 11px 'Inter', sans-serif";
    ctx.fillStyle = cssVar("--text-primary");
    ctx.textAlign = "center";
    ctx.fillText(state.lang === "zh" ? "居家 (Home)" : "Home", hx, regBox.y + 110);
    ctx.fillText(state.lang === "zh" ? "区内活动 (Local activity)" : "Local activity", lx - 2, regBox.y + 110);
    ctx.fillText(state.lang === "zh" ? "区外出行 (Outside)" : "Outside travel", cx, regBox.y + 110);

    ctx.font = "700 11.5px 'Inter', sans-serif";
    ctx.fillStyle = cssVar("--text-primary");
    ctx.fillText(
      state.lang === "zh"
        ? `相同的平均区内活动率 (${Math.round(mu * 100)}% 的天数)`
        : `Same average local activity (${Math.round(mu * 100)}% of days)`,
      w / 2,
      150
    );

    const cardY = 180;
    const cardH = 104;
    const cardW = (w - 40) / 2;

    const rLow = Math.max(0.05, Math.min(mu - 0.05, 0.15 * (mu / 0.60)));
    const rHigh = Math.min(0.96, Math.max(mu + 0.05, 1 - (1 - 0.90) * ((1 - mu) / 0.40)));
    const effLow = mu * (1 - pol) + rLow * pol;
    const effHigh = mu * (1 - pol) + rHigh * pol;

    const drawPerson = (px, py, fillCol, strokeCol) => {
      ctx.fillStyle = fillCol;
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(px, py - 24, 5.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(px - 6, py - 16, 12, 20, 4);
      ctx.fill();
      ctx.stroke();
    };

    const ax = 14;
    ctx.fillStyle = "#4F93A6";
    ctx.font = "700 12px 'Inter', sans-serif";
    ctx.fillText(state.lang === "zh" ? "社区 A (Neighbourhood A)" : "Neighbourhood A", ax + cardW / 2, cardY - 7);

    ctx.fillStyle = isDark ? "rgba(255,255,255,0.03)" : "#F7FAFB";
    ctx.strokeStyle = isDark ? "rgba(107,167,183,0.40)" : "#D2DCE2";
    ctx.lineWidth = 1.1;
    ctx.fillRect(ax, cardY, cardW, cardH);
    ctx.strokeRect(ax, cardY, cardW, cardH);

    for (let i = 0; i < 5; i++) {
      drawPerson(ax + cardW * (0.18 + i * 0.16), cardY + 62, "#6BA7B7", "#3A7C8E");
    }
    ctx.strokeStyle = "#4F93A6";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ax + cardW * 0.18, cardY + 76);
    ctx.lineTo(ax + cardW * 0.82, cardY + 76);
    ctx.stroke();

    ctx.font = "11px 'Inter', sans-serif";
    ctx.fillStyle = cssVar("--text-secondary");
    ctx.fillText(
      state.lang === "zh" ? `全体居民规律交替 (${Math.round(mu * 100)}%)` : `All residents alternate (${Math.round(mu * 100)}%)`,
      ax + cardW / 2,
      cardY + cardH + 17
    );
    ctx.font = "700 11px 'Inter', sans-serif";
    ctx.fillStyle = "#4F93A6";
    ctx.fillText(state.lang === "zh" ? "高日常起伏" : "High everyday fluctuation", ax + cardW / 2, cardY + cardH + 34);

    const bx = ax + cardW + 12;
    ctx.fillStyle = "#D5697F";
    ctx.font = "700 12px 'Inter', sans-serif";
    ctx.fillText(state.lang === "zh" ? "社区 B (Neighbourhood B)" : "Neighbourhood B", bx + cardW / 2, cardY - 7);

    ctx.fillStyle = isDark ? "rgba(255,255,255,0.03)" : "#F7FAFB";
    ctx.strokeStyle = isDark ? "rgba(213,105,127,0.40)" : "#D2DCE2";
    ctx.fillRect(bx, cardY, cardW, cardH);
    ctx.strokeRect(bx, cardY, cardW, cardH);

    drawPerson(bx + cardW * 0.18, cardY + 62, isDark ? "#C89F4F" : "#F2E1B6", "#B5893A");
    drawPerson(bx + cardW * 0.33, cardY + 62, isDark ? "#C89F4F" : "#F2E1B6", "#B5893A");
    drawPerson(bx + cardW * 0.56, cardY + 62, "#D88C9A", "#BD5168");
    drawPerson(bx + cardW * 0.70, cardY + 62, "#D88C9A", "#BD5168");
    drawPerson(bx + cardW * 0.84, cardY + 62, "#D88C9A", "#BD5168");

    ctx.strokeStyle = "#D5697F";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx + cardW * 0.54, cardY + 76);
    ctx.lineTo(bx + cardW * 0.87, cardY + 76);
    ctx.stroke();

    ctx.font = "700 10.5px 'Inter', sans-serif";
    ctx.fillStyle = "#C89F4F";
    ctx.fillText(
      state.lang === "zh" ? `极少外出 (${Math.round(effLow * 100)}%)` : `Rarely out (${Math.round(effLow * 100)}%)`,
      bx + cardW * 0.25,
      cardY + cardH + 17
    );
    ctx.fillStyle = "#D5697F";
    ctx.fillText(
      state.lang === "zh" ? `几乎每天 (${Math.round(effHigh * 100)}%)` : `Almost daily (${Math.round(effHigh * 100)}%)`,
      bx + cardW * 0.73,
      cardY + cardH + 17
    );
    ctx.font = "700 11px 'Inter', sans-serif";
    ctx.fillText(state.lang === "zh" ? "宽离散、低日常起伏" : "Wide spread, low fluctuation", bx + cardW / 2, cardY + cardH + 34);
  }

  function renderFig1C(shockMag, mu, pol) {
    const canvas = document.getElementById("fig1c-canvas");
    const setup = setupCanvas(canvas, 335);
    if (!setup) return;
    const { ctx, w, h } = setup;

    const padTop = 36;
    const padBot = 44;
    const ph = h - padTop - padBot;

    const curveL = 46;
    const curveW = Math.floor((w - 76) * 0.68);
    const barL = curveL + curveW + 22;
    const barW = w - barL - 14;

    const rLow = Math.max(0.05, Math.min(mu - 0.05, 0.15 * (mu / 0.60)));
    const rHigh = Math.min(0.96, Math.max(mu + 0.05, 1 - (1 - 0.90) * ((1 - mu) / 0.40)));
    const effLow = mu * (1 - pol) + rLow * pol;
    const effHigh = mu * (1 - pol) + rHigh * pol;
    const wHigh = Math.abs(effHigh - effLow) > 1e-4 ? (mu - effLow) / (effHigh - effLow) : 0.5;
    const wLow = 1 - wHigh;

    const dropAt = (r) => (r - oddsPost(r, -shockMag)) * 100;
    const dropMu = dropAt(mu);
    const dropLow = dropAt(effLow);
    const dropHigh = dropAt(effHigh);
    const dropB = wLow * dropLow + wHigh * dropHigh;

    const propSlope = dropMu / Math.max(0.05, mu);
    const yMax = Math.max(44, Math.ceil((Math.min(60, propSlope) + 3) / 5) * 5);

    const xCurve = (r) => curveL + r * curveW;
    const yPP = (pp) => padTop + ph - (pp / yMax) * ph;

    ctx.font = "600 10.5px 'Inter', sans-serif";
    ctx.strokeStyle = cssVar("--text-primary");
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(curveL, 15);
    ctx.lineTo(curveL + 18, 15);
    ctx.stroke();
    ctx.fillStyle = cssVar("--text-primary");
    ctx.textAlign = "left";
    ctx.fillText(state.lang === "zh" ? "共同几率变化" : "Common odds change", curveL + 23, 19);

    const leg2X = curveL + (state.lang === "zh" ? 118 : 158);
    ctx.strokeStyle = cssVar("--text-muted");
    ctx.lineWidth = 1.8;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(leg2X, 15);
    ctx.lineTo(leg2X + 18, 15);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = cssVar("--text-secondary");
    ctx.fillText(state.lang === "zh" ? "等比例下降" : "Proportional drop", leg2X + 23, 19);

    ctx.fillStyle = cssVar("--text-primary");
    ctx.font = "700 10.5px 'Inter', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(state.lang === "zh" ? `在 ${Math.round(mu * 100)}% 均值下` : `At ${Math.round(mu * 100)}% mean`, barL + barW / 2, 19);

    ctx.font = "10px 'JetBrains Mono', monospace";
    for (let yv = 0; yv <= yMax; yv += 10) {
      const yy = yPP(yv);
      ctx.strokeStyle = yv === 0 ? cssVar("--border-strong") : cssVar("--grid-line");
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(curveL, yy);
      ctx.lineTo(curveL + curveW, yy);
      ctx.moveTo(barL, yy);
      ctx.lineTo(barL + barW, yy);
      ctx.stroke();
      ctx.fillStyle = cssVar("--text-muted");
      ctx.textAlign = "right";
      ctx.fillText(yv + "", curveL - 6, yy + 3.5);
    }

    ctx.strokeStyle = cssVar("--border-strong");
    ctx.beginPath();
    ctx.moveTo(curveL, padTop);
    ctx.lineTo(curveL, padTop + ph);
    ctx.moveTo(barL, padTop);
    ctx.lineTo(barL, padTop + ph);
    ctx.stroke();

    ctx.fillStyle = state.theme === "dark" ? "rgba(107, 167, 183, 0.10)" : "rgba(220, 229, 234, 0.40)";
    ctx.beginPath();
    ctx.moveTo(xCurve(0), yPP(0));
    for (let i = 0; i <= 120; i++) {
      const r = i / 120;
      ctx.lineTo(xCurve(r), yPP(dropAt(r)));
    }
    ctx.lineTo(xCurve(1), yPP(0));
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = cssVar("--text-muted");
    ctx.lineWidth = 1.9;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    for (let i = 0; i <= 100; i++) {
      const r = i / 100;
      const pp = Math.min(yMax, Math.min(r * 100, propSlope * r));
      if (i === 0) ctx.moveTo(xCurve(r), yPP(pp));
      else ctx.lineTo(xCurve(r), yPP(pp));
    }
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = cssVar("--text-primary");
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const r = i / 120;
      const pp = dropAt(r);
      if (i === 0) ctx.moveTo(xCurve(r), yPP(pp));
      else ctx.lineTo(xCurve(r), yPP(pp));
    }
    ctx.stroke();

    const barCenterX_A = barL + barW * 0.30;
    const barCenterX_B = barL + barW * 0.74;
    const singleBarW = Math.min(36, barW * 0.30);

    ctx.strokeStyle = "#4F93A6";
    ctx.lineWidth = 1.3;
    ctx.setLineDash([2.5, 3]);
    ctx.beginPath();
    ctx.moveTo(xCurve(mu), yPP(dropMu));
    ctx.lineTo(barCenterX_A - singleBarW / 2, yPP(dropMu));
    ctx.stroke();
    ctx.setLineDash([]);

    const markers = [
      { r: effLow, pp: dropLow, col: "#C89F4F", dx: -2, dy: -22 },
      { r: mu, pp: dropMu, col: "#4F93A6", dx: -24, dy: -23 },
      { r: effHigh, pp: dropHigh, col: "#D5697F", dx: 12, dy: -22 }
    ];
    markers.forEach((m) => {
      const mx = xCurve(m.r);
      const my = yPP(m.pp);
      ctx.strokeStyle = m.col;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(mx + m.dx * 0.7, my + m.dy + 5);
      ctx.stroke();

      ctx.fillStyle = m.col;
      ctx.beginPath();
      ctx.arc(mx, my, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = cssVar("--bg-canvas");
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.font = "700 11px 'JetBrains Mono', monospace";
      ctx.fillStyle = m.col;
      ctx.textAlign = "center";
      ctx.fillText(`${m.pp.toFixed(1)} pp`, mx + m.dx, my + m.dy);
    });

    const drawNBar = (cx, pp, fillCol, strokeCol, lbl) => {
      const topY = yPP(pp);
      const bh = padTop + ph - topY;
      ctx.fillStyle = fillCol;
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 1.4;
      ctx.fillRect(cx - singleBarW / 2, topY, singleBarW, bh);
      ctx.strokeRect(cx - singleBarW / 2, topY, singleBarW, bh);

      ctx.font = "700 11px 'JetBrains Mono', monospace";
      ctx.fillStyle = strokeCol;
      ctx.textAlign = "center";
      ctx.fillText(`${pp.toFixed(1)} pp`, cx, topY - 7);
      ctx.font = "700 11.5px 'Inter', sans-serif";
      ctx.fillText(lbl, cx, padTop + ph + 17);
    };

    drawNBar(barCenterX_A, dropMu, "rgba(127, 180, 195, 0.78)", "#4F93A6", "A");
    drawNBar(barCenterX_B, dropB, "rgba(227, 156, 169, 0.78)", "#D5697F", "B");

    ctx.font = "10px 'JetBrains Mono', monospace";
    ctx.fillStyle = cssVar("--text-muted");
    ctx.textAlign = "center";
    [0, effLow, mu, effHigh, 1.0].forEach((rv) => {
      ctx.fillText(`${Math.round(rv * 100)}%`, xCurve(rv), padTop + ph + 16);
    });

    ctx.font = "600 11px 'Inter', sans-serif";
    ctx.fillStyle = cssVar("--text-secondary");
    ctx.fillText(state.lang === "zh" ? "平时区内活动率" : "Usual local activity rate", curveL + curveW / 2, h - 6);
    ctx.fillText(state.lang === "zh" ? "社区" : "Neighbourhood", barL + barW / 2, h - 6);

    const liveReadout = document.getElementById("fig1-live-readout");
    if (liveReadout) {
      const a1 = Number(dropMu.toFixed(1));
      const b1 = Number(dropB.toFixed(1));
      liveReadout.textContent = `A: ${a1.toFixed(1)} pp vs. B: ${b1.toFixed(1)} pp (Δ = +${(a1 - b1).toFixed(1)} pp)`;
    }
  }

  // =========================================================================
  // 2. MANUSCRIPT FIGURE 2 (Panels a, b, c, d)
  // =========================================================================
  let hits2A = [];
  let hits2B = [];
  let hits2C = [];
  let hits2D = [];

  function renderFig2() {
    renderFig2A();
    renderFig2B();
    renderFig2C();
    renderFig2D();
  }

  function renderFig2A() {
    const canvas = document.getElementById("fig2a-canvas");
    const setup = setupCanvas(canvas, 315);
    if (!setup) return;
    const { ctx, w, h } = setup;
    hits2A = [];

    const pad = { l: 46, r: 22, t: 22, b: 46 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    const pa = DATA.fig2.panel_a[state.fig2Weight];
    const sObs = pa.series.observed;
    const sOdds = pa.series.pred_odds;
    const sProp = pa.series.pred_proportion;
    const loShape = pa.shape_ci_low;
    const hiShape = pa.shape_ci_high;

    const yMax = state.fig2Weight === "event" ? 33 : 27.5;
    const xBand = (b) => pad.l + ((b - 1) / 4) * (pw - 36) + 18;
    const yOf = (v) => pad.t + ph - (Math.max(-2, Math.min(yMax, v)) / yMax) * ph;

    ctx.font = "10px 'JetBrains Mono', monospace";
    for (let yv = 0; yv <= yMax; yv += 5) {
      const yy = yOf(yv);
      ctx.strokeStyle = yv === 0 ? cssVar("--border-strong") : cssVar("--grid-line");
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.l, yy);
      ctx.lineTo(w - pad.r, yy);
      ctx.stroke();
      ctx.fillStyle = cssVar("--text-muted");
      ctx.textAlign = "right";
      ctx.fillText(yv + "", pad.l - 7, yy + 3.5);
    }

    ctx.strokeStyle = state.theme === "dark" ? "rgba(174, 188, 202, 0.11)" : "rgba(174, 188, 202, 0.22)";
    ctx.lineWidth = 0.8;
    DATA.fig2.unit_centred_lines.forEach((u) => {
      ctx.beginPath();
      u.vals.forEach((v, i) => {
        const xx = xBand(i + 1);
        const yy = yOf(v);
        if (i === 0) ctx.moveTo(xx, yy);
        else ctx.lineTo(xx, yy);
      });
      ctx.stroke();
    });

    ctx.fillStyle = state.theme === "dark" ? "rgba(107, 167, 183, 0.22)" : "rgba(206, 218, 226, 0.76)";
    ctx.beginPath();
    hiShape.forEach((v, i) => {
      const xx = xBand(i + 1);
      if (i === 0) ctx.moveTo(xx, yOf(v));
      else ctx.lineTo(xx, yOf(v));
    });
    for (let i = 4; i >= 0; i--) {
      ctx.lineTo(xBand(i + 1), yOf(loShape[i]));
    }
    ctx.closePath();
    ctx.fill();

    const drawCurve = (arr, col, dash, lw, shape, label) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.setLineDash(dash);
      ctx.beginPath();
      arr.forEach((v, i) => {
        const xx = xBand(i + 1);
        const yy = yOf(v);
        if (i === 0) ctx.moveTo(xx, yy);
        else ctx.lineTo(xx, yy);
      });
      ctx.stroke();
      ctx.setLineDash([]);

      arr.forEach((v, i) => {
        const xx = xBand(i + 1);
        const yy = yOf(v);
        ctx.fillStyle = col;
        if (shape === "square") {
          ctx.fillRect(xx - 3.4, yy - 3.4, 6.8, 6.8);
        } else if (shape === "diamond") {
          ctx.save();
          ctx.translate(xx, yy);
          ctx.rotate(Math.PI / 4);
          ctx.fillRect(-3.2, -3.2, 6.4, 6.4);
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(xx, yy, 4.2, 0, Math.PI * 2);
          ctx.fill();
        }
        hits2A.push({
          x: xx,
          y: yy,
          r: 11,
          html: `<div class="tt-title">${label} · Group ${i + 1}</div>
            <div class="tt-row"><span>Validation response:</span><strong class="mono">${v.toFixed(2)} pp</strong></div>
            <div class="tt-row"><span>95% shape CI:</span><strong class="mono">[${loShape[i].toFixed(2)}, ${hiShape[i].toFixed(2)}]</strong></div>`
        });
      });
    };

    drawCurve(sProp, cssVar("--text-muted"), [2.5, 3], 1.8, "diamond", "Proportional drop");
    drawCurve(sOdds, "#4F93A6", [6, 4], 2.2, "square", "Common odds change");
    drawCurve(sObs, cssVar("--text-primary"), [], 2.6, "circle", "Observed");

    ctx.font = "700 11px 'JetBrains Mono', monospace";
    ctx.fillStyle = cssVar("--text-primary");
    ctx.textAlign = "right";
    ctx.fillText(sObs[0].toFixed(1), xBand(1) - 8, yOf(sObs[0]) + 4);
    ctx.textAlign = "center";
    ctx.fillText(sObs[2].toFixed(1), xBand(3), yOf(sObs[2]) - 10);
    ctx.textAlign = "left";
    ctx.fillText(sObs[4].toFixed(1), xBand(5) + 8, yOf(sObs[4]) + 4);

    ctx.font = "700 10.5px 'JetBrains Mono', monospace";
    ctx.fillStyle = cssVar("--text-secondary");
    ctx.textAlign = "right";
    ctx.fillText(
      `Shape RMSE: ${pa.rmse.odds.est.toFixed(2)} vs ${pa.rmse.proportion.est.toFixed(2)} pp`,
      w - pad.r - 4,
      pad.t + ph - 10
    );

    const gLabels = state.lang === "zh"
      ? ["1 极少外出", "2", "3 规律交替", "4", "5 几乎每天"]
      : ["1 Rarely out", "2", "3 Alternating", "4", "5 Almost daily"];
    ctx.font = "10px 'Inter', sans-serif";
    ctx.fillStyle = cssVar("--text-secondary");
    ctx.textAlign = "center";
    for (let b = 1; b <= 5; b++) {
      ctx.fillText(gLabels[b - 1], xBand(b), pad.t + ph + 18);
    }
    ctx.font = "600 10.5px 'Inter', sans-serif";
    ctx.fillText(state.lang === "zh" ? "平时区内活动分组" : "Usual local activity group", pad.l + pw / 2, h - 6);
  }

  function renderFig2B() {
    const canvas = document.getElementById("fig2b-canvas");
    const setup = setupCanvas(canvas, 315);
    if (!setup) return;
    const { ctx, w, h } = setup;
    hits2B = [];

    const pad = { l: 46, r: 28, t: 22, b: 46 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    const pbAll = DATA.fig2.panel_b;
    const pb = pbAll[state.fig2Weight];
    const yMin = -3.2;
    const yMax = 17.6;
    const xBand = (b) => pad.l + ((b - 1) / 4) * (pw - 64) + 14;
    const yOf = (v) => pad.t + ph - ((v - yMin) / (yMax - yMin)) * ph;

    ctx.font = "10px 'JetBrains Mono', monospace";
    [0, 5, 10, 15].forEach((yv) => {
      const yy = yOf(yv);
      ctx.strokeStyle = yv === 0 ? cssVar("--zero-line") : cssVar("--grid-line");
      ctx.lineWidth = yv === 0 ? 1.3 : 1;
      ctx.beginPath();
      ctx.moveTo(pad.l, yy);
      ctx.lineTo(w - pad.r, yy);
      ctx.stroke();
      ctx.fillStyle = cssVar("--text-muted");
      ctx.textAlign = "right";
      ctx.fillText(yv + "", pad.l - 7, yy + 3.5);
    });

    ctx.fillStyle = state.theme === "dark" ? "rgba(255, 255, 255, 0.055)" : "#ECF1F4";
    ctx.beginPath();
    pbAll.iqr_q75.forEach((v, i) => {
      const xx = xBand(i + 1);
      if (i === 0) ctx.moveTo(xx, yOf(v));
      else ctx.lineTo(xx, yOf(v));
    });
    for (let i = 4; i >= 0; i--) {
      ctx.lineTo(xBand(i + 1), yOf(pbAll.iqr_q25[i]));
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = state.theme === "dark" ? "rgba(107, 167, 183, 0.24)" : "rgba(199, 213, 223, 0.80)";
    ctx.beginPath();
    pb.ci_high.forEach((v, i) => {
      const xx = xBand(i + 1);
      if (i === 0) ctx.moveTo(xx, yOf(v));
      else ctx.lineTo(xx, yOf(v));
    });
    for (let i = 4; i >= 0; i--) {
      ctx.lineTo(xBand(i + 1), yOf(pb.ci_low[i]));
    }
    ctx.closePath();
    ctx.fill();

    const drawRebased = (arr, col, dash, lw, sq, name) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.setLineDash(dash);
      ctx.beginPath();
      arr.forEach((v, i) => {
        const xx = xBand(i + 1);
        const yy = yOf(v);
        if (i === 0) ctx.moveTo(xx, yy);
        else ctx.lineTo(xx, yy);
      });
      ctx.stroke();
      ctx.setLineDash([]);

      arr.forEach((v, i) => {
        const xx = xBand(i + 1);
        const yy = yOf(v);
        ctx.fillStyle = col;
        if (sq) ctx.fillRect(xx - 3.3, yy - 3.3, 6.6, 6.6);
        else {
          ctx.beginPath();
          ctx.arc(xx, yy, 4.1, 0, Math.PI * 2);
          ctx.fill();
        }
        hits2B.push({
          x: xx,
          y: yy,
          r: 11,
          html: `<div class="tt-title">${name} · Group ${i + 1}</div>
            <div class="tt-row"><span>Response vs Group 1:</span><strong class="mono">${fmtSigned(v, 2)} pp</strong></div>
            <div class="tt-row"><span>County IQR:</span><strong class="mono">[${fmtSigned(pbAll.iqr_q25[i], 2)}, ${fmtSigned(pbAll.iqr_q75[i], 2)}]</strong></div>`
        });
      });
    };

    drawRebased(pb.conditional, "#8F7BB8", [5, 4], 1.8, true, "Excluding outside travel");
    drawRebased(pb.marginal, cssVar("--text-primary"), [], 2.5, false, "All days");

    const peakY = yOf(pb.marginal[2]);
    const highY = yOf(pb.marginal[4]);
    const arrowX = xBand(5) + 28;

    ctx.strokeStyle = cssVar("--text-muted");
    ctx.lineWidth = 1.0;
    ctx.setLineDash([2.5, 2.5]);
    ctx.beginPath();
    ctx.moveTo(xBand(3) + 6, peakY);
    ctx.lineTo(arrowX, peakY);
    ctx.moveTo(xBand(5) + 6, highY);
    ctx.lineTo(arrowX, highY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = cssVar("--text-primary");
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(arrowX, peakY + 2);
    ctx.lineTo(arrowX, highY - 2);
    ctx.stroke();

    [-1, 1].forEach((dir) => {
      const ay = dir < 0 ? peakY + 2 : highY - 2;
      ctx.beginPath();
      ctx.moveTo(arrowX - 3.5, ay - dir * 4.5);
      ctx.lineTo(arrowX, ay);
      ctx.lineTo(arrowX + 3.5, ay - dir * 4.5);
      ctx.stroke();
    });

    const mh = pb.mid_high;
    ctx.textAlign = "right";
    ctx.font = "700 11.5px 'JetBrains Mono', monospace";
    ctx.fillStyle = cssVar("--text-primary");
    ctx.fillText(`${mh.est.toFixed(2)} pp`, arrowX + 12, peakY - 28);
    ctx.font = "10px 'JetBrains Mono', monospace";
    ctx.fillStyle = cssVar("--text-secondary");
    ctx.fillText(`[${mh.sim_low.toFixed(2)}, ${mh.sim_high.toFixed(2)}]`, arrowX + 12, peakY - 16);
    ctx.fillStyle = "#8F7BB8";
    ctx.fillText(`${mh.cond_est.toFixed(2)} pp excl. outside`, arrowX + 12, peakY - 4);

    const gLabels = state.lang === "zh"
      ? ["1 极少外出", "2", "3 规律交替", "4", "5 几乎每天"]
      : ["1 Rarely out", "2", "3 Alternating", "4", "5 Almost daily"];
    ctx.font = "10px 'Inter', sans-serif";
    ctx.fillStyle = cssVar("--text-secondary");
    ctx.textAlign = "center";
    for (let b = 1; b <= 5; b++) {
      ctx.fillText(gLabels[b - 1], xBand(b), pad.t + ph + 18);
    }
    ctx.font = "600 10.5px 'Inter', sans-serif";
    ctx.fillText(state.lang === "zh" ? "平时区内活动分组" : "Usual local activity group", pad.l + (pw - 36) / 2, h - 6);
  }

  function renderFig2C() {
    const canvas = document.getElementById("fig2c-canvas");
    const setup = setupCanvas(canvas, 360);
    if (!setup) return;
    const { ctx, w, h } = setup;
    hits2C = [];

    const pad = { l: 48, r: 20, t: 18, b: 44 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    const dMin = -10.0;
    const dMax = 20.5;
    const xOf = (v) => pad.l + ((v - dMin) / (dMax - dMin)) * pw;
    const yOf = (v) => pad.t + ph - ((v - dMin) / (dMax - dMin)) * ph;

    ctx.fillStyle = state.theme === "dark" ? "rgba(45, 212, 191, 0.04)" : "#F7FAFB";
    ctx.fillRect(xOf(0), yOf(dMax), xOf(dMax) - xOf(0), yOf(0) - yOf(dMax));

    ctx.font = "10px 'JetBrains Mono', monospace";
    [-10, 0, 10, 20].forEach((tv) => {
      const xx = xOf(tv);
      const yy = yOf(tv);
      ctx.strokeStyle = tv === 0 ? cssVar("--zero-line") : cssVar("--grid-line");
      ctx.lineWidth = tv === 0 ? 1.2 : 1;
      ctx.setLineDash(tv === 0 ? [3, 3] : []);
      ctx.beginPath();
      ctx.moveTo(xx, pad.t);
      ctx.lineTo(xx, pad.t + ph);
      ctx.moveTo(pad.l, yy);
      ctx.lineTo(w - pad.r, yy);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = cssVar("--text-muted");
      ctx.textAlign = "center";
      ctx.fillText(tv < 0 ? "−10" : String(tv), xx, pad.t + ph + 16);
      ctx.textAlign = "right";
      ctx.fillText(tv < 0 ? "−10" : String(tv), pad.l - 7, yy + 3.5);
    });

    ctx.strokeStyle = cssVar("--text-muted");
    ctx.lineWidth = 1.3;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(xOf(-9.5), yOf(-9.5));
    ctx.lineTo(xOf(19.5), yOf(19.5));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = cssVar("--text-muted");
    ctx.font = "italic 10.5px 'JetBrains Mono', monospace";
    ctx.textAlign = "right";
    ctx.fillText("1:1", xOf(19.6), yOf(17.2));

    const pts = DATA.fig2.panel_c.points
      .filter((p) => state.fig2HazardFilter === "all" || p.hazard_group === state.fig2HazardFilter)
      .slice()
      .sort((a, b) => b.tracts - a.tracts);

    const radOf = (tr) => 3.0 + 6.5 * Math.sqrt(tr / 600.0);

    pts.forEach((p) => {
      const xx = xOf(p.county_gap);
      const yy = yOf(p.tract_gap);
      const r = radOf(p.tracts);
      const col = HAZARD_COLORS[p.hazard_group] || "#D5697F";

      ctx.fillStyle = col;
      ctx.globalAlpha = 0.82;
      ctx.beginPath();
      ctx.arc(xx, yy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.strokeStyle = state.theme === "dark" ? "rgba(6,8,13,0.88)" : "#FFFFFF";
      ctx.lineWidth = 0.9;
      ctx.stroke();

      const evName = state.lang === "zh" ? p.event_label_zh : p.event_label;
      hits2C.push({
        x: xx,
        y: yy,
        r: Math.max(8, r + 3),
        html: `<div class="tt-title">${p.county_name} County · ${evName}</div>
          <div class="tt-row"><span>County middle − highest:</span><strong class="mono">${fmtSigned(p.county_gap, 2)} pp</strong></div>
          <div class="tt-row"><span>Within-tract middle − highest:</span><strong class="mono">${fmtSigned(p.tract_gap, 2)} pp</strong></div>
          <div class="tt-row"><span>Scored tracts:</span><strong class="mono">${Math.round(p.tracts)}</strong></div>`
      });
    });

    const pc = DATA.fig2.panel_c;
    ctx.textAlign = "left";
    ctx.fillStyle = cssVar("--text-primary");
    ctx.font = "700 11px 'JetBrains Mono', monospace";
    ctx.fillText(`r = ${pc.r.toFixed(2)}  ·  ${Math.round(pc.retention_pct)}% retained`, pad.l + 12, pad.t + 18);
    ctx.fillText(`${pc.positive_counties} of ${pc.total_counties} counties > 0`, pad.l + 12, pad.t + 34);

    ctx.font = "10px 'JetBrains Mono', monospace";
    ctx.fillStyle = cssVar("--text-muted");
    ctx.fillText("Tracts:", pad.l + 12, pad.t + 54);
    [[20, 62], [150, 102], [600, 152]].forEach(([ntr, dx]) => {
      const r = radOf(ntr);
      ctx.fillStyle = cssVar("--text-muted");
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.arc(pad.l + dx, pad.t + 51, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillText(String(ntr), pad.l + dx + r + 4, pad.t + 54);
    });

    ctx.font = "600 10.5px 'Inter', sans-serif";
    ctx.fillStyle = cssVar("--text-secondary");
    ctx.textAlign = "center";
    ctx.fillText(
      state.lang === "zh" ? "全县中间组减最高组 (pp)" : "County middle minus highest group (pp)",
      pad.l + pw / 2,
      h - 6
    );
  }

  function renderFig2D() {
    const canvas = document.getElementById("fig2d-canvas");
    const setup = setupCanvas(canvas, 360);
    if (!setup) return;
    const { ctx, w, h } = setup;
    hits2D = [];

    const list = DATA.fig2.panel_d.events
      .filter((e) => state.fig2HazardFilter === "all" || e.hazard_group === state.fig2HazardFilter)
      .slice()
      .reverse();

    const pad = { l: 148, r: 18, t: 14, b: 42 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;
    const xMin = -10.0;
    const xMax = 20.0;
    const xOf = (v) => pad.l + ((Math.max(xMin, Math.min(xMax, v)) - xMin) / (xMax - xMin)) * pw;
    const rowH = ph / Math.max(1, list.length);

    const firstNegIdx = list.findIndex((e) => e.tract_gap < 0);
    if (firstNegIdx !== -1) {
      const yNegTop = pad.t + firstNegIdx * rowH;
      ctx.fillStyle = state.theme === "dark" ? "rgba(143, 123, 184, 0.08)" : "#F6F4F7";
      ctx.fillRect(pad.l, yNegTop, pw, pad.t + ph - yNegTop);
      ctx.font = "600 10px 'JetBrains Mono', monospace";
      ctx.fillStyle = cssVar("--text-muted");
      ctx.textAlign = "right";
      const negCnt = list.filter((e) => e.tract_gap < 0).length;
      ctx.fillText(`Negative (${negCnt}/${list.length})`, w - pad.r - 6, pad.t + ph - 10);
    }

    ctx.font = "10px 'JetBrains Mono', monospace";
    [-10, 0, 10, 20].forEach((xv) => {
      const xx = xOf(xv);
      ctx.strokeStyle = xv === 0 ? cssVar("--zero-line") : cssVar("--grid-line");
      ctx.lineWidth = xv === 0 ? 1.3 : 1;
      ctx.beginPath();
      ctx.moveTo(xx, pad.t);
      ctx.lineTo(xx, pad.t + ph);
      ctx.stroke();
      ctx.fillStyle = cssVar("--text-muted");
      ctx.textAlign = "center";
      ctx.fillText(xv < 0 ? "−10" : String(xv), xx, pad.t + ph + 16);
    });

    const jitter = [-0.18, 0.15, 0.04, -0.09, 0.20, -0.03];
    list.forEach((ev, idx) => {
      const yy = pad.t + (idx + 0.5) * rowH;
      const col = HAZARD_COLORS[ev.hazard_group] || "#D5697F";
      const nm = state.lang === "zh" ? ev.label_zh : ev.label_en;

      ctx.fillStyle = cssVar("--text-secondary");
      ctx.font = "10.5px 'Inter', sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(nm, pad.l - 8, yy + 3.5);

      ev.county_dots.forEach((cd, ci) => {
        const dy = jitter[ci % jitter.length] * rowH;
        ctx.fillStyle = state.theme === "dark" ? "rgba(174, 188, 202, 0.36)" : "rgba(142, 159, 169, 0.40)";
        ctx.beginPath();
        ctx.arc(xOf(cd.gap), yy + dy, 2.3, 0, Math.PI * 2);
        ctx.fill();
      });

      const dyOff = Math.min(2.4, rowH * 0.16);
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(xOf(ev.county_gap), yy - dyOff);
      ctx.lineTo(xOf(ev.tract_gap), yy + dyOff);
      ctx.stroke();

      ctx.fillStyle = cssVar("--bg-canvas");
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(xOf(ev.county_gap), yy - dyOff, 3.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(xOf(ev.tract_gap), yy + dyOff, 4.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = cssVar("--bg-canvas");
      ctx.lineWidth = 0.9;
      ctx.stroke();

      hits2D.push({
        yMin: yy - rowH / 2,
        yMax: yy + rowH / 2,
        html: `<div class="tt-title">${nm} (${ev.units} county unit${ev.units > 1 ? "s" : ""})</div>
          <div class="tt-row"><span>Within same tract (3 − 5):</span><strong class="mono">${fmtSigned(ev.tract_gap, 2)} pp</strong></div>
          <div class="tt-row"><span>Excl. outside travel (3 − 5):</span><strong class="mono">${fmtSigned(ev.cond_tract_gap, 2)} pp</strong></div>
          <div class="tt-row"><span>County overall (3 − 5):</span><strong class="mono">${fmtSigned(ev.county_gap, 2)} pp</strong></div>`
      });
    });

    ctx.font = "600 10.5px 'Inter', sans-serif";
    ctx.fillStyle = cssVar("--text-secondary");
    ctx.textAlign = "center";
    ctx.fillText(
      state.lang === "zh" ? "中间组减最高组 (pp)" : "Middle minus highest group (pp)",
      pad.l + pw / 2,
      h - 6
    );
  }

  // =========================================================================
  // 3. MANUSCRIPT FIGURE 3 (3a Forest, 3b Prediction Gains, 3c Harris + Phase)
  // =========================================================================
  let hits3A = [];
  let hits3B = [];
  let harrisScreenCache = [];
  let phaseHitPoints = [];

  function renderFig3() {
    renderFig3A();
    renderFig3B();
    renderFig3CMaps();
    renderHarrisPhaseSpace();
  }

  function renderFig3A() {
    const canvas = document.getElementById("fig3a-canvas");
    const setup = setupCanvas(canvas, 335);
    if (!setup) return;
    const { ctx, w, h } = setup;
    hits3A = [];

    const isDark = state.theme === "dark";
    const pad = { l: 178, r: 18, t: 16, b: 42 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;
    const xMin = -0.45;
    const xMax = 0.45;
    const xOf = (v) => pad.l + ((v - xMin) / (xMax - xMin)) * pw;
    const rowH = ph / FEATURE_ORDER.length;

    ctx.fillStyle = isDark ? "rgba(66, 134, 154, 0.10)" : "#F3F8FA";
    ctx.fillRect(pad.l, pad.t, pw, rowH * 2);
    ctx.fillStyle = isDark ? "rgba(201, 91, 116, 0.10)" : "#FAF4F6";
    ctx.fillRect(pad.l, pad.t + rowH * 2, pw, rowH * 2);

    ctx.font = "10px 'JetBrains Mono', monospace";
    [-0.4, -0.2, 0, 0.2, 0.4].forEach((xv) => {
      const xx = xOf(xv);
      ctx.strokeStyle = xv === 0 ? cssVar("--zero-line") : cssVar("--grid-line");
      ctx.lineWidth = xv === 0 ? 1.3 : 1;
      ctx.setLineDash(xv === 0 ? [3, 3] : []);
      ctx.beginPath();
      ctx.moveTo(xx, pad.t);
      ctx.lineTo(xx, pad.t + ph);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = cssVar("--text-muted");
      ctx.textAlign = "center";
      ctx.fillText(xv === 0 ? "0" : (xv < 0 ? "−" + Math.abs(xv).toFixed(1) : xv.toFixed(1)), xx, pad.t + ph + 16);
    });

    const rows = DATA.fig3.panel_a[state.fig3Weight];
    const metrics = [
      { key: "mu", dy: -8.5, col: "#8B98A0", shape: "open", lw: 1.5 },
      { key: "E", dy: 0, col: "#42869A", shape: "filled", lw: 2.3 },
      { key: "chi", dy: 8.5, col: cssVar("--text-primary"), shape: "diamond", lw: 1.8 }
    ];

    FEATURE_ORDER.forEach((fk, idx) => {
      const cy = pad.t + (idx + 0.5) * rowH;
      const fi = featInfo(fk);

      ctx.fillStyle = cssVar("--text-primary");
      ctx.font = "11px 'Inter', sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(fi.name, pad.l - 10, cy + 4);

      metrics.forEach((m) => {
        const rec = rows.find((r) => r.feature === fk && r.outcome === m.key);
        if (!rec) return;
        const yy = cy + m.dy;

        ctx.strokeStyle = m.col;
        ctx.lineWidth = m.lw;
        ctx.beginPath();
        ctx.moveTo(xOf(rec.sim_low), yy);
        ctx.lineTo(xOf(rec.sim_high), yy);
        ctx.stroke();

        const cx = xOf(rec.r);
        if (m.shape === "open") {
          ctx.fillStyle = cssVar("--bg-canvas");
          ctx.strokeStyle = m.col;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(cx, yy, 3.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (m.shape === "diamond") {
          ctx.save();
          ctx.translate(cx, yy);
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = m.col;
          ctx.fillRect(-3.4, -3.4, 6.8, 6.8);
          ctx.restore();
        } else {
          ctx.fillStyle = m.col;
          ctx.beginPath();
          ctx.arc(cx, yy, 4.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = cssVar("--bg-canvas");
          ctx.lineWidth = 1.0;
          ctx.stroke();
        }

        hits3A.push({
          x: cx,
          y: yy,
          r: 10,
          html: `<div class="tt-title">${fi.name} × ${outInfo(m.key).name}</div>
            <div class="tt-row"><span>Within-county r:</span><strong class="mono">${fmtSigned(rec.r, 3)}</strong></div>
            <div class="tt-row"><span>24-test simultaneous 95% CI:</span><strong class="mono">[${fmtSigned(rec.sim_low, 3)}, ${fmtSigned(rec.sim_high, 3)}]</strong></div>`
        });
      });
    });

    ctx.font = "600 10.5px 'Inter', sans-serif";
    ctx.fillStyle = cssVar("--text-secondary");
    ctx.textAlign = "center";
    ctx.fillText(state.lang === "zh" ? "县内相关系数 (r)" : "Within-county correlation (r)", pad.l + pw / 2, h - 6);
  }

  function renderFig3B() {
    const canvas = document.getElementById("fig3b-canvas");
    const setup = setupCanvas(canvas, 335);
    if (!setup) return;
    const { ctx, w, h } = setup;
    hits3B = [];

    const pad = { l: 48, r: 18, t: 30, b: 42 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    const pb = DATA.fig3.panel_b;
    const xMin = -3.5;
    const xMax = 53.0;
    const yMin = -0.72;
    const yMax = 5.65;

    const xOf = (v) => pad.l + ((v - xMin) / (xMax - xMin)) * pw;
    const yOf = (v) => pad.t + ph - ((v - yMin) / (yMax - yMin)) * ph;

    ctx.font = "700 11.5px 'Inter', sans-serif";
    ctx.fillStyle = cssVar("--text-primary");
    ctx.textAlign = "left";
    ctx.fillText(
      state.lang === "zh"
        ? `118 个县中 ${pb.summary.improved} 个预测改善`
        : `Improved in ${pb.summary.improved} of ${pb.summary.county_events} counties`,
      pad.l,
      17
    );
    ctx.fillStyle = "#42869A";
    ctx.textAlign = "right";
    ctx.fillText(`r = ${pb.summary.pearson_r.toFixed(2)}`, w - pad.r, 17);

    ctx.font = "10px 'JetBrains Mono', monospace";
    [0, 1, 2, 3, 4, 5].forEach((yv) => {
      const yy = yOf(yv);
      ctx.strokeStyle = yv === 0 ? cssVar("--zero-line") : cssVar("--grid-line");
      ctx.lineWidth = yv === 0 ? 1.2 : 1;
      ctx.setLineDash(yv === 0 ? [3, 3] : []);
      ctx.beginPath();
      ctx.moveTo(pad.l, yy);
      ctx.lineTo(w - pad.r, yy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = cssVar("--text-muted");
      ctx.textAlign = "right";
      ctx.fillText(String(yv), pad.l - 7, yy + 3.5);
    });

    [0, 10, 20, 30, 40, 50].forEach((xv) => {
      const xx = xOf(xv);
      ctx.fillStyle = cssVar("--text-muted");
      ctx.textAlign = "center";
      ctx.fillText(String(xv), xx, pad.t + ph + 16);
    });

    const supported = pb.trend.filter((tPt) => tPt.cov >= 0.95);
    const maxSupX = supported.length ? supported[supported.length - 1].x : 38.87;
    const extrap = pb.trend.filter((tPt) => tPt.x >= maxSupX);

    if (supported.length > 1) {
      ctx.fillStyle = state.theme === "dark" ? "rgba(66, 134, 154, 0.24)" : "rgba(203, 227, 233, 0.76)";
      ctx.beginPath();
      supported.forEach((pt, i) => {
        if (i === 0) ctx.moveTo(xOf(pt.x), yOf(pt.high));
        else ctx.lineTo(xOf(pt.x), yOf(pt.high));
      });
      for (let i = supported.length - 1; i >= 0; i--) {
        ctx.lineTo(xOf(supported[i].x), yOf(supported[i].low));
      }
      ctx.closePath();
      ctx.fill();
    }

    const radOf = (tr) => Math.sqrt(7.0 + 0.12 * tr) * 0.95;
    pb.points.forEach((p) => {
      const xx = xOf(p.decline_pp);
      const yy = yOf(p.gain_pp);
      const r = radOf(p.tracts);
      const col = HAZARD_COLORS[p.hazard_group] || "#D5697F";

      if (p.boundary) {
        ctx.fillStyle = cssVar("--bg-canvas");
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(xx, yy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.78;
        ctx.beginPath();
        ctx.arc(xx, yy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = state.theme === "dark" ? "rgba(6,8,13,0.85)" : "#FFFFFF";
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }

      const evName = state.lang === "zh" ? p.event_label_zh : p.event_label;
      hits3B.push({
        x: xx,
        y: yy,
        r: Math.max(8, r + 3),
        html: `<div class="tt-title">${p.county_name} County · ${evName}${p.boundary ? " (Boundary fit)" : ""}</div>
          <div class="tt-row"><span>County activity decline:</span><strong class="mono">${p.decline_pp.toFixed(2)} pp</strong></div>
          <div class="tt-row"><span>Validation RMSE gain:</span><strong class="mono" style="color:var(--accent-teal)">${fmtSigned(p.gain_pp, 2)} pp</strong></div>
          <div class="tt-row"><span>Individual vs Tract-avg RMSE:</span><strong class="mono">${p.ind_rmse_pp.toFixed(2)} vs ${p.avg_rmse_pp.toFixed(2)} pp</strong></div>
          <div class="tt-row"><span>Scored tracts:</span><strong class="mono">${p.tracts}</strong></div>`
      });
    });

    ctx.strokeStyle = state.theme === "dark" ? "#38bdf8" : "#266777";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    supported.forEach((pt, i) => {
      if (i === 0) ctx.moveTo(xOf(pt.x), yOf(pt.y));
      else ctx.lineTo(xOf(pt.x), yOf(pt.y));
    });
    ctx.stroke();

    if (extrap.length > 1) {
      ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      extrap.forEach((pt, i) => {
        if (i === 0) ctx.moveTo(xOf(pt.x), yOf(pt.y));
        else ctx.lineTo(xOf(pt.x), yOf(pt.y));
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.font = "600 10.5px 'JetBrains Mono', monospace";
    ctx.fillStyle = cssVar("--text-secondary");
    ctx.textAlign = "left";
    const pctGe5 = ((100 * pb.summary.improved_ge5) / pb.summary.units_ge5).toFixed(1);
    ctx.fillText(
      `${pb.summary.improved_ge5}/${pb.summary.units_ge5} improved (${pctGe5}%) at ≥5 pp`,
      pad.l + 10,
      pad.t + 16
    );

    ctx.font = "600 10.5px 'Inter', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(
      state.lang === "zh" ? "全县区内活动降幅 (pp)" : "County decline in local activity (pp)",
      pad.l + pw / 2,
      h - 6
    );
  }

  function renderFig3CMaps() {
    const canvas = document.getElementById("fig3c-maps-canvas");
    const setup = setupCanvas(canvas, 345);
    if (!setup) return;
    const { ctx, w, h } = setup;
    const isDark = state.theme === "dark";

    const pc = DATA.fig3.panel_c;
    const b = pc.bounds;
    const spanX = b.xmax - b.xmin;
    const spanY = b.ymax - b.ymin;

    const specs = state.harrisMapMode === "tri"
      ? [
          {
            field: "mu",
            title: state.lang === "zh" ? "平均区内活动率 (μ)" : "Average local activity (μ)",
            sub: `r = −${Math.abs(pc.r_mu_income).toFixed(2)} with income`,
            accent: false,
            stops: MU_STOPS,
            ticks: ["64%", "68%", "72%", "76%"],
            colorFn: (d) => interpColorRamp(MU_STOPS, (d.mu - 0.64) / (0.76 - 0.64)),
            scaleKm: 20
          },
          {
            field: "E",
            title: state.lang === "zh" ? "日常移动起伏 (E)" : "Everyday fluctuation (E)",
            sub: `r = +${pc.r_E_income.toFixed(2)} with income`,
            accent: true,
            stops: DIV_STOPS,
            ticks: ["0.140", "0.157", "0.174"],
            colorFn: (d) => interpColorRamp(DIV_STOPS, twoSlopeNorm(d.E, 0.140, 0.157, 0.174)),
            scaleKm: null
          },
          {
            field: "income",
            title: state.lang === "zh" ? "家庭收入中位数" : "Median household income",
            sub: "2019 USD",
            accent: false,
            stops: DIV_STOPS,
            ticks: ["$35k", "$65k", "$140k"],
            colorFn: (d) =>
              interpColorRamp(
                DIV_STOPS,
                twoSlopeNorm(d.log_income, Math.log10(35000), Math.log10(65000), Math.log10(140000))
              ),
            scaleKm: null
          }
        ]
      : [
          {
            field: "E",
            title: state.lang === "zh" ? "日常移动起伏 (E)" : "Everyday fluctuation (E)",
            sub: "Mean individual r(1 − r)",
            accent: true,
            stops: DIV_STOPS,
            ticks: ["0.140", "0.157", "0.174"],
            colorFn: (d) => interpColorRamp(DIV_STOPS, twoSlopeNorm(d.E, 0.140, 0.157, 0.174)),
            scaleKm: 20
          },
          {
            field: "V",
            title: state.lang === "zh" ? "居民间离散度 (V)" : "Spread across residents (V)",
            sub: "V = μ(1 − μ) − E",
            accent: false,
            stops: V_STOPS,
            ticks: ["0.00", "0.045", "0.090"],
            colorFn: (d) => interpColorRamp(V_STOPS, d.V / 0.09),
            scaleKm: null
          },
          {
            field: "chi",
            title: state.lang === "zh" ? "预期活动降幅 (χ)" : "Expected decline (χ)",
            sub: "Under reference shift (−1)",
            accent: false,
            stops: DIV_STOPS,
            ticks: ["0.150", "0.170", "0.190"],
            colorFn: (d) => interpColorRamp(DIV_STOPS, twoSlopeNorm(d.chi, 0.150, 0.170, 0.190)),
            scaleKm: null
          }
        ];

    const colW = w / 3;
    const mapTop = 44;
    const mapH = h - 92;
    harrisScreenCache = [];

    const activeTractId = (state.hoveredTract && state.hoveredTract.tract) || (state.selectedTract && state.selectedTract.tract);

    specs.forEach((sp, mIdx) => {
      const boxX = mIdx * colW + 10;
      const boxW = colW - 20;
      const scale = Math.min((boxW * 0.94) / spanX, (mapH * 0.94) / spanY);
      const drawW = spanX * scale;
      const drawH = spanY * scale;
      const ox = boxX + (boxW - drawW) * 0.5;
      const oy = mapTop + (mapH - drawH) * 0.5;

      const proj = (xm, ym) => [ox + (xm - b.xmin) * scale, oy + (b.ymax - ym) * scale];

      ctx.textAlign = "center";
      ctx.font = "700 12px 'Inter', sans-serif";
      ctx.fillStyle = cssVar("--text-primary");
      ctx.fillText(sp.title, boxX + boxW / 2, 18);

      ctx.font = sp.accent ? "700 10.5px 'JetBrains Mono', monospace" : "10.5px 'JetBrains Mono', monospace";
      ctx.fillStyle = sp.accent ? "#42869A" : cssVar("--text-secondary");
      ctx.fillText(sp.sub, boxX + boxW / 2, 34);

      let highlightTract = null;

      pc.tracts.forEach((tr) => {
        const fill = tr.supported
          ? sp.colorFn(tr)
          : (isDark ? "rgba(148, 163, 184, 0.12)" : "#EEF2F4");

        ctx.fillStyle = fill;
        ctx.strokeStyle = isDark ? "rgba(6, 8, 13, 0.55)" : "#FFFFFF";
        ctx.lineWidth = 0.45;

        let bxmin = 1e9, bymin = 1e9, bxmax = -1e9, bymax = -1e9;
        const screenRings = [];

        ctx.beginPath();
        tr.polys.forEach((poly) => {
          poly.forEach((ring) => {
            const sr = [];
            ring.forEach((pt, idx) => {
              const p = proj(pt[0], pt[1]);
              sr.push(p);
              if (p[0] < bxmin) bxmin = p[0];
              if (p[0] > bxmax) bxmax = p[0];
              if (p[1] < bymin) bymin = p[1];
              if (p[1] > bymax) bymax = p[1];
              if (idx === 0) ctx.moveTo(p[0], p[1]);
              else ctx.lineTo(p[0], p[1]);
            });
            ctx.closePath();
            screenRings.push(sr);
          });
        });
        ctx.fill("evenodd");
        ctx.stroke();

        if (tr.supported) {
          harrisScreenCache.push({
            bxmin,
            bxmax,
            bymin,
            bymax,
            rings: screenRings,
            tractObj: tr
          });
        }
        if (activeTractId && tr.tract === activeTractId) {
          highlightTract = screenRings;
        }
      });

      if (highlightTract) {
        ctx.strokeStyle = isDark ? "#f59e0b" : "#0f172a";
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        highlightTract.forEach((sr) => {
          sr.forEach((p, idx) => {
            if (idx === 0) ctx.moveTo(p[0], p[1]);
            else ctx.lineTo(p[0], p[1]);
          });
          ctx.closePath();
        });
        ctx.stroke();
      }

      if (sp.scaleKm) {
        const barPx = sp.scaleKm * 1000 * scale;
        const sx0 = ox + 8;
        const sy0 = oy + drawH - 6;
        ctx.strokeStyle = cssVar("--text-primary");
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(sx0, sy0);
        ctx.lineTo(sx0 + barPx, sy0);
        ctx.stroke();
        ctx.font = "600 9.5px 'JetBrains Mono', monospace";
        ctx.fillStyle = cssVar("--text-primary");
        ctx.textAlign = "center";
        ctx.fillText(`${sp.scaleKm} km`, sx0 + barPx / 2, sy0 - 4);
      }

      const cbW = Math.min(210, boxW * 0.78);
      const cbX = boxX + (boxW - cbW) / 2;
      const cbY = h - 32;
      const grad = ctx.createLinearGradient(cbX, 0, cbX + cbW, 0);
      sp.stops.forEach((col, i) => {
        grad.addColorStop(i / (sp.stops.length - 1), col);
      });
      ctx.fillStyle = grad;
      ctx.fillRect(cbX, cbY, cbW, 8);
      ctx.strokeStyle = cssVar("--border-hairline");
      ctx.lineWidth = 0.8;
      ctx.strokeRect(cbX, cbY, cbW, 8);

      ctx.font = "9.5px 'JetBrains Mono', monospace";
      ctx.fillStyle = cssVar("--text-secondary");
      sp.ticks.forEach((tk, ti) => {
        const tx = cbX + (ti / (sp.ticks.length - 1)) * cbW;
        ctx.textAlign = ti === 0 ? "left" : (ti === sp.ticks.length - 1 ? "right" : "center");
        ctx.fillText(tk, tx, cbY + 20);
      });
    });
  }

  function pointInRing(x, y, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], yi = ring[i][1];
      const xj = ring[j][0], yj = ring[j][1];
      const intersect = ((yi > y) !== (yj > y)) && (x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function pickHarrisTractAt(mx, my) {
    for (let i = 0; i < harrisScreenCache.length; i++) {
      const item = harrisScreenCache[i];
      if (mx < item.bxmin || mx > item.bxmax || my < item.bymin || my > item.bymax) continue;
      for (let r = 0; r < item.rings.length; r++) {
        if (pointInRing(mx, my, item.rings[r])) return item.tractObj;
      }
    }
    return null;
  }

  function renderHarrisPhaseSpace() {
    const canvas = document.getElementById("harris-phase-canvas");
    const setup = setupCanvas(canvas, 255);
    if (!setup) return;
    const { ctx, w, h } = setup;
    const pad = { l: 50, r: 20, t: 18, b: 36 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    const tracts = DATA.fig3.panel_c.tracts.filter((tr) => tr.supported);
    const xMin = 0.56, xMax = 0.81, yMin = 0.12, yMax = 0.255;
    const xOf = (mu) => pad.l + ((mu - xMin) / (xMax - xMin)) * pw;
    const yOf = (E) => pad.t + ph - ((E - yMin) / (yMax - yMin)) * ph;

    ctx.font = "10px 'JetBrains Mono', monospace";
    for (let yv = 0.14; yv <= 0.25; yv += 0.03) {
      const yy = yOf(yv);
      ctx.strokeStyle = cssVar("--grid-line");
      ctx.beginPath();
      ctx.moveTo(pad.l, yy);
      ctx.lineTo(w - pad.r, yy);
      ctx.stroke();
      ctx.fillStyle = cssVar("--text-muted");
      ctx.textAlign = "right";
      ctx.fillText(yv.toFixed(2), pad.l - 6, yy + 3.5);
    }
    for (let xv = 0.60; xv <= 0.801; xv += 0.05) {
      const xx = xOf(xv);
      ctx.strokeStyle = cssVar("--grid-line");
      ctx.beginPath();
      ctx.moveTo(xx, pad.t);
      ctx.lineTo(xx, pad.t + ph);
      ctx.stroke();
      ctx.fillStyle = cssVar("--text-muted");
      ctx.textAlign = "center";
      ctx.fillText(Math.round(xv * 100) + "%", xx, h - 16);
    }

    ctx.fillStyle = cssVar("--text-secondary");
    ctx.textAlign = "center";
    ctx.fillText(state.lang === "zh" ? "普查区平均区内活动率 (μ)" : "Tract average local activity (μ)", pad.l + pw / 2, h - 3);

    ctx.strokeStyle = cssVar("--accent-amber");
    ctx.lineWidth = 1.8;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    for (let i = 0; i <= 100; i++) {
      const mu = xMin + (i / 100) * (xMax - xMin);
      if (i === 0) ctx.moveTo(xOf(mu), yOf(mu * (1 - mu)));
      else ctx.lineTo(xOf(mu), yOf(mu * (1 - mu)));
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = cssVar("--accent-amber");
    ctx.textAlign = "left";
    ctx.fillText("Homogeneous upper bound: E = μ(1 − μ) [V = 0]", pad.l + 8, yOf(0.58 * 0.42) - 5);

    const key = state.phaseColorBy;
    const vals = tracts.map((d) => d[key]).filter((v) => v !== undefined && !isNaN(v)).sort((a, b) => a - b);
    const p05 = vals[Math.floor(vals.length * 0.05)] || 0;
    const p95 = vals[Math.floor(vals.length * 0.95)] || 1;

    const activeTract = state.hoveredTract || state.selectedTract || tracts[18];
    phaseHitPoints = [];

    tracts.forEach((d) => {
      const xx = xOf(d.mu);
      const yy = yOf(d.E);
      const norm = (d[key] - p05) / Math.max(1e-9, p95 - p05);
      const isAct = activeTract && activeTract.tract === d.tract;
      ctx.fillStyle = interpColorRamp(DIV_STOPS, norm, 0.88);
      ctx.beginPath();
      ctx.arc(xx, yy, isAct ? 5.6 : 3.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = state.theme === "dark" ? "rgba(6,8,13,0.65)" : "rgba(15,23,42,0.22)";
      ctx.lineWidth = 0.6;
      ctx.stroke();

      phaseHitPoints.push({ x: xx, y: yy, d });
    });

    if (activeTract) {
      const xx = xOf(activeTract.mu);
      const yy = yOf(activeTract.E);
      const yTop = yOf(activeTract.mu * (1 - activeTract.mu));
      ctx.strokeStyle = cssVar("--accent-amber");
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(xx, yTop);
      ctx.lineTo(xx, yy);
      ctx.stroke();

      ctx.strokeStyle = cssVar("--text-primary");
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(xx, yy, 6.5, 0, Math.PI * 2);
      ctx.stroke();

      const detailEl = document.getElementById("harris-tract-readout");
      if (detailEl) {
        detailEl.innerHTML = `
          <span><strong>Harris Tract ${activeTract.tract}</strong> (n = ${activeTract.n})</span>
          <span>μ = <strong>${(activeTract.mu * 100).toFixed(1)}%</strong></span>
          <span>E = <strong style="color:#42869A">${activeTract.E.toFixed(3)}</strong></span>
          <span>Spread V = <strong style="color:var(--accent-amber)">${activeTract.V.toFixed(3)}</strong></span>
          <span>Median Income = <strong>$${Math.round(activeTract.income).toLocaleString()}</strong></span>
          <span>No Vehicle = <strong>${(activeTract.no_vehicle * 100).toFixed(1)}%</strong></span>
        `;
      }
    }
  }

  // =========================================================================
  // 4. MANUSCRIPT FIGURE 4 — NEW DEC 9 FOUR-GENRE 2x2 SYNTHESIS (a, b, c, d)
  // =========================================================================
  let hits4A = [];
  let hits4B = [];
  let hits4C = [];
  let hits4D = [];
  const ed3PanelHits = {};

  function renderFig4() {
    renderFig4ABars();
    renderFig4BTertiles();
    renderFig4CSpotlight();
    renderFig4DRaincloud();
    renderJackknifeBar();
    if (state.ed3Expanded) {
      renderED3Drawer();
    }
  }

  // Panel 4a: Vertical descending staircase paired bars (All residents vs >=80% observed days)
  function renderFig4ABars() {
    const canvas = document.getElementById("fig4a-bars-canvas");
    const setup = setupCanvas(canvas, 335);
    if (!setup) return;
    const { ctx, w, h } = setup;
    hits4A = [];

    const pad = { l: 48, r: 16, t: 20, b: 48 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    const bars = DATA.fig4.panel_a[state.fig4aWeight];
    const yMin = -0.205, yMax = 0.215;
    const yOf = (v) => pad.t + ph - ((v - yMin) / (yMax - yMin)) * ph;
    const yZero = yOf(0);

    ctx.font = "10px 'JetBrains Mono', monospace";
    [-0.2, -0.1, 0, 0.1, 0.2].forEach((yv) => {
      const yy = yOf(yv);
      ctx.strokeStyle = Math.abs(yv) < 1e-6 ? cssVar("--zero-line") : cssVar("--grid-line");
      ctx.lineWidth = Math.abs(yv) < 1e-6 ? 1.35 : 1;
      ctx.beginPath();
      ctx.moveTo(pad.l, yy);
      ctx.lineTo(w - pad.r, yy);
      ctx.stroke();
      ctx.fillStyle = cssVar("--text-muted");
      ctx.textAlign = "right";
      ctx.fillText(Math.abs(yv) < 1e-6 ? "0" : (yv < 0 ? "−" + Math.abs(yv).toFixed(1) : "+" + yv.toFixed(1)), pad.l - 7, yy + 3.5);
    });

    const colW = pw / bars.length;
    const barW = Math.min(20, colW * 0.26);

    bars.forEach((b, idx) => {
      const cx = pad.l + (idx + 0.5) * colW;
      const xAll = cx - barW * 0.62;
      const xB80 = cx + barW * 0.62;
      const fi = featInfo(b.feature);

      const mainCol = b.all_sig ? (b.all_r > 0 ? "#2B758A" : "#A83E58") : "#8B9AA3";
      const fillAll = b.all_sig
        ? (b.all_r > 0 ? "rgba(43, 117, 138, 0.34)" : "rgba(168, 62, 88, 0.34)")
        : (state.theme === "dark" ? "rgba(139, 154, 163, 0.18)" : "rgba(139, 154, 163, 0.22)");

      // Left bar: All residents (10,728 tracts)
      const yAll = yOf(b.all_r);
      const topAll = Math.min(yZero, yAll);
      const hAll = Math.max(1.5, Math.abs(yAll - yZero));
      ctx.fillStyle = fillAll;
      ctx.strokeStyle = mainCol;
      ctx.lineWidth = 1.3;
      ctx.fillRect(xAll - barW / 2, topAll, barW, hAll);
      ctx.strokeRect(xAll - barW / 2, topAll, barW, hAll);

      // Simultaneous 95% CI whisker + circle on All residents
      ctx.strokeStyle = mainCol;
      ctx.lineWidth = 1.65;
      ctx.beginPath();
      ctx.moveTo(xAll, yOf(b.all_sim_low));
      ctx.lineTo(xAll, yOf(b.all_sim_high));
      ctx.stroke();

      ctx.fillStyle = mainCol;
      ctx.beginPath();
      ctx.arc(xAll, yAll, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = cssVar("--bg-canvas");
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // Right bar: Consistently observed (>=80% days; 10,696 tracts)
      const yB80 = yOf(b.b80_r);
      const topB80 = Math.min(yZero, yB80);
      const hB80 = Math.max(1.5, Math.abs(yB80 - yZero));
      ctx.fillStyle = cssVar("--bg-canvas");
      ctx.strokeStyle = b.all_sig ? cssVar("--text-primary") : "#8B9AA3";
      ctx.lineWidth = 1.2;
      ctx.fillRect(xB80 - barW / 2, topB80, barW, hB80);
      ctx.strokeRect(xB80 - barW / 2, topB80, barW, hB80);

      ctx.strokeStyle = b.all_sig ? cssVar("--text-primary") : "#8B9AA3";
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(xB80, yOf(b.b80_sim_low));
      ctx.lineTo(xB80, yOf(b.b80_sim_high));
      ctx.stroke();

      ctx.fillStyle = cssVar("--bg-canvas");
      ctx.fillRect(xB80 - 3.1, yB80 - 3.1, 6.2, 6.2);
      ctx.strokeRect(xB80 - 3.1, yB80 - 3.1, 6.2, 6.2);

      // Direct signed label on significant traits (+0.09, -0.08, -0.09)
      if (b.all_sig) {
        ctx.font = "700 10px 'JetBrains Mono', monospace";
        ctx.fillStyle = mainCol;
        ctx.textAlign = "center";
        const lblY = b.all_r > 0 ? yOf(b.all_sim_high) - 6 : yOf(b.all_sim_low) + 13;
        ctx.fillText(fmtSigned(b.all_r, 2), cx, lblY);
      }

      // 2-line x-axis label
      const lines = (fi.axis || fi.short).split("\n");
      ctx.font = b.all_sig ? "600 10px 'Inter', sans-serif" : "10px 'Inter', sans-serif";
      ctx.fillStyle = b.all_sig ? cssVar("--text-primary") : cssVar("--text-secondary");
      ctx.textAlign = "center";
      lines.forEach((ln, li) => {
        ctx.fillText(ln, cx, pad.t + ph + 15 + li * 12);
      });

      hits4A.push({
        x: cx,
        y: (yAll + yZero) * 0.5,
        r: Math.max(22, colW * 0.45),
        html: `<div class="tt-title">${fi.name}</div>
          <div class="tt-row"><span>All residents (${b.all_tracts.toLocaleString()} tracts):</span><strong class="mono">${fmtSigned(b.all_r, 3)} [${fmtSigned(b.all_sim_low, 3)}, ${fmtSigned(b.all_sim_high, 3)}]</strong></div>
          <div class="tt-row"><span>≥80% days (${b.b80_tracts.toLocaleString()} tracts):</span><strong class="mono">${fmtSigned(b.b80_r, 3)} [${fmtSigned(b.b80_sim_low, 3)}, ${fmtSigned(b.b80_sim_high, 3)}]</strong></div>`
      });
    });
  }

  // Panel 4b: Dodged tertile scissor fan with vertical simultaneous 95% CIs
  function renderFig4BTertiles() {
    const canvas = document.getElementById("fig4b-tertile-canvas");
    const setup = setupCanvas(canvas, 335);
    if (!setup) return;
    const { ctx, w, h } = setup;
    hits4B = [];

    const pad = { l: 48, r: 156, t: 18, b: 46 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    const yMin = -0.34, yMax = 0.31;
    const xBase = (i) => pad.l + 22 + (i / 2) * (pw - 44);
    const yOf = (v) => pad.t + ph - ((v - yMin) / (yMax - yMin)) * ph;

    ctx.font = "10px 'JetBrains Mono', monospace";
    [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3].forEach((yv) => {
      const yy = yOf(yv);
      ctx.strokeStyle = Math.abs(yv) < 1e-6 ? cssVar("--zero-line") : cssVar("--grid-line");
      ctx.lineWidth = Math.abs(yv) < 1e-6 ? 1.25 : 1;
      ctx.setLineDash(Math.abs(yv) < 1e-6 ? [3, 3] : []);
      ctx.beginPath();
      ctx.moveTo(pad.l, yy);
      ctx.lineTo(xBase(2) + 14, yy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = cssVar("--text-muted");
      ctx.textAlign = "right";
      ctx.fillText(Math.abs(yv) < 1e-6 ? "0" : (yv < 0 ? "−" + Math.abs(yv).toFixed(1) : "+" + yv.toFixed(1)), pad.l - 7, yy + 3.5);
    });

    const pb = DATA.fig4.panel_b;
    const fanSpecs = [
      { feat: "home_work", col: "#9AA8B2", dash: [], focal: false, dodge: 0, nudge: 0.024 },
      { feat: "age_65", col: "#9AA8B2", dash: [], focal: false, dodge: 0, nudge: -0.022 },
      { feat: "density", col: "#9AA8B2", dash: [], focal: false, dodge: 0, nudge: 0.018 },
      { feat: "household_income", col: "#2B758A", dash: [], focal: true, dodge: -7.5, nudge: 0.012 },
      { feat: "service_trades_production", col: "#CF687E", dash: [5, 3], focal: true, dodge: 0.0, nudge: -0.008 },
      { feat: "no_vehicle", col: "#A83E58", dash: [], focal: true, dodge: 7.5, nudge: -0.048 }
    ];

    fanSpecs.forEach((sp) => {
      const ser = pb.series[sp.feat];
      const fi = featInfo(sp.feat);

      // Dodged simultaneous 95% vertical whiskers for focal 3 traits (matching Dec 7 community_response.py!)
      if (sp.focal) {
        ser.forEach((pt, i) => {
          const xx = xBase(i) + sp.dodge;
          ctx.strokeStyle = sp.col;
          ctx.globalAlpha = 0.78;
          ctx.lineWidth = 1.65;
          ctx.beginPath();
          ctx.moveTo(xx, yOf(pt.sim_low));
          ctx.lineTo(xx, yOf(pt.sim_high));
          ctx.stroke();
          ctx.globalAlpha = 1;
        });
      }

      ctx.strokeStyle = sp.col;
      ctx.lineWidth = sp.focal ? 2.3 : 1.05;
      ctx.setLineDash(sp.dash);
      ctx.beginPath();
      ser.forEach((pt, i) => {
        const xx = xBase(i) + sp.dodge;
        if (i === 0) ctx.moveTo(xx, yOf(pt.r));
        else ctx.lineTo(xx, yOf(pt.r));
      });
      ctx.stroke();
      ctx.setLineDash([]);

      ser.forEach((pt, i) => {
        const xx = xBase(i) + sp.dodge;
        const yy = yOf(pt.r);
        ctx.fillStyle = pt.excludes_zero ? sp.col : cssVar("--bg-canvas");
        ctx.strokeStyle = sp.col;
        ctx.lineWidth = sp.focal ? 1.7 : 1.1;
        ctx.beginPath();
        ctx.arc(xx, yy, sp.focal ? 4.3 : 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        hits4B.push({
          x: xx,
          y: yy,
          r: 10,
          html: `<div class="tt-title">${fi.name} · ${["Mild", "Moderate", "Severe"][i]} (${pt.median_pp.toFixed(1)} pp)</div>
            <div class="tt-row"><span>Within-county r:</span><strong class="mono">${fmtSigned(pt.r, 3)}</strong></div>
            <div class="tt-row"><span>Simultaneous 95% CI:</span><strong class="mono">[${fmtSigned(pt.sim_low, 3)}, ${fmtSigned(pt.sim_high, 3)}]</strong></div>`
        });
      });

      if (sp.focal) {
        const lastR = ser[2].r;
        const xEnd = xBase(2) + sp.dodge;
        const yLbl = yOf(lastR + sp.nudge);
        ctx.strokeStyle = sp.col;
        ctx.lineWidth = 1.4;
        ctx.setLineDash(sp.dash);
        ctx.beginPath();
        ctx.moveTo(xBase(2) + 14, yLbl);
        ctx.lineTo(xBase(2) + 27, yLbl);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.textAlign = "left";
        ctx.font = "700 10.5px 'Inter', sans-serif";
        ctx.fillStyle = sp.col;
        ctx.fillText(`${fi.short} ${fmtSigned(lastR, 2)}`, xBase(2) + 31, yLbl + 3.5);
      }
    });

    const tierNames = state.lang === "zh" ? ["轻度", "中度", "重度"] : ["Mild", "Moderate", "Severe"];
    const tierKeys = ["weak", "middle", "strong"];
    ctx.textAlign = "center";
    tierKeys.forEach((tk, i) => {
      const xx = xBase(i);
      ctx.font = "600 10.5px 'Inter', sans-serif";
      ctx.fillStyle = cssVar("--text-primary");
      ctx.fillText(tierNames[i], xx, pad.t + ph + 15);
      ctx.font = "10px 'JetBrains Mono', monospace";
      ctx.fillStyle = cssVar("--text-muted");
      ctx.fillText(`${pb.tier_medians_pp[tk].toFixed(1)} pp`, xx, pad.t + ph + 28);
    });
  }

  // Shared 18-disaster regression renderer used for Panel 4c spotlight & ED Fig. 3 small multiples
  function drawDisasterSlopePanel(canvas, fk, heightPx, isSpotlight) {
    const setup = setupCanvas(canvas, heightPx);
    if (!setup) return [];
    const { ctx, w, h } = setup;
    const pad = isSpotlight ? { l: 46, r: 18, t: 24, b: 42 } : { l: 40, r: 12, t: 12, b: 28 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    const fObj = DATA.fig4.panel_c.features[fk];
    const pts = fObj.points_all;
    const fitPack = fObj.fits.event_equal;

    const isTeal = fk === "household_income" || fk === "home_work";
    const lineCol = isTeal ? "#2B758A" : "#A83E58";
    const fanCol = isTeal ? "rgba(61, 135, 156, 0.36)" : "rgba(194, 88, 114, 0.36)";
    const ribCol = isTeal
      ? (state.theme === "dark" ? "rgba(43, 117, 138, 0.24)" : "rgba(211, 233, 239, 0.72)")
      : (state.theme === "dark" ? "rgba(168, 62, 88, 0.24)" : "rgba(243, 215, 223, 0.72)");
    const dotCol = isTeal ? "#6FA9BC" : "#D98A9E";

    const heroYSpecs = {
      no_vehicle: [-4.85, 3.65, [-4, -2, 0, 2]],
      service_trades_production: [-1.94, 0.58, [-1.5, -1.0, -0.5, 0, 0.5]],
      household_income: [-0.62, 2.15, [-0.5, 0, 0.5, 1.0, 1.5, 2.0]]
    };

    let yMin, yMax, yTicks;
    if (heroYSpecs[fk]) {
      [yMin, yMax, yTicks] = heroYSpecs[fk];
    } else {
      const ys = pts.map((d) => d.y_slope).concat(fitPack.ribbon_low, fitPack.ribbon_high);
      const lo = Math.min(...ys), hi = Math.max(...ys);
      const sp = (hi - lo) || 1;
      yMin = lo - sp * 0.14;
      yMax = hi + sp * 0.14;
      yTicks = [Number(yMin.toFixed(1)), 0, Number(yMax.toFixed(1))];
    }

    const xMin = -4.8, xMax = 42.2;
    const xOf = (x) => pad.l + ((x - xMin) / (xMax - xMin)) * pw;
    const yOf = (y) => pad.t + ph - ((Math.max(yMin, Math.min(yMax, y)) - yMin) / (yMax - yMin)) * ph;

    ctx.font = "9.5px 'JetBrains Mono', monospace";
    yTicks.forEach((yv) => {
      const yy = yOf(yv);
      ctx.strokeStyle = Math.abs(yv) < 1e-6 ? cssVar("--zero-line") : cssVar("--grid-line");
      ctx.lineWidth = Math.abs(yv) < 1e-6 ? 1.25 : 1;
      ctx.setLineDash(Math.abs(yv) < 1e-6 ? [3, 3] : []);
      ctx.beginPath();
      ctx.moveTo(pad.l, yy);
      ctx.lineTo(w - pad.r, yy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = cssVar("--text-muted");
      ctx.textAlign = "right";
      ctx.fillText(yv < 0 ? "−" + Math.abs(yv) : String(yv), pad.l - 6, yy + 3);
    });

    [0, 10, 20, 30, 40].forEach((xv) => {
      const xx = xOf(xv);
      ctx.fillStyle = cssVar("--text-muted");
      ctx.textAlign = "center";
      ctx.fillText(String(xv), xx, pad.t + ph + 15);
    });

    const rx = fitPack.ribbon_x;
    ctx.fillStyle = ribCol;
    ctx.beginPath();
    rx.forEach((xv, i) => {
      if (i === 0) ctx.moveTo(xOf(xv), yOf(fitPack.ribbon_high[i]));
      else ctx.lineTo(xOf(xv), yOf(fitPack.ribbon_high[i]));
    });
    for (let i = rx.length - 1; i >= 0; i--) {
      ctx.lineTo(xOf(rx[i]), yOf(fitPack.ribbon_low[i]));
    }
    ctx.closePath();
    ctx.fill();

    const xL = rx[0], xR = rx[rx.length - 1];
    fitPack.loo_all.forEach((lRow) => {
      const isSelectedJk = state.omittedEvent === lRow.omitted_event;
      ctx.strokeStyle = isSelectedJk ? "#f59e0b" : fanCol;
      ctx.lineWidth = isSelectedJk ? 2.4 : 0.9;
      ctx.beginPath();
      ctx.moveTo(xOf(xL), yOf(lRow.intercept + lRow.trend * (xL / 10.0)));
      ctx.lineTo(xOf(xR), yOf(lRow.intercept + lRow.trend * (xR / 10.0)));
      ctx.stroke();
    });

    const radOf = (tr) => Math.sqrt(7.5 + 2.1 * Math.sqrt(tr)) * (isSpotlight ? 0.96 : 0.80);
    const hits = [];

    pts.forEach((p) => {
      const xx = xOf(p.x_pp);
      const yy = yOf(p.y_slope);
      const r = radOf(p.scored_tracts);
      const isOmitted = state.omittedEvent === p.event;
      const isHovered = state.hoveredEvent === p.event;

      if (isOmitted) {
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.arc(xx, yy, r + 1.4, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = dotCol;
        ctx.globalAlpha = isHovered ? 0.96 : 0.74;
        ctx.beginPath();
        ctx.arc(xx, yy, isHovered ? r + 1.8 : r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = isHovered ? cssVar("--text-primary") : (state.theme === "dark" ? "rgba(6,8,13,0.85)" : "#FFFFFF");
        ctx.lineWidth = isHovered ? 1.6 : 0.9;
        ctx.stroke();
      }

      hits.push({
        x: xx,
        y: yy,
        r: Math.max(9, r + 3),
        event: p.event,
        html: `<div class="tt-title">${state.lang === "zh" ? p.label_zh : p.label_en}</div>
          <div class="tt-row"><span>Estimation-half decline:</span><strong class="mono">${p.x_pp.toFixed(2)} pp</strong></div>
          <div class="tt-row"><span>Validation slope (${featInfo(fk).unit}):</span><strong class="mono">${fmtSigned(p.y_slope, 2)} pp</strong></div>
          <div class="tt-row"><span>Scored tracts:</span><strong class="mono">${Math.round(p.scored_tracts).toLocaleString()}</strong></div>
          <div class="tt-row" style="color:var(--accent-amber)"><span>Click:</span><strong>${isOmitted ? "Restore all 18 disasters" : "Inspect 17-disaster deletion"}</strong></div>`
      });
    });

    ctx.strokeStyle = lineCol;
    ctx.lineWidth = 2.35;
    ctx.beginPath();
    ctx.moveTo(xOf(xL), yOf(fitPack.all.intercept + fitPack.all.trend * (xL / 10.0)));
    ctx.lineTo(xOf(xR), yOf(fitPack.all.intercept + fitPack.all.trend * (xR / 10.0)));
    ctx.stroke();

    ctx.strokeStyle = cssVar("--text-primary");
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(xOf(xL), yOf(fitPack.both80.intercept + fitPack.both80.trend * (xL / 10.0)));
    ctx.lineTo(xOf(xR), yOf(fitPack.both80.intercept + fitPack.both80.trend * (xR / 10.0)));
    ctx.stroke();
    ctx.setLineDash([]);

    const calloutEvents = isSpotlight
      ? ["Isaias_2020_NYC", "Nicholas_2021_Houston", "february_winter_storm_sequence_20210210", "Ida_2021", "dorian_2019"]
      : ["Isaias_2020_NYC", "february_winter_storm_sequence_20210210", "Ida_2021"];
    ctx.font = isSpotlight ? "600 10px 'Inter', sans-serif" : "600 9.5px 'Inter', sans-serif";
    calloutEvents.forEach((evId) => {
      const p = pts.find((d) => d.event === evId);
      if (!p) return;
      const xx = xOf(p.x_pp);
      const yy = yOf(p.y_slope);
      const lbl = state.lang === "zh" ? p.label_zh : (evId.startsWith("february") && !isSpotlight ? "Feb. 2021" : p.label_en);
      ctx.fillStyle = cssVar("--text-primary");
      ctx.textAlign = xx > w * 0.68 ? "right" : "left";
      ctx.fillText(lbl, xx + (xx > w * 0.68 ? -8 : 8), yy - 7);
    });

    if (isSpotlight) {
      const fi = featInfo(fk);
      ctx.font = "700 11px 'JetBrains Mono', monospace";
      ctx.fillStyle = lineCol;
      ctx.textAlign = "right";
      ctx.fillText(
        `Slope: ${fmtCI(fitPack.all.trend, fitPack.all.sim_low, fitPack.all.sim_high, 2)}`,
        w - pad.r - 4,
        16
      );
      if (state.omittedEvent) {
        const jk = fitPack.loo_all.find((d) => d.omitted_event === state.omittedEvent);
        if (jk) {
          ctx.fillStyle = "#f59e0b";
          ctx.textAlign = "left";
          ctx.fillText(
            `Omit ${state.lang === "zh" ? jk.label_zh : jk.label_en}: ${fmtSigned(jk.trend, 2)}`,
            pad.l,
            16
          );
        }
      }
      ctx.font = "600 10.5px 'Inter', sans-serif";
      ctx.fillStyle = cssVar("--text-secondary");
      ctx.textAlign = "center";
      ctx.fillText(
        state.lang === "zh" ? `灾害整体活动降幅 (pp) · ${fi.name} (${fi.unit})` : `Overall disaster activity decline (pp) · ${fi.unit}`,
        pad.l + pw / 2,
        h - 5
      );
    }

    return hits;
  }

  function renderFig4CSpotlight() {
    const canvas = document.getElementById("fig4c-spotlight-canvas");
    if (!canvas) return;
    hits4C = drawDisasterSlopePanel(canvas, state.fig4cTrait, 335, true);
  }

  // Panel 4d: Vertical Bootstrap KDE Raincloud + 18-Deletion Swarm + >=80% Square & Variance-Weighted Diamond
  function renderFig4DRaincloud() {
    const canvas = document.getElementById("fig4d-raincloud-canvas");
    const setup = setupCanvas(canvas, 335);
    if (!setup) return;
    const { ctx, w, h } = setup;
    hits4D = [];

    const pad = { l: 48, r: 16, t: 22, b: 48 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    const traits = DATA.fig4.panel_d.traits;
    const yMin = -1.62, yMax = 0.56;
    const yOf = (v) => pad.t + ph - ((Math.max(yMin, Math.min(yMax, v)) - yMin) / (yMax - yMin)) * ph;

    ctx.font = "10px 'JetBrains Mono', monospace";
    [-1.5, -1.0, -0.5, 0, 0.5].forEach((yv) => {
      const yy = yOf(yv);
      ctx.strokeStyle = Math.abs(yv) < 1e-6 ? cssVar("--zero-line") : cssVar("--grid-line");
      ctx.lineWidth = Math.abs(yv) < 1e-6 ? 1.35 : 1;
      ctx.setLineDash(Math.abs(yv) < 1e-6 ? [3, 3] : []);
      ctx.beginPath();
      ctx.moveTo(pad.l, yy);
      ctx.lineTo(w - pad.r, yy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = cssVar("--text-muted");
      ctx.textAlign = "right";
      ctx.fillText(Math.abs(yv) < 1e-6 ? "0" : (yv < 0 ? "−" + Math.abs(yv).toFixed(1) : "+" + yv.toFixed(1)), pad.l - 7, yy + 3.5);
    });

    const colW = pw / traits.length;
    const maxViolinW = Math.min(40, colW * 0.30);

    traits.forEach((tr, idx) => {
      const cx = pad.l + (idx + 0.5) * colW;
      const fi = featInfo(tr.feature);
      const isTeal = tr.feature === "household_income";
      const mainCol = isTeal ? "#2B758A" : "#A83E58";
      const cloudFill = isTeal
        ? (state.theme === "dark" ? "rgba(43, 117, 138, 0.32)" : "rgba(43, 117, 138, 0.24)")
        : (state.theme === "dark" ? "rgba(168, 62, 88, 0.32)" : "rgba(168, 62, 88, 0.24)");
      const swarmCol = isTeal ? "#6FA9BC" : "#CF687E";

      const xSpine = cx - 4;

      // 1. Left-extending half-violin bootstrap KDE density cloud (1,999 whole-disaster resamples)
      ctx.fillStyle = cloudFill;
      ctx.strokeStyle = mainCol;
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(xSpine, yOf(tr.kde_y[0]));
      for (let i = 0; i < tr.kde_y.length; i++) {
        ctx.lineTo(xSpine - tr.kde_w[i] * maxViolinW, yOf(tr.kde_y[i]));
      }
      ctx.lineTo(xSpine, yOf(tr.kde_y[tr.kde_y.length - 1]));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 2. Primary Equal-disaster All residents simultaneous 95% CI bar + filled circle
      const eq = tr.equal_all;
      ctx.strokeStyle = mainCol;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(xSpine, yOf(eq.sim_low));
      ctx.lineTo(xSpine, yOf(eq.sim_high));
      ctx.stroke();

      ctx.fillStyle = mainCol;
      ctx.beginPath();
      ctx.arc(xSpine, yOf(eq.trend), 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = cssVar("--bg-canvas");
      ctx.lineWidth = 1.0;
      ctx.stroke();

      // Direct point-estimate callout next to spine
      ctx.font = "700 10.5px 'JetBrains Mono', monospace";
      ctx.fillStyle = mainCol;
      ctx.textAlign = "right";
      ctx.fillText(fmtSigned(eq.trend, 2), xSpine - 7, yOf(eq.trend) - 7);

      // 3. 18-Deletion symmetric beeswarm dots on the right of spine!
      const xSwarmBase = cx + 13;
      const swarmSpreadPx = Math.min(22, colW * 0.16) / 0.044;
      tr.deletions_swarm.forEach((sw) => {
        const sx = xSwarmBase + sw.dx * swarmSpreadPx;
        const sy = yOf(sw.trend);
        const isSel = state.omittedEvent === sw.omitted_event;
        const isHov = state.hoveredEvent === sw.omitted_event;

        ctx.fillStyle = isSel ? "#f59e0b" : swarmCol;
        ctx.globalAlpha = isSel || isHov ? 1.0 : 0.80;
        ctx.beginPath();
        ctx.arc(sx, sy, isSel || isHov ? 4.4 : 2.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        if (isSel || isHov) {
          ctx.strokeStyle = cssVar("--text-primary");
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }

        hits4D.push({
          x: sx,
          y: sy,
          r: 8,
          event: sw.omitted_event,
          html: `<div class="tt-title">${fi.name} · Omit ${state.lang === "zh" ? sw.label_zh : sw.label_en}</div>
            <div class="tt-row"><span>17-disaster deletion slope:</span><strong class="mono">${fmtSigned(sw.trend, 2)}</strong></div>
            <div class="tt-row"><span>Full 18-disaster slope:</span><strong class="mono">${fmtSigned(eq.trend, 2)} [${fmtSigned(eq.sim_low, 2)}, ${fmtSigned(eq.sim_high, 2)}]</strong></div>`
        });
      });

      // 4. >=80% observed days open square + CI bar
      const xB80 = cx + Math.min(31, colW * 0.25);
      const b80 = tr.equal_both80;
      ctx.strokeStyle = cssVar("--text-primary");
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(xB80, yOf(b80.sim_low));
      ctx.lineTo(xB80, yOf(b80.sim_high));
      ctx.stroke();
      ctx.fillStyle = cssVar("--bg-canvas");
      ctx.fillRect(xB80 - 3.3, yOf(b80.trend) - 3.3, 6.6, 6.6);
      ctx.strokeRect(xB80 - 3.3, yOf(b80.trend) - 3.3, 6.6, 6.6);

      hits4D.push({
        x: xB80,
        y: yOf(b80.trend),
        r: 9,
        event: null,
        html: `<div class="tt-title">${fi.name} · ≥80% Observed Days</div>
          <div class="tt-row"><span>Slope (per +10 pp decline):</span><strong class="mono">${fmtSigned(b80.trend, 2)} [${fmtSigned(b80.sim_low, 2)}, ${fmtSigned(b80.sim_high, 2)}]</strong></div>`
      });

      // 5. Variance-weighted filled diamond + dashed CI bar
      const xVW = xB80 + 12;
      const vw = tr.variance_all;
      ctx.strokeStyle = cssVar("--text-secondary");
      ctx.lineWidth = 1.35;
      ctx.setLineDash([3, 2.5]);
      ctx.beginPath();
      ctx.moveTo(xVW, yOf(vw.sim_low));
      ctx.lineTo(xVW, yOf(vw.sim_high));
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.save();
      ctx.translate(xVW, yOf(vw.trend));
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = cssVar("--text-primary");
      ctx.fillRect(-3.4, -3.4, 6.8, 6.8);
      ctx.restore();

      hits4D.push({
        x: xVW,
        y: yOf(vw.trend),
        r: 9,
        event: null,
        html: `<div class="tt-title">${fi.name} · Variance-Weighted</div>
          <div class="tt-row"><span>Slope (per +10 pp decline):</span><strong class="mono">${fmtSigned(vw.trend, 2)} [${fmtSigned(vw.sim_low, 2)}, ${fmtSigned(vw.sim_high, 2)}]</strong></div>`
      });

      const lines = (fi.axis || fi.short).split("\n");
      ctx.font = "600 10px 'Inter', sans-serif";
      ctx.fillStyle = cssVar("--text-primary");
      ctx.textAlign = "center";
      lines.forEach((ln, li) => {
        ctx.fillText(ln, cx, pad.t + ph + 16 + li * 12);
      });
    });
  }

  function renderJackknifeBar() {
    const jkBar = document.getElementById("jackknife-bar");
    if (!jkBar) return;
    const pts = DATA.fig4.panel_c.features.no_vehicle.points_all.slice().sort((a, b) => b.x_pp - a.x_pp);
    jkBar.innerHTML = `
      <span class="mono" style="font-size:0.71rem;color:var(--text-muted);margin-right:4px">${t("jkPrompt")}</span>
      <button class="jk-chip ${!state.omittedEvent ? "omitted" : ""}" data-omit="">${t("jkReset")}</button>
      ${pts
        .map(
          (p) =>
            `<button class="jk-chip ${state.omittedEvent === p.event ? "omitted" : ""}" data-omit="${p.event}">${
              state.lang === "zh" ? p.label_zh : p.label_en
            }</button>`
        )
        .join("")}
    `;
    jkBar.querySelectorAll("[data-omit]").forEach((b) => {
      b.addEventListener("click", () => {
        const ev = b.getAttribute("data-omit");
        state.omittedEvent = ev ? (state.omittedEvent === ev ? null : ev) : null;
        renderFig4CSpotlight();
        renderFig4DRaincloud();
        renderJackknifeBar();
        if (state.ed3Expanded) renderED3Drawer();
      });
    });
  }

  function renderED3Drawer() {
    const host = document.getElementById("ed3-grid-host");
    if (!host) return;
    const pc = DATA.fig4.panel_c;
    host.innerHTML = pc.all_features
      .map((fk) => {
        const fi = featInfo(fk);
        const fData = pc.features[fk].fits.event_equal;
        const regAll = fData.all;
        const isPos = fk === "household_income" || fk === "home_work";
        const col = isPos ? "#2B758A" : "#A83E58";
        return `<div class="mini-chart-card">
          <div class="mini-card-head">
            <strong style="font-size:0.84rem">${fi.name}</strong>
            <span class="mono" style="font-size:0.68rem;color:var(--text-muted)">${fi.unit}</span>
          </div>
          <div class="mini-slope-badges mono">
            <span style="color:${col};font-weight:700">Slope: ${fmtCI(regAll.trend, regAll.sim_low, regAll.sim_high, 2)}</span>
          </div>
          <div style="width:100%">
            <canvas id="ed3-${fk}"></canvas>
          </div>
        </div>`;
      })
      .join("");

    pc.all_features.forEach((fk) => {
      const c = document.getElementById(`ed3-${fk}`);
      if (!c) return;
      ed3PanelHits[fk] = drawDisasterSlopePanel(c, fk, 215, false);
      c.onmousemove = (ev) => {
        const rect = c.getBoundingClientRect();
        const mx = ev.clientX - rect.left;
        const my = ev.clientY - rect.top;
        let best = null, bestD = 999;
        (ed3PanelHits[fk] || []).forEach((item) => {
          const d = Math.hypot(mx - item.x, my - item.y);
          if (d <= item.r && d < bestD) {
            bestD = d;
            best = item;
          }
        });
        if (best) {
          c.style.cursor = "pointer";
          showTooltip(ev, best.html);
        } else {
          c.style.cursor = "default";
          hideTooltip();
        }
      };
      c.onmouseleave = hideTooltip;
      c.onclick = (ev) => {
        const rect = c.getBoundingClientRect();
        const mx = ev.clientX - rect.left;
        const my = ev.clientY - rect.top;
        let best = null, bestD = 999;
        (ed3PanelHits[fk] || []).forEach((item) => {
          const d = Math.hypot(mx - item.x, my - item.y);
          if (d <= item.r && d < bestD) {
            bestD = d;
            best = item;
          }
        });
        if (best) {
          state.omittedEvent = state.omittedEvent === best.event ? null : best.event;
          hideTooltip();
          renderFig4();
        }
      };
    });
  }

  // =========================================================================
  // 5. EXTENDED DATA FIGS. 4 & 5 (Rule Alignment r = 0.99 & 54-Disaster Scope)
  // =========================================================================
  let hitsED4A = [];
  let hitsED4B = [];
  let hitsED5A = [];

  function renderExtendedData() {
    if (!DATA.extended) return;
    renderED4A();
    renderED4B();
    renderED5ACatalogue();
    renderED5Timelines();
  }

  function renderED4A() {
    const canvas = document.getElementById("ed4a-canvas");
    const setup = setupCanvas(canvas, 335);
    if (!setup) return;
    const { ctx, w, h } = setup;
    hitsED4A = [];

    const pad = { l: 174, r: 20, t: 18, b: 42 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    const traits = DATA.extended.ed4.traits;
    const xMin = -0.36, xMax = 0.36;
    const xOf = (v) => pad.l + ((v - xMin) / (xMax - xMin)) * pw;
    const rowH = ph / traits.length;

    ctx.font = "10px 'JetBrains Mono', monospace";
    [-0.3, -0.15, 0, 0.15, 0.3].forEach((xv) => {
      const xx = xOf(xv);
      ctx.strokeStyle = Math.abs(xv) < 1e-6 ? cssVar("--zero-line") : cssVar("--grid-line");
      ctx.lineWidth = Math.abs(xv) < 1e-6 ? 1.4 : 1;
      ctx.setLineDash(Math.abs(xv) < 1e-6 ? [3, 3] : []);
      ctx.beginPath();
      ctx.moveTo(xx, pad.t);
      ctx.lineTo(xx, pad.t + ph);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = cssVar("--text-muted");
      ctx.textAlign = "center";
      ctx.fillText(Math.abs(xv) < 1e-6 ? "0" : (xv < 0 ? "−" + Math.abs(xv).toFixed(2) : "+" + xv.toFixed(2)), xx, pad.t + ph + 16);
    });

    traits.forEach((tr, idx) => {
      const cy = pad.t + (idx + 0.5) * rowH;
      const fi = featInfo(tr.feature);
      const isPos = tr.chi.r > 0;
      const col = isPos ? "#2B758A" : "#A83E58";

      ctx.fillStyle = cssVar("--text-primary");
      ctx.font = "11px 'Inter', sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(fi.name, pad.l - 10, cy + 4);

      // 1. Average mu (proportional direction: 0/6 sign match) - open grey square
      const yMu = cy - 10;
      ctx.strokeStyle = "#7D8C96";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(xOf(tr.mu.sim_low), yMu);
      ctx.lineTo(xOf(tr.mu.sim_high), yMu);
      ctx.stroke();
      ctx.fillStyle = cssVar("--bg-canvas");
      ctx.fillRect(xOf(tr.mu.r) - 3.2, yMu - 3.2, 6.4, 6.4);
      ctx.strokeRect(xOf(tr.mu.r) - 3.2, yMu - 3.2, 6.4, 6.4);

      // 2. Expected decline chi (common odds direction: 6/6 sign match) - open diamond
      const yChi = cy - 3.2;
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.45;
      ctx.setLineDash([3, 2]);
      ctx.beginPath();
      ctx.moveTo(xOf(tr.chi.sim_low), yChi);
      ctx.lineTo(xOf(tr.chi.sim_high), yChi);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.save();
      ctx.translate(xOf(tr.chi.r), yChi);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = cssVar("--bg-canvas");
      ctx.fillRect(-3.4, -3.4, 6.8, 6.8);
      ctx.strokeRect(-3.4, -3.4, 6.8, 6.8);
      ctx.restore();

      // 3. Outage (all 118 units) - filled circle
      const yAll = cy + 3.6;
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(xOf(tr.out_all.sim_low), yAll);
      ctx.lineTo(xOf(tr.out_all.sim_high), yAll);
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(xOf(tr.out_all.r), yAll, 4.3, 0, Math.PI * 2);
      ctx.fill();

      // 4. Outage (severe tertile) - open triangle
      const ySev = cy + 10.5;
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(xOf(tr.out_severe.sim_low), ySev);
      ctx.lineTo(xOf(tr.out_severe.sim_high), ySev);
      ctx.stroke();
      const sx = xOf(tr.out_severe.r);
      ctx.fillStyle = cssVar("--bg-canvas");
      ctx.beginPath();
      ctx.moveTo(sx, ySev - 4.2);
      ctx.lineTo(sx - 4.0, ySev + 3.3);
      ctx.lineTo(sx + 4.0, ySev + 3.3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      hitsED4A.push({
        x: xOf(tr.out_all.r),
        y: cy,
        r: 18,
        html: `<div class="tt-title">${fi.name} · Rule Discrimination</div>
          <div class="tt-row"><span>Proportional (r with μ):</span><strong class="mono">${fmtSigned(tr.mu.r, 3)}</strong></div>
          <div class="tt-row"><span>Common odds (r with χ):</span><strong class="mono" style="color:${col}">${fmtSigned(tr.chi.r, 3)}</strong></div>
          <div class="tt-row"><span>Outage (all 118 units):</span><strong class="mono">${fmtSigned(tr.out_all.r, 3)}</strong></div>
          <div class="tt-row"><span>Outage (severe tertile):</span><strong class="mono">${fmtSigned(tr.out_severe.r, 3)}</strong></div>`
      });
    });

    ctx.font = "600 10.5px 'Inter', sans-serif";
    ctx.fillStyle = cssVar("--text-secondary");
    ctx.textAlign = "center";
    ctx.fillText(state.lang === "zh" ? "县内相关系数 (r) · 虚线 = 统一平移预测 (0)" : "Within-county correlation (r) · Zero = Uniform shift", pad.l + pw / 2, h - 6);
  }

  function renderED4B() {
    const canvas = document.getElementById("ed4b-canvas");
    const setup = setupCanvas(canvas, 335);
    if (!setup) return;
    const { ctx, w, h } = setup;
    hitsED4B = [];

    const pad = { l: 50, r: 22, t: 20, b: 42 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    const ed4 = DATA.extended.ed4;
    const s = ed4.summary;
    const lim = 0.28;
    const xOf = (v) => pad.l + ((v + lim) / (2 * lim)) * pw;
    const yOf = (v) => pad.t + ph - ((v + lim) / (2 * lim)) * ph;

    ctx.font = "10px 'JetBrains Mono', monospace";
    [-0.2, -0.1, 0, 0.1, 0.2].forEach((tv) => {
      const xx = xOf(tv), yy = yOf(tv);
      ctx.strokeStyle = Math.abs(tv) < 1e-6 ? cssVar("--zero-line") : cssVar("--grid-line");
      ctx.lineWidth = Math.abs(tv) < 1e-6 ? 1.2 : 1;
      ctx.beginPath();
      ctx.moveTo(xx, pad.t);
      ctx.lineTo(xx, pad.t + ph);
      ctx.moveTo(pad.l, yy);
      ctx.lineTo(w - pad.r, yy);
      ctx.stroke();

      ctx.fillStyle = cssVar("--text-muted");
      ctx.textAlign = "center";
      ctx.fillText(Math.abs(tv) < 1e-6 ? "0" : fmtSigned(tv, 1), xx, pad.t + ph + 16);
      ctx.textAlign = "right";
      ctx.fillText(Math.abs(tv) < 1e-6 ? "0" : fmtSigned(tv, 1), pad.l - 7, yy + 3.5);
    });

    // 95% bootstrap slope fan for All-118 projection
    ctx.fillStyle = state.theme === "dark" ? "rgba(45, 212, 191, 0.14)" : "rgba(43, 117, 138, 0.14)";
    ctx.beginPath();
    ctx.moveTo(xOf(-0.25), yOf(-0.25 * s.slope_all_low));
    ctx.lineTo(xOf(0), yOf(0));
    ctx.lineTo(xOf(0.25), yOf(0.25 * s.slope_all_high));
    ctx.lineTo(xOf(0.25), yOf(0.25 * s.slope_all_low));
    ctx.lineTo(xOf(0), yOf(0));
    ctx.lineTo(xOf(-0.25), yOf(-0.25 * s.slope_all_high));
    ctx.closePath();
    ctx.fill();

    // 1:1 reference line
    ctx.strokeStyle = cssVar("--text-muted");
    ctx.lineWidth = 1.2;
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.moveTo(xOf(-0.25), yOf(-0.25));
    ctx.lineTo(xOf(0.25), yOf(0.25));
    ctx.stroke();
    ctx.setLineDash([]);

    // Mild (0.13), All 118 (0.46), Severe (0.93) projection lines
    const drawSlope = (sl, col, lw, dash) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.moveTo(xOf(-0.25), yOf(-0.25 * sl));
      ctx.lineTo(xOf(0.25), yOf(0.25 * sl));
      ctx.stroke();
      ctx.setLineDash([]);
    };
    drawSlope(s.slope_mild, "#9AA7AF", 1.3, []);
    drawSlope(s.slope_all, cssVar("--text-primary"), 2.2, []);
    drawSlope(s.slope_severe, "#2B758A", 1.9, [5, 3]);

    ed4.traits.forEach((tr) => {
      const fi = featInfo(tr.feature);
      const col = tr.chi.r > 0 ? "#2B758A" : "#A83E58";
      const xx = xOf(tr.chi.r);

      // Vertical spine connecting Mild -> All -> Severe
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(xx, yOf(tr.out_mild.r));
      ctx.lineTo(xx, yOf(tr.out_severe.r));
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Mild open circle
      ctx.fillStyle = cssVar("--bg-canvas");
      ctx.strokeStyle = "#9AA7AF";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(xx, yOf(tr.out_mild.r), 3.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // All 118 filled circle
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(xx, yOf(tr.out_all.r), 4.6, 0, Math.PI * 2);
      ctx.fill();

      // Severe open triangle
      const ys = yOf(tr.out_severe.r);
      ctx.fillStyle = cssVar("--bg-canvas");
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(xx, ys - 4.3);
      ctx.lineTo(xx - 4.0, ys + 3.4);
      ctx.lineTo(xx + 4.0, ys + 3.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.font = "600 9.5px 'Inter', sans-serif";
      ctx.fillStyle = col;
      ctx.textAlign = tr.chi.r > 0 ? "left" : "right";
      ctx.fillText(fi.short, xx + (tr.chi.r > 0 ? 7 : -7), ys + (tr.chi.r > 0 ? -5 : 10));

      hitsED4B.push({
        x: xx,
        y: yOf(tr.out_all.r),
        r: 14,
        html: `<div class="tt-title">${fi.name} · Severity Scaling</div>
          <div class="tt-row"><span>Baseline r with χ:</span><strong class="mono">${fmtSigned(tr.chi.r, 3)}</strong></div>
          <div class="tt-row"><span>Mild / All / Severe r:</span><strong class="mono">${fmtSigned(tr.out_mild.r, 2)} → ${fmtSigned(tr.out_all.r, 2)} → ${fmtSigned(tr.out_severe.r, 2)}</strong></div>`
      });
    });

    ctx.font = "700 10.5px 'JetBrains Mono', monospace";
    ctx.fillStyle = cssVar("--text-primary");
    ctx.textAlign = "left";
    ctx.fillText(`6/6 sign match · r = ${s.r_all_county.toFixed(2)} [${s.r_all_county_low.toFixed(2)}, ${s.r_all_county_high.toFixed(2)}]`, pad.l + 8, pad.t + 16);
    ctx.fillStyle = cssVar("--text-secondary");
    ctx.font = "10px 'JetBrains Mono', monospace";
    ctx.fillText(`Slopes: Mild ${s.slope_mild.toFixed(2)} → All ${s.slope_all.toFixed(2)} → Severe ${s.slope_severe.toFixed(2)}`, pad.l + 8, pad.t + 31);

    ctx.font = "600 10.5px 'Inter', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(state.lang === "zh" ? "灾前基线预期降幅相关系数 (与 χ 的相关 r)" : "Baseline expected decline correlation (r with χ)", pad.l + pw / 2, h - 6);
  }

  // Extended Data Fig. 5a: 54-Disaster Broken-Axis Scatter
  function renderED5ACatalogue() {
    const canvas = document.getElementById("ed5a-catalogue-canvas");
    const setup = setupCanvas(canvas, 285);
    if (!setup) return;
    const { ctx, w, h } = setup;
    hitsED5A = [];

    const pad = { l: 50, r: 22, t: 18, b: 42 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    // Broken X axis: Left [0..20.5 pp] gets 76% width, gap 4%, Right [46..83 pp] gets 20% width
    const leftW = pw * 0.75;
    const gapW = pw * 0.045;
    const rightL = pad.l + leftW + gapW;
    const rightW = pw - leftW - gapW;

    const xOf = (v) => {
      if (v <= 21.0) {
        return pad.l + ((v + 0.5) / 21.5) * leftW;
      }
      return rightL + ((v - 46.0) / 37.0) * rightW;
    };
    const yMin = -2.0, yMax = 54.0;
    const yOf = (v) => pad.t + ph - ((v - yMin) / (yMax - yMin)) * ph;

    ctx.font = "10px 'JetBrains Mono', monospace";
    [0, 15, 30, 45].forEach((yv) => {
      const yy = yOf(yv);
      ctx.strokeStyle = yv === 0 ? cssVar("--zero-line") : cssVar("--grid-line");
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.l, yy);
      ctx.lineTo(pad.l + leftW, yy);
      ctx.moveTo(rightL, yy);
      ctx.lineTo(rightL + rightW, yy);
      ctx.stroke();
      ctx.fillStyle = cssVar("--text-muted");
      ctx.textAlign = "right";
      ctx.fillText(String(yv), pad.l - 7, yy + 3.5);
    });

    [0, 5, 10, 15, 20].forEach((xv) => {
      const xx = xOf(xv);
      ctx.fillStyle = cssVar("--text-muted");
      ctx.textAlign = "center";
      ctx.fillText(String(xv), xx, pad.t + ph + 16);
    });
    [50, 65, 80].forEach((xv) => {
      const xx = xOf(xv);
      ctx.fillStyle = cssVar("--text-muted");
      ctx.textAlign = "center";
      ctx.fillText(String(xv), xx, pad.t + ph + 16);
    });

    // Broken-axis diagonal slash marks
    const bx1 = pad.l + leftW + gapW * 0.25;
    const bx2 = pad.l + leftW + gapW * 0.70;
    const by = pad.t + ph;
    ctx.strokeStyle = cssVar("--border-strong");
    ctx.lineWidth = 1.4;
    [bx1, bx2].forEach((bx) => {
      ctx.beginPath();
      ctx.moveTo(bx - 4, by + 5);
      ctx.lineTo(bx + 4, by - 5);
      ctx.stroke();
    });

    const ed5 = DATA.extended.ed5;
    const featuredIds = new Set(ed5.featured_cases.map((c) => c.event));
    if (state.ed5CustomCase) featuredIds.add(state.ed5CustomCase);

    const hazColors = {
      cyclones: "#D5697F",
      winter: "#8F7BB8",
      other: "#6BA7B7"
    };

    ed5.points.forEach((p) => {
      const xx = xOf(p.peak_outside_pp);
      const yy = yOf(p.local_decline_pp);
      const col = hazColors[p.hazard_group] || "#6BA7B7";
      const isFeat = featuredIds.has(p.event);
      const sz = isFeat ? 5.8 : 4.2;

      ctx.fillStyle = col;
      ctx.globalAlpha = isFeat ? 0.96 : 0.72;
      ctx.beginPath();
      if (p.hazard_group === "winter") {
        ctx.moveTo(xx, yy - sz);
        ctx.lineTo(xx - sz * 0.92, yy + sz * 0.78);
        ctx.lineTo(xx + sz * 0.92, yy + sz * 0.78);
        ctx.closePath();
      } else if (p.hazard_group === "other") {
        ctx.moveTo(xx, yy - sz);
        ctx.lineTo(xx + sz, yy);
        ctx.lineTo(xx, yy + sz);
        ctx.lineTo(xx - sz, yy);
        ctx.closePath();
      } else {
        ctx.arc(xx, yy, sz, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.globalAlpha = 1;

      if (isFeat) {
        ctx.strokeStyle = state.ed5CustomCase === p.event ? "#f59e0b" : cssVar("--text-primary");
        ctx.lineWidth = 1.8;
        ctx.stroke();

        ctx.font = "700 10px 'Inter', sans-serif";
        ctx.fillStyle = state.ed5CustomCase === p.event ? "#f59e0b" : cssVar("--text-primary");
        ctx.textAlign = xx > w * 0.80 ? "right" : "left";
        ctx.fillText(p.label, xx + (xx > w * 0.80 ? -8 : 8), yy - 6);
      }

      hitsED5A.push({
        x: xx,
        y: yy,
        r: 10,
        event: p.event,
        html: `<div class="tt-title">${p.label}</div>
          <div class="tt-row"><span>Peak outside travel excess:</span><strong class="mono">${p.peak_outside_pp.toFixed(1)} pp</strong></div>
          <div class="tt-row"><span>Largest local activity decline:</span><strong class="mono">${p.local_decline_pp.toFixed(1)} pp</strong></div>
          <div class="tt-row"><span>Catalogued counties / records:</span><strong class="mono">${p.counties} / ${p.records.toLocaleString()}</strong></div>
          <div class="tt-row" style="color:var(--accent-teal)"><span>Click:</span><strong>Inspect daily timeline below</strong></div>`
      });
    });

    ctx.font = "600 10.5px 'Inter', sans-serif";
    ctx.fillStyle = cssVar("--text-secondary");
    ctx.textAlign = "center";
    ctx.fillText(
      state.lang === "zh"
        ? "峰值区外出行超额增幅 (pp) — 横轴断轴分隔大规模撤离飓风 Ida 与 Laura"
        : "Peak outside travel excess (pp) · Y-axis: Largest local activity decline (pp)",
      pad.l + pw / 2,
      h - 6
    );
  }

  function renderED5Timelines() {
    const host = document.getElementById("ed5-timelines-host");
    if (!host || !DATA.extended) return;
    const ed5 = DATA.extended.ed5;

    const cases = ed5.featured_cases.slice();
    if (state.ed5CustomCase && !cases.some((c) => c.event === state.ed5CustomCase)) {
      const pt = ed5.points.find((p) => p.event === state.ed5CustomCase);
      if (pt) {
        cases[2] = {
          event: pt.event,
          title: pt.label,
          sub: `Selected (${pt.counties} counties)`,
          custom: true
        };
      }
    }

    host.innerHTML = cases
      .map(
        (c, idx) => `<div class="mini-chart-card ${c.custom || state.ed5CustomCase === c.event ? "active" : ""}">
          <div class="mini-card-head">
            <strong style="font-size:0.81rem">${c.title}</strong>
            <span class="mono" style="font-size:0.66rem;color:var(--text-muted)">${c.sub}</span>
          </div>
          <div style="width:100%">
            <canvas id="ed5-tl-${idx}"></canvas>
          </div>
        </div>`
      )
      .join("");

    cases.forEach((c, idx) => {
      const canvas = document.getElementById(`ed5-tl-${idx}`);
      const series = ed5.daily[c.event] || [];
      drawDailyTimelineCard(canvas, series);
    });
  }

  function drawDailyTimelineCard(canvas, series) {
    const setup = setupCanvas(canvas, 175);
    if (!setup || !series.length) return;
    const { ctx, w, h } = setup;
    const pad = { l: 34, r: 10, t: 10, b: 26 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    let yMin = -18, yMax = 22;
    series.forEach((d) => {
      if (d.obs && d.out_hi !== undefined) {
        if (d.out_hi > yMax) yMax = Math.ceil((d.out_hi + 4) / 10) * 10;
        if (d.loc_lo < yMin) yMin = Math.floor((d.loc_lo - 4) / 10) * 10;
      }
    });

    const xOf = (day) => pad.l + ((day - (-7)) / 21) * pw;
    const yOf = (v) => pad.t + ph - ((v - yMin) / (yMax - yMin)) * ph;

    // Missing observation day vertical bars
    const dayW = pw / 21;
    series.forEach((d) => {
      if (!d.obs) {
        ctx.fillStyle = state.theme === "dark" ? "rgba(148, 163, 184, 0.16)" : "rgba(148, 163, 184, 0.25)";
        ctx.fillRect(xOf(d.day) - dayW * 0.45, pad.t, dayW * 0.9, ph);
      }
    });

    ctx.font = "9px 'JetBrains Mono', monospace";
    [yMin, 0, yMax].forEach((yv) => {
      const yy = yOf(yv);
      ctx.strokeStyle = yv === 0 ? cssVar("--zero-line") : cssVar("--grid-line");
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.l, yy);
      ctx.lineTo(w - pad.r, yy);
      ctx.stroke();
      ctx.fillStyle = cssVar("--text-muted");
      ctx.textAlign = "right";
      ctx.fillText(yv < 0 ? "−" + Math.abs(yv) : String(yv), pad.l - 4, yy + 3);
    });

    // Day 0 physical onset marker
    ctx.strokeStyle = cssVar("--border-strong");
    ctx.lineWidth = 1.1;
    ctx.setLineDash([3, 2.5]);
    ctx.beginPath();
    ctx.moveTo(xOf(0), pad.t);
    ctx.lineTo(xOf(0), pad.t + ph);
    ctx.stroke();
    ctx.setLineDash([]);

    const drawContiguous = (meanKey, loKey, hiKey, strokeHex, fillRgba) => {
      let seg = [];
      const flush = () => {
        if (seg.length < 2) {
          seg = [];
          return;
        }
        ctx.fillStyle = fillRgba;
        ctx.beginPath();
        seg.forEach((p, i) => {
          if (i === 0) ctx.moveTo(xOf(p.day), yOf(p[hiKey]));
          else ctx.lineTo(xOf(p.day), yOf(p[hiKey]));
        });
        for (let i = seg.length - 1; i >= 0; i--) {
          ctx.lineTo(xOf(seg[i].day), yOf(seg[i][loKey]));
        }
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = strokeHex;
        ctx.lineWidth = 1.85;
        ctx.beginPath();
        seg.forEach((p, i) => {
          if (i === 0) ctx.moveTo(xOf(p.day), yOf(p[meanKey]));
          else ctx.lineTo(xOf(p.day), yOf(p[meanKey]));
        });
        ctx.stroke();
        seg = [];
      };

      series.forEach((d) => {
        if (d.obs && d[meanKey] !== undefined) seg.push(d);
        else flush();
      });
      flush();
    };

    drawContiguous("out_mean", "out_lo", "out_hi", "#8E7CC3", "rgba(142, 124, 195, 0.24)");
    drawContiguous("loc_mean", "loc_lo", "loc_hi", "#6BA375", "rgba(107, 163, 117, 0.24)");

    [-7, 0, 7, 14].forEach((dv) => {
      ctx.fillStyle = cssVar("--text-muted");
      ctx.textAlign = "center";
      ctx.fillText(dv > 0 ? "+" + dv : String(dv), xOf(dv), h - 8);
    });
  }

  // =========================================================================
  // I18N, SUBPAGE REVIEW TOGGLE, INTERACTION WIRING & SCROLL STEPPER
  // =========================================================================
  function applyReviewMode() {
    document.documentElement.setAttribute("data-review", state.reviewMode ? "true" : "false");
    const homeLink = document.getElementById("hud-home-link");
    if (homeLink && typeof window !== "undefined" && window.location && typeof window.location.pathname === "string") {
      const pn = window.location.pathname;
      if (pn.indexOf("/projects/") !== -1) {
        homeLink.setAttribute("href", "../../index.html#projects");
      } else if (pn.indexOf("/ffr/") !== -1) {
        homeLink.setAttribute("href", "../#projects");
      }
    }
    const btnRev = document.getElementById("btn-review");
    if (btnRev) {
      btnRev.textContent = state.reviewMode ? t("reviewBtnOn") : t("reviewBtnOff");
      btnRev.classList.toggle("review-active", state.reviewMode);
    }
  }

  function applyI18nText() {
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const k = el.getAttribute("data-i18n");
      el.textContent = t(k);
    });
    const btnLang = document.getElementById("btn-lang");
    const btnTheme = document.getElementById("btn-theme");
    if (btnLang) btnLang.textContent = state.lang === "en" ? "中文 / EN" : "EN / 中文";
    if (btnTheme) btnTheme.textContent = state.theme === "dark" ? t("themeLight") : t("themeDark");
    applyReviewMode();
  }

  function syncPillButtons() {
    document.querySelectorAll("[data-state-key]").forEach((btn) => {
      const k = btn.getAttribute("data-state-key");
      const v = btn.getAttribute("data-state-val");
      btn.classList.toggle("active", String(state[k]) === v);
    });
  }

  function renderAll() {
    applyI18nText();
    syncPillButtons();
    renderHeroPulse();
    renderFig1();
    renderFig2();
    renderFig3();
    renderFig4();
    renderExtendedData();
  }

  function bindPointHover(canvasId, getHitsFn, onClickItem) {
    const c = document.getElementById(canvasId);
    if (!c) return;
    c.addEventListener("mousemove", (ev) => {
      const rect = c.getBoundingClientRect();
      const mx = ev.clientX - rect.left;
      const my = ev.clientY - rect.top;
      const list = getHitsFn();
      let best = null, bestD = 999;
      for (let i = list.length - 1; i >= 0; i--) {
        const hItem = list[i];
        const d = Math.hypot(mx - hItem.x, my - hItem.y);
        if (d <= hItem.r && d < bestD) {
          bestD = d;
          best = hItem;
        }
      }
      if (best) {
        c.style.cursor = "pointer";
        showTooltip(ev, best.html);
      } else {
        c.style.cursor = "default";
        hideTooltip();
      }
    });
    c.addEventListener("mouseleave", hideTooltip);
    if (onClickItem) {
      c.addEventListener("click", (ev) => {
        const rect = c.getBoundingClientRect();
        const mx = ev.clientX - rect.left;
        const my = ev.clientY - rect.top;
        let best = null, bestD = 999;
        getHitsFn().forEach((hItem) => {
          const d = Math.hypot(mx - hItem.x, my - hItem.y);
          if (d <= hItem.r && d < bestD) {
            bestD = d;
            best = hItem;
          }
        });
        if (best) onClickItem(best);
      });
    }
  }

  function bindRowHover(canvasId, getHitsFn) {
    const c = document.getElementById(canvasId);
    if (!c) return;
    c.addEventListener("mousemove", (ev) => {
      const rect = c.getBoundingClientRect();
      const my = ev.clientY - rect.top;
      const hit = getHitsFn().find((hItem) => my >= hItem.yMin && my <= hItem.yMax);
      if (hit) showTooltip(ev, hit.html);
      else hideTooltip();
    });
    c.addEventListener("mouseleave", hideTooltip);
  }

  function formatTractTooltip(hit) {
    return `<div class="tt-title">Harris Census Tract ${hit.tract}</div>
      <div class="tt-row"><span>Validation residents (n):</span><strong class="mono">${hit.n}</strong></div>
      <div class="tt-row"><span>Average local activity (μ):</span><strong class="mono">${(hit.mu * 100).toFixed(1)}%</strong></div>
      <div class="tt-row"><span>Everyday fluctuation (E):</span><strong class="mono" style="color:#42869A">${hit.E.toFixed(3)}</strong></div>
      <div class="tt-row"><span>Resident spread (V):</span><strong class="mono">${hit.V.toFixed(3)}</strong></div>
      <div class="tt-row"><span>Median household income:</span><strong class="mono">$${Math.round(hit.income).toLocaleString()}</strong></div>
      <div class="tt-row"><span>No household vehicle:</span><strong class="mono">${(hit.no_vehicle * 100).toFixed(1)}%</strong></div>`;
  }

  function bindEvents() {
    const btnReview = document.getElementById("btn-review");
    if (btnReview) {
      btnReview.addEventListener("click", () => {
        state.reviewMode = !state.reviewMode;
        applyReviewMode();
      });
    }

    const btnLang = document.getElementById("btn-lang");
    if (btnLang) {
      btnLang.addEventListener("click", () => {
        state.lang = state.lang === "en" ? "zh" : "en";
        renderAll();
      });
    }

    const btnTheme = document.getElementById("btn-theme");
    if (btnTheme) {
      btnTheme.addEventListener("click", () => {
        state.theme = state.theme === "dark" ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", state.theme);
        renderAll();
      });
    }

    const btnED3 = document.getElementById("btn-toggle-ed3");
    if (btnED3) {
      btnED3.addEventListener("click", () => {
        state.ed3Expanded = !state.ed3Expanded;
        const dr = document.getElementById("ed3-drawer");
        if (dr) dr.classList.toggle("collapsed", !state.ed3Expanded);
        if (state.ed3Expanded) renderED3Drawer();
      });
    }

    document.querySelectorAll("[data-state-key]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const k = btn.getAttribute("data-state-key");
        const v = btn.getAttribute("data-state-val");
        state[k] = v;
        renderAll();
      });
    });

    bindPointHover("fig1a-map-canvas", () => hits1AMap);
    bindPointHover("fig2a-canvas", () => hits2A);
    bindPointHover("fig2b-canvas", () => hits2B);
    bindPointHover("fig2c-canvas", () => hits2C);
    bindRowHover("fig2d-canvas", () => hits2D);
    bindPointHover("fig3a-canvas", () => hits3A);
    bindPointHover("fig3b-canvas", () => hits3B);
    bindPointHover("fig4a-bars-canvas", () => hits4A);
    bindPointHover("fig4b-tertile-canvas", () => hits4B);
    bindPointHover("fig4c-spotlight-canvas", () => hits4C, (item) => {
      if (item.event) {
        state.omittedEvent = state.omittedEvent === item.event ? null : item.event;
        hideTooltip();
        renderFig4();
      }
    });
    bindPointHover("fig4d-raincloud-canvas", () => hits4D, (item) => {
      if (item.event) {
        state.omittedEvent = state.omittedEvent === item.event ? null : item.event;
        hideTooltip();
        renderFig4();
      }
    });
    bindPointHover("ed4a-canvas", () => hitsED4A);
    bindPointHover("ed4b-canvas", () => hitsED4B);
    bindPointHover("ed5a-catalogue-canvas", () => hitsED5A, (item) => {
      if (item.event) {
        state.ed5CustomCase = item.event;
        hideTooltip();
        renderED5ACatalogue();
        renderED5Timelines();
      }
    });

    // Synchronized Vector Polygon Hover & Click on Fig. 3c Harris County Maps
    const cMaps = document.getElementById("fig3c-maps-canvas");
    if (cMaps) {
      cMaps.addEventListener("mousemove", (ev) => {
        const rect = cMaps.getBoundingClientRect();
        const hit = pickHarrisTractAt(ev.clientX - rect.left, ev.clientY - rect.top);
        const prevId = state.hoveredTract ? state.hoveredTract.tract : null;
        const nextId = hit ? hit.tract : null;
        if (prevId !== nextId) {
          state.hoveredTract = hit;
          renderFig3CMaps();
          renderHarrisPhaseSpace();
        }
        if (hit) {
          cMaps.style.cursor = "pointer";
          showTooltip(ev, formatTractTooltip(hit));
        } else {
          cMaps.style.cursor = "default";
          hideTooltip();
        }
      });
      cMaps.addEventListener("mouseleave", () => {
        if (state.hoveredTract) {
          state.hoveredTract = null;
          renderFig3CMaps();
          renderHarrisPhaseSpace();
        }
        hideTooltip();
      });
      cMaps.addEventListener("click", (ev) => {
        const rect = cMaps.getBoundingClientRect();
        const hit = pickHarrisTractAt(ev.clientX - rect.left, ev.clientY - rect.top);
        if (hit) {
          state.selectedTract = hit;
          renderFig3CMaps();
          renderHarrisPhaseSpace();
        }
      });
    }

    const cPhase = document.getElementById("harris-phase-canvas");
    if (cPhase) {
      cPhase.addEventListener("mousemove", (ev) => {
        const rect = cPhase.getBoundingClientRect();
        const mx = ev.clientX - rect.left;
        const my = ev.clientY - rect.top;
        let best = 14, hit = null;
        phaseHitPoints.forEach((p) => {
          const dist = Math.hypot(mx - p.x, my - p.y);
          if (dist < best) {
            best = dist;
            hit = p.d;
          }
        });
        const prevId = state.hoveredTract ? state.hoveredTract.tract : null;
        const nextId = hit ? hit.tract : null;
        if (prevId !== nextId) {
          state.hoveredTract = hit;
          renderFig3CMaps();
          renderHarrisPhaseSpace();
        }
        if (hit) {
          cPhase.style.cursor = "pointer";
          showTooltip(ev, formatTractTooltip(hit));
        } else {
          cPhase.style.cursor = "default";
          hideTooltip();
        }
      });
      cPhase.addEventListener("mouseleave", () => {
        if (state.hoveredTract) {
          state.hoveredTract = null;
          renderFig3CMaps();
          renderHarrisPhaseSpace();
        }
        hideTooltip();
      });
      cPhase.addEventListener("click", (ev) => {
        const rect = cPhase.getBoundingClientRect();
        const mx = ev.clientX - rect.left;
        const my = ev.clientY - rect.top;
        let best = 16, hit = null;
        phaseHitPoints.forEach((p) => {
          const dist = Math.hypot(mx - p.x, my - p.y);
          if (dist < best) {
            best = dist;
            hit = p.d;
          }
        });
        if (hit) {
          state.selectedTract = hit;
          renderFig3CMaps();
          renderHarrisPhaseSpace();
        }
      });
    }

    const btnCopy = document.getElementById("btn-copy-bib");
    if (btnCopy) {
      btnCopy.addEventListener("click", () => {
        const text = document.getElementById("bibtex-source").textContent;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).catch(() => {});
        }
        btnCopy.textContent = t("copiedMsg");
        setTimeout(() => {
          btnCopy.textContent = t("copyBibBtn");
        }, 2200);
      });
    }

    const sections = ["sec-00", "sec-world", "sec-01", "sec-02", "sec-03", "sec-04", "sec-ed", "sec-05"];
    const stepTitlesEn = [
      "00 Paradox",
      "01 3D City",
      "Fig. 1 Scope",
      "Fig. 2 Group Peak",
      "Fig. 3 Spatial Gap",
      "Fig. 4 Outage Gaps",
      "05 Rule & Scope",
      "Methods"
    ];
    const stepTitlesZh = [
      "00 核心悖论",
      "01 3D双城沙盒",
      "图1 研究框架",
      "图2 同区峰值",
      "图3 空间盲区",
      "图4 停电剪刀差",
      "05 规则与边界",
      "方法与引用"
    ];

    document.querySelectorAll(".stepper-node").forEach((node) => {
      node.addEventListener("click", () => {
        const target = document.getElementById(node.getAttribute("data-target"));
        if (target) target.scrollIntoView({ behavior: "smooth" });
      });
    });

    window.addEventListener("scroll", () => {
      const docH = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docH > 0 ? Math.min(100, Math.max(0, (window.scrollY / docH) * 100)) : 0;
      const bar = document.getElementById("scroll-progress-bar");
      if (bar) bar.style.width = pct + "%";

      let activeIdx = 0;
      sections.forEach((id, idx) => {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= window.innerHeight * 0.36) {
          activeIdx = idx;
        }
      });

      document.querySelectorAll(".stepper-node").forEach((n, i) => n.classList.toggle("active", i === activeIdx));
      document.querySelectorAll(".hud-nav a").forEach((a, i) => a.classList.toggle("active", i === activeIdx));
      const lbl = document.getElementById("stepper-active-label");
      if (lbl) lbl.textContent = state.lang === "zh" ? stepTitlesZh[activeIdx] : stepTitlesEn[activeIdx];
    });

    let resizeTimer;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(renderAll, 120);
    });
  }

  function startAmbientHeroLoop() {
    setInterval(() => {
      if (window.scrollY < window.innerHeight * 0.9) {
        heroAnimFrame++;
        renderHeroPulse();
      }
    }, 115);
  }

  if (SANDBOX) {
    SANDBOX.world.onParamsChange = renderFig1;
    SANDBOX.bindSandboxDOM(() => state);
  }
  bindEvents();
  renderAll();
  startAmbientHeroLoop();
})();
