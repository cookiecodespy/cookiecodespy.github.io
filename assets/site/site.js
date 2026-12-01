// Tomás Sotz — portfolio v3. Vanilla JS, no dependencies.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* storage unavailable: fine */ } },
};

/* ------------------------------------------------------------------ recruiter mode */
document.body.classList.add("has-recruiter-control");
function setMode(on, push = true) {
  document.body.classList.toggle("recruiter", on);
  $$("[data-mode-toggle]").forEach(b => b.setAttribute("aria-pressed", String(on)));
  store.set("recruiter", on ? "1" : "0");
  if (push) {
    const url = new URL(location.href);
    if (on) url.searchParams.set("mode", "recruiter"); else url.searchParams.delete("mode");
    url.hash = on ? "cv" : "";
    history.replaceState(null, "", url);
  }
  window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
}
$$("[data-mode-toggle]").forEach(b => b.addEventListener("click", () => setMode(!document.body.classList.contains("recruiter"))));
$$("[data-mode-link]").forEach(a => a.addEventListener("click", e => { e.preventDefault(); setMode(true); }));
$$("[data-print]").forEach(b => b.addEventListener("click", () => window.print()));
const params = new URLSearchParams(location.search);
if (params.get("mode") === "recruiter" || location.hash === "#cv") setMode(true, false);

/* ------------------------------------------------------------------ typer (fixed prompt) */
const phrases = ["Building systems that think.", "Building here since forever.", "Running on Omarchy.",
  "Making autonomous systems reliable.", "Fail closed. Fail loudly.", "Always learning. Always building."];
const typerEl = $("[data-typer]");
if (typerEl && !reduced) {
  let i = 0, j = phrases[0].length, deleting = true, hold = 1800;
  const tick = () => {
    const p = phrases[i];
    if (hold > 0) { hold -= 60; return setTimeout(tick, 60); }
    if (deleting) {
      j--; typerEl.textContent = p.slice(0, j);
      if (j <= 0) { deleting = false; i = (i + 1) % phrases.length; }
      return setTimeout(tick, 28);
    }
    const q = phrases[i]; j++; typerEl.textContent = q.slice(0, j);
    if (j >= q.length) { deleting = true; hold = 1900; }
    setTimeout(tick, 62);
  };
  setTimeout(tick, 1200);
}

/* ------------------------------------------------------------------ project filters */
$$(".chip").forEach(chip => chip.addEventListener("click", () => {
  $$(".chip").forEach(c => c.classList.toggle("on", c === chip));
  const f = chip.dataset.filter;
  $$("#projects .card").forEach(card => card.classList.toggle("hide", f !== "all" && card.dataset.status !== f));
}));

/* ------------------------------------------------------------------ ASCII identity engine */
async function asciiEngine() {
  const canvas = $("#ascii");
  if (!canvas) return;
  let data;
  try { data = await (await fetch("assets/site/ascii-motion.json")).json(); } catch { return; }
  try { await document.fonts.load("700 12px JBM"); } catch { /* fallback font */ }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { cols, rows } = data;

  // Lite mode: fewer travelling characters and ~30 fps. Forced with ?lite=1 / ?lite=0, chosen
  // up front on low-end hints, or switched on automatically if frames turn out to be slow.
  const q = params.get("lite");
  const hint = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4 ||
    !!(navigator.connection && navigator.connection.saveData);
  let lite = q === "1" || (q !== "0" && (hint || innerWidth < 640));
  const allowAuto = q !== "0";

  const ALL = data.glyphs.length;
  let N, glyphs, T;
  function pickTravellers() {
    N = lite ? Math.min(280, ALL) : ALL;
    glyphs = []; T = { src: [], om: [], code: [] };
    for (let k = 0; k < N; k++) {
      const i = Math.floor(k * ALL / N);
      glyphs.push(data.glyphs[i].charCodeAt(0));
      T.src.push([data.src[2 * i], data.src[2 * i + 1]]);
      T.om.push([data.om[2 * i], data.om[2 * i + 1]]);
      T.code.push([data.code_t[2 * i], data.code_t[2 * i + 1]]);
    }
  }
  pickTravellers();

  // figure cells, indexed by row so the cursor lens only visits nearby rows: [x, charCode, x, charCode, ...]
  const portraitTones = ["#000000", "#303030", "#555555", "#686868", "#838383",
    "#9b9b9b", "#b3b3b3", "#cbcbcb", "#dfdfdf", "#f2f2f2"];
  const cellColor = (name, x, y) => name === "portrait"
    ? portraitTones[data.portrait_tones[y][x]] : "#f2f2f2";
  const figs = {};
  for (const name of ["portrait", "omarchy", "code"]) {
    figs[name] = data[name].map(line => {
      const r = [];
      for (let x = 0; x < line.length; x++) if (line[x] !== " ") r.push(x, line.charCodeAt(x));
      return r;
    });
  }

  let W, H, cw, ch, fs, dpr, layers = {}, sprites = {}, spriteW, spriteH;
  function sprite(code, color) {          // one pre-rendered glyph, reused for every draw
    const key = color + code;
    if (sprites[key]) return sprites[key];
    const c = document.createElement("canvas"); c.width = spriteW; c.height = spriteH;
    const o = c.getContext("2d"); o.scale(dpr, dpr); o.font = `700 ${fs}px JBM, monospace`; o.fillStyle = color;
    o.fillText(String.fromCharCode(code), 0, ch * 1.28);   // baseline sits 1.28 ch into the sprite
    return (sprites[key] = c);
  }
  function resize() {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    cw = W / cols; ch = H / rows; fs = cw / 0.6;
    spriteW = Math.ceil(cw * 2 * dpr); spriteH = Math.ceil(ch * 2 * dpr); sprites = {};
    for (const name of Object.keys(figs)) {
      const off = document.createElement("canvas");
      off.width = canvas.width; off.height = canvas.height;
      const o = off.getContext("2d");
      o.scale(dpr, dpr); o.font = `700 ${fs}px JBM, monospace`; o.fillStyle = "#f2f2f2";
      figs[name].forEach((row, y) => {
        for (let k = 0; k < row.length; k += 2) {
          const x = row[k];
          o.fillStyle = cellColor(name, x, y);
          o.fillText(String.fromCharCode(row[k + 1]), x * cw, y * ch + ch * .78);
        }
      });
      layers[name] = off;
    }
    return true;
  }
  resize();

  // timeline (seconds)
  const L = 15, M1 = [4, 5.3], M2 = [8, 9.3], M3 = [12, 13.3], ST = .45;
  const FADE = .3;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const clamp = v => Math.max(0, Math.min(1, v));
  const norm = arr => {
    let lo = Infinity, hi = -Infinity;
    for (const v of arr) { if (v < lo) lo = v; if (v > hi) hi = v; }
    return arr.map(v => (v - lo) / ((hi - lo) || 1));
  };
  let d1, d2, d3;
  function delays() {
    d1 = norm(T.src.map(p => p[1])); d2 = norm(T.om.map(p => p[0]));
    d3 = norm(T.code.map(p => Math.hypot(p[0] - cols / 2, p[1] - rows / 2)));
  }
  delays();
  const ramp = (t, a, b) => clamp((t - a) / (b - a));
  function alphas(t) {
    const portrait = 1 - ramp(t, M1[0], M1[0] + FADE) + ramp(t, M3[1] + ST - FADE, M3[1] + ST + FADE);
    const omarchy = ramp(t, M1[1] + ST - FADE, M1[1] + ST + FADE) * (1 - ramp(t, M2[0], M2[0] + FADE));
    const code = ramp(t, M2[1] + ST - FADE, M2[1] + ST + FADE) * (1 - ramp(t, M3[0], M3[0] + FADE));
    return { portrait, omarchy, code, trav: 1 - Math.max(portrait, omarchy, code) };
  }
  const transitions = [M1, M2, M3];
  const activeAt = t => transitions.some(([start, end]) => t >= start && t <= end + ST + FADE);
  const nextActive = t => transitions.find(([start]) => start > t)?.[0] ?? L + M1[0];
  function pos(i, t) {
    const lerp = (a, b, p) => [a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p];
    if (t < M1[0]) return T.src[i];
    if (t < M2[0]) return lerp(T.src[i], T.om[i], ease(ramp(t, M1[0] + d1[i] * ST, M1[1] + d1[i] * ST)));
    if (t < M3[0]) return lerp(T.om[i], T.code[i], ease(ramp(t, M2[0] + d2[i] * ST, M2[1] + d2[i] * ST)));
    return lerp(T.code[i], T.src[i], ease(ramp(t, M3[0] + d3[i] * ST, M3[1] + d3[i] * ST)));
  }
  const phaseEls = $$(".phases b");
  let lastPhase = -1;
  function phaseOf(t) {
    if (t >= M3[1] + ST) return 0;
    if (t >= M2[1] + ST) return 2;
    return t >= M1[1] + ST ? 1 : 0;
  }

  // pointer lens: glyphs near the cursor bend away and turn red (redrawn only when the pointer moves)
  let px = -1e4, py = -1e4, pointerDirty = false;

  function draw(t) {
    if (!W || !H) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const a = alphas(t);
    const R = Math.max(34, W * .085), sw = spriteW / dpr, sh = spriteH / dpr, lift = ch * 1.28;
    for (const name of ["portrait", "omarchy", "code"]) {
      if (a[name] <= 0.01) continue;
      ctx.globalAlpha = a[name] * .94;
      ctx.drawImage(layers[name], 0, 0, W, H);
      if (a[name] > .9 && px > -1e3) {
        ctx.globalAlpha = 1;
        ctx.fillStyle = "#000";
        ctx.beginPath(); ctx.arc(px, py, R, 0, Math.PI * 2); ctx.fill();
        const r0 = Math.max(0, Math.floor((py - R * 1.25) / ch)), r1 = Math.min(rows - 1, Math.ceil((py + R * 1.25) / ch));
        for (let y = r0; y <= r1; y++) {
          const row = figs[name][y]; if (!row) continue;
          const gy = y * ch + ch * .78;
          for (let k = 0; k < row.length; k += 2) {
            const gx = row[k] * cw, dx = gx - px, dy = gy - py, dist = Math.hypot(dx, dy);
            if (dist > R * 1.25) continue;
            const push = dist < R ? (R - dist) * .55 : 0, f = push / (dist || 1);   // lens, not a hole
            ctx.drawImage(sprite(row[k + 1], dist < R ? "#ff2800" : cellColor(name, row[k], y)), gx + dx * f, gy + dy * f - lift, sw, sh);
          }
        }
      }
    }
    if (a.trav > 0.01) {
      ctx.globalAlpha = a.trav;
      for (let i = 0; i < N; i++) {
        const [x, y] = pos(i, t);
        ctx.drawImage(sprite(glyphs[i], "#f2f2f2"), x * cw, y * ch + ch * .78 - lift, sw, sh);
      }
    }
    ctx.globalAlpha = 1;
    const ph = phaseOf(t);
    if (ph !== lastPhase) { phaseEls.forEach((el, k) => el.classList.toggle("on", k === ph)); lastPhase = ph; }
  }

  let start = performance.now(), offset = 0, resting = false, paused = false, pausedT = 0;
  const timeAt = now => ((now - start) / 1000 + offset) % L;
  const frameTime = () => reduced ? 0 : paused ? pausedT : resting ? 0 : timeAt(performance.now());
  draw(0);
  new ResizeObserver(() => {
    if (resize()) draw(frameTime());
  }).observe(canvas);
  if (reduced) return;

  // plays REST_AFTER loops, then rests on the portrait; any interaction or re-entering the view restarts it
  const REST_AFTER = 3;
  let visible = true, raf = 0, timer = 0, lastDraw = 0;
  let slow = 0, measured = 0;
  const restartAt = t => { resting = false; start = performance.now(); offset = t; };
  function wake(restart = false) {
    if (resting && restart && !paused) restartAt(0);
    if ((resting || paused) && !pointerDirty) return;
    clearTimeout(timer); timer = 0;
    if (!raf && visible && !document.hidden) raf = requestAnimationFrame(loop);
  }
  canvas.addEventListener("pointermove", e => {
    if (e.pointerType === "touch") return;
    const r = canvas.getBoundingClientRect(); px = e.clientX - r.left; py = e.clientY - r.top; pointerDirty = true; wake(true);
  });
  canvas.addEventListener("pointerleave", () => { px = py = -1e4; pointerDirty = true; wake(); });
  const settled = [0, M1[1] + ST + FADE, M2[1] + ST + FADE];
  function nextFigure() {
    if (paused) {
      pausedT = settled[(phaseOf(pausedT) + 1) % settled.length];
      draw(pausedT);
      return;
    }
    restartAt(transitions[phaseOf(frameTime())][0]);
    wake();
  }
  canvas.addEventListener("click", nextFigure);
  const next = $("[data-anim-next]");
  next.hidden = false;
  next.addEventListener("click", nextFigure);

  // pause / play (WCAG 2.2.2): freezes the current frame; the cursor lens still works while paused
  const toggle = $("[data-anim-toggle]");
  function setPaused(on, save = true) {
    if (on === paused) return;
    if (on) { pausedT = frameTime(); paused = true; clearTimeout(timer); timer = 0; draw(pausedT); }
    else { paused = false; resting = false; start = performance.now(); offset = pausedT; wake(); }
    if (toggle) {
      toggle.setAttribute("aria-pressed", String(on));
      toggle.textContent = on ? "▶ PLAY" : "❚❚ PAUSE";
      toggle.setAttribute("aria-label", on ? "Play portrait animation" : "Pause portrait animation");
    }
    if (save) store.set("anim", on ? "paused" : "on");
  }
  if (toggle) { toggle.hidden = false; toggle.addEventListener("click", () => setPaused(!paused)); }
  if (store.get("anim") === "paused") setPaused(true, false);
  function loop(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    const t = frameTime();
    const active = !resting && !paused && activeAt(t);
    if (!paused && (now - start) / 1000 + offset >= REST_AFTER * L) {
      resting = true;
      draw(0);
      return;
    }
    if (active || pointerDirty) {
      if (!lite || now - lastDraw >= 31) {      // lite mode: ~30 fps
        const t0 = performance.now();
        draw(t); lastDraw = now; pointerDirty = false;
        if (active && allowAuto && !lite && measured < 40) {    // adaptive: mostly slow frames -> lite
          measured++; if (performance.now() - t0 > 14) slow++;
          if (measured === 40 && slow > 20) { lite = true; pickTravellers(); delays(); }
        }
      }
      raf = requestAnimationFrame(loop);
      return;
    }
    // nothing changes until the next transition: draw the settled frame once, then sleep
    if (paused) { draw(t); return; }
    draw(t);
    const remaining = REST_AFTER * L - ((now - start) / 1000 + offset);
    timer = setTimeout(wake, Math.max(16, Math.min(nextActive(t) - t, remaining) * 1000));
  }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(true); }).observe(canvas);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(); });
  wake();
}
asciiEngine();

/* ------------------------------------------------------------------ systems atlas */
(function atlas() {
  const svg = $("#atlas-svg"), info = $("#atlas-info");
  if (!svg) return;
  const projects = {
    "NLP Pipeline": ["Python", "scikit-learn", "GitHub Actions", "Evidence"],
    "LifeOS": ["TypeScript", "React", "Vite", "Playwright"],
    "AI Race Gazette": ["React", "Vite", "Python", "Node", "GitHub Actions"],
    "AgentOS": ["Agents", "Claude Code / Codex", "Linux", "Evidence"],
    "DONNA": ["Local LLMs", "Agents", "Linux", "Evidence"],
    "Ops board": ["Node", "Linux", "Evidence"],
    "Websites": ["Next.js", "React", "Vite", "TypeScript"],
    "Receptionist": ["Next.js", "Prisma", "Docker", "WhatsApp API", "Agents"],
    "WMS intake": ["Python", "Evidence"],
    "OpenClaw": ["Agents", "Local LLMs", "WhatsApp API", "Linux"],
    "Agents Platform": ["Agents", "TypeScript", "Evidence"],
    "Legacy audit": ["Evidence", "Linux"],
  };
  const tech = [...new Set(Object.values(projects).flat())];
  const VW = 1600, VH = 900, cx = VW / 2, cy = VH / 2;
  svg.setAttribute("viewBox", `0 0 ${VW} ${VH}`);
  const pos = {};
  const pn = Object.keys(projects);
  pn.forEach((p, i) => { const a = (i / pn.length) * Math.PI * 2 - Math.PI / 2; pos[p] = [cx + Math.cos(a) * 300, cy + Math.sin(a) * 235]; });
  tech.forEach((t, i) => { const a = (i / tech.length) * Math.PI * 2 - Math.PI / 2 + .12; pos[t] = [cx + Math.cos(a) * 690, cy + Math.sin(a) * 385]; });
  pos["tomas"] = [cx, cy];
  const NS = "http://www.w3.org/2000/svg";
  const el = (n, attrs) => { const e = document.createElementNS(NS, n); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
  const edges = [];
  const gE = el("g", {}), gN = el("g", {});
  svg.append(gE, gN);
  for (const p of pn) {
    edges.push(["tomas", p]);
    for (const t of projects[p]) edges.push([p, t]);
  }
  const edgeEls = edges.map(([a, b]) => {
    const l = el("line", { x1: pos[a][0], y1: pos[a][1], x2: pos[b][0], y2: pos[b][1], class: "edge" });
    l.dataset.a = a; l.dataset.b = b; gE.append(l); return l;
  });
  const nodeEls = {};
  const addNode = (name, kind) => {
    const g = el("g", { class: `node ${kind}`, tabindex: "0", role: "button", "aria-label": name });
    const [x, y] = pos[name];
    g.append(el("circle", { cx: x, cy: y, r: 30, class: "hit" }));   // generous hit area (mouse & touch)
    g.append(el("circle", { cx: x, cy: y, r: kind === "core" ? 16 : kind === "project" ? 9 : 6, class: "dotc" }));
    const tx = el("text", { x: x + (x >= cx ? 14 : -14), y: y + 4, "text-anchor": x >= cx ? "start" : "end" });
    tx.textContent = kind === "core" ? "" : name;
    g.append(tx);
    g.addEventListener("mouseenter", () => focusNode(name));
    g.addEventListener("focus", () => focusNode(name));
    g.addEventListener("click", () => focusNode(name));
    gN.append(g); nodeEls[name] = g;
  };
  addNode("tomas", "core"); pn.forEach(p => addNode(p, "project")); tech.forEach(t => addNode(t, "tech"));
  function focusNode(name) {
    const linked = new Set([name]);
    edgeEls.forEach(l => {
      const on = l.dataset.a === name || l.dataset.b === name;
      l.classList.toggle("on", on);
      if (on) { linked.add(l.dataset.a); linked.add(l.dataset.b); }
    });
    Object.entries(nodeEls).forEach(([n, g]) => { g.classList.toggle("on", n === name); g.classList.toggle("fade", !linked.has(n)); });
    const others = [...linked].filter(n => n !== name && n !== "tomas");
    info.textContent = name === "tomas" ? "12 projects · " + tech.length + " tools" : `${name} → ${others.join(" · ")}`;
  }
  svg.addEventListener("mouseleave", () => {
    edgeEls.forEach(l => l.classList.remove("on"));
    Object.values(nodeEls).forEach(g => g.classList.remove("on", "fade"));
    info.textContent = "Select a node.";
  });
})();

/* ------------------------------------------------------------------ shell */
(function shell() {
  const out = $("#shell-out"), form = $("#shell-form"), input = $("#shell-in");
  if (!out) return;
  const esc = s => s.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
  const print = (html, cls = "") => { const d = document.createElement("div"); if (cls) d.className = cls; d.innerHTML = html; out.append(d); out.scrollTop = out.scrollHeight; };
  const kv = rows => rows.map(([k, v]) => `<span class="out-key">${esc(k.padEnd(12))}</span>${v}`).join("\n");
  const projects = {
    nlp: ["Spanish News NLP Pipeline", "public code", "macro-F1 0.43 vs 0.05 floor (87 held-out headlines, weak labels)", "https://github.com/cookiecodespy/spanish-news-nlp-pipeline"],
    lifeos: ["LifeOS", "public · live", "offline-first PWA, CSP without unsafe-eval, e2e tests", "https://habit-app.tomas-sotz.workers.dev"],
    gazette: ["AI Race Gazette", "public · live", "Spanish AI newspaper with sources, archive and RSS", "https://cookiecodespy.github.io/ai-race-gazette/"],
    agentos: ["AgentOS", "case study", "multi-agent kernel · v1 accepted on 14/14 machine checks", "https://github.com/cookiecodespy/agentos-case-study"],
    donna: ["DONNA", "case study", "local-model assistant · the guarantee that never worked", "https://github.com/cookiecodespy/donna-case-study"],
    board: ["Live operations board", "in production", "read-only, refreshed every 5 min, date discrepancies documented for operations review", ""],
    sites: ["Corporate websites", "live", "blue-box.cl · ez-logistics.cl", "https://blue-box.cl"],
    receptionist: ["WhatsApp AI receptionist", "pilot", "natural-language booking for a real barbershop", ""],
    wms: ["WMS order intake", "prototype", "PDF → supervised RPA · blocks on any mismatch", ""],
    openclaw: ["OpenClaw ops layer", "daily use", "my machine operated from WhatsApp, local models", ""],
    platform: ["BlueBox Agents Platform", "r&d", "identity, permissions, audit and human approval for agents", ""],
    audit: ["Forensic audit of a legacy system", "r&d", "verified provenance and labeled findings before any production integration", ""],
  };
  const link = u => u ? ` <a href="${u}">${esc(u.replace("https://", ""))}</a>` : "";
  const cmds = {
    help: () => kv([["whoami", "who I am"], ["projects", "list projects"], ["open <id>", "details, e.g. open nlp"], ["stack", "what I build with"],
      ["now", "current focus"], ["log", "timeline"], ["doctrine", "how I work"], ["contact", "how to reach me"], ["cv", "recruiter mode (printable)"], ["clear", "clear screen"]]),
    whoami: () => kv([["name", "Tomás Sotz"], ["role", "Lead AI &amp; automation builder · BlueBox (legal representative)"], ["studying", "Computer Engineering · USS · 2nd year"],
      ["location", "Santiago, Chile · remote-friendly"], ["languages", "English · Español (~7 years in California)"], ["open to", "internships &amp; part-time: AI/agent eng · FDE · solutions · AI evaluation · DevRel"]]),
    projects: () => Object.entries(projects).map(([id, p]) => `<span class="out-key">${esc(id.padEnd(13))}</span>${esc(p[0])} <span class="dim">[${esc(p[1])}]</span>`).join("\n") + `\n\n<span class="dim">try: open nlp</span>`,
    open: arg => { const p = projects[arg]; if (!p) return `<span class="out-err">open: unknown project "${esc(arg || "")}" — try "projects"</span>`; return kv([["project", esc(p[0])], ["status", esc(p[1])], ["summary", esc(p[2])]]) + (p[3] ? "\n" + `<span class="out-key">${"link".padEnd(12)}</span>` + link(p[3]).trim() : `\n<span class="dim">private code — shareable evidence can be discussed in an interview</span>`); },
    stack: () => kv([["python", "NLP pipeline, data tooling, generators"], ["typescript", "LifeOS"], ["html/css/js", "this site"], ["next.js", "WhatsApp receptionist, websites"], ["data", "PostgreSQL, SQLite"],
      ["linux", "Omarchy (Arch + Hyprland) daily, homelab"], ["ai", "LLM APIs, Claude Code, Codex, local models (Ollama)"], ["ci", "GitHub Actions"]]),
    now: () => "Wiring AI agents across tools, APIs and business workflows so they finish multi-step tasks without falling apart;\nkeeping production pilots alive; 2nd year of Computer Engineering. Open to internships and part-time roles.",
    log: () => $$(".log li").map(li => `<span class="out-key">${esc(li.querySelector("time").textContent.padEnd(9))}</span>${esc(li.querySelector("b").textContent.padEnd(18))}<span class="dim">${esc(li.querySelector("span").textContent)}</span>`).join("\n"),
    doctrine: () => `<span class="out-key">fail closed. fail loudly.</span>\nEvery claim is tagged [VERIFIED], [ASSERTED] or [UNKNOWN]. A guard that aborts silently is a guard you don't have.\nI build with AI coding agents under written acceptance criteria and independent reviews — and verify what they ship.`,
    contact: () => kv([["email", `<a href="mailto:tomas.sotz@blue-box.cl">tomas.sotz@blue-box.cl</a>`], ["linkedin", `<a href="https://www.linkedin.com/in/tomas-sotz-a38a11340/">/in/tomas-sotz-a38a11340</a>`], ["github", `<a href="https://github.com/cookiecodespy">cookiecodespy</a>`]]),
    cv: () => { setTimeout(() => setMode(true), 250); return "opening recruiter mode…"; },
    sudo: () => `<span class="out-err">permission denied: this terminal fails closed.</span>`,
    exit: () => "connection stays open — try <span class=\"out-key\">contact</span>.",
    clear: () => { out.innerHTML = ""; return null; },
  };
  const hist = []; let hi = 0;
  function run(raw) {
    const line = raw.trim(); if (!line) return;
    hist.push(line); hi = hist.length;
    print(`<span class="red">tomas@omarchy</span>:~$ <span class="out-cmd">${esc(line)}</span>`);
    const [c, ...rest] = line.split(/\s+/);
    const fn = cmds[c.toLowerCase()];
    const res = fn ? fn(rest.join(" ").toLowerCase()) : `<span class="out-err">${esc(c)}: command not found — type "help"</span>`;
    if (res) print(res);
  }
  print(`<span class="dim">portfolio shell v3 · type</span> <span class="out-key">help</span>`);
  form.addEventListener("submit", e => { e.preventDefault(); run(input.value); input.value = ""; });
  input.addEventListener("keydown", e => {
    if (e.key === "ArrowUp") { e.preventDefault(); if (hi > 0) input.value = hist[--hi]; }
    else if (e.key === "ArrowDown") { e.preventDefault(); input.value = hi < hist.length - 1 ? hist[++hi] : (hi = hist.length, ""); }
    else if (e.key === "Tab" && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) {
      const text = input.value.trimStart().toLowerCase();
      const project = /^open\s+(\S*)$/.exec(text);
      const prefix = project ? project[1] : text.trimEnd();
      if (!prefix) return;
      const options = Object.keys(project ? projects : cmds);
      const matches = options.filter(option => option.startsWith(prefix));
      if (matches.length > 1) print(`<span class="dim">${matches.join("  ")}</span>`);
      if (matches.length !== 1 || matches[0] === prefix) return;
      e.preventDefault();
      input.value = project ? `open ${matches[0]}` : matches[0];
    }
  });
  $$(".quick button").forEach(b => b.addEventListener("click", () => { run(b.dataset.cmd); input.focus({ preventScroll: true }); }));
})();
