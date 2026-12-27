"use strict";
/* Juegos Mentales Diarios — versión independiente, sin dependencias.
   5 retos por día elegidos determinísticamente por fecha (America/Sao_Paulo)
   desde 12 juegos; sin repetir dentro del día ni respecto al día anterior.
   Progreso, historial, racha y dificultad adaptativa en localStorage. */

const TZ = "America/Sao_Paulo";
const STORE_KEY = "juegos-mentales-diarios-v1";

/* ---------- Fecha y aleatoriedad determinística ---------- */
function todayKey(date = new Date()) {
  // YYYY-MM-DD en America/Sao_Paulo
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(date);
}
function dayNumber(key) {
  const [y, m, d] = key.split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}
function keyFromDayNumber(n) {
  return new Date(n * 86400000).toISOString().slice(0, 10);
}
function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seedStr) {
  let a = hashSeed(seedStr);
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const ri = (r, min, max) => min + Math.floor(r() * (max - min + 1)); // entero inclusivo
function shuffle(r, arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

/* ---------- Los 12 juegos ---------- */
const GAMES = [
  { id: "secuencia", icon: "🔢", name: "Secuencia lógica", cat: "Lógica", desc: "Descubre el patrón y elige el número que sigue." },
  { id: "calculo", icon: "🧮", name: "Cálculo mental", cat: "Cálculo", desc: "Resuelve la operación sin calculadora." },
  { id: "memoria-num", icon: "🧠", name: "Memoria numérica", cat: "Memoria", desc: "Memoriza la serie y escríbela de memoria." },
  { id: "diferente", icon: "👀", name: "El diferente", cat: "Atención", desc: "Encuentra el símbolo que no encaja." },
  { id: "anagrama", icon: "🔤", name: "Anagrama", cat: "Lenguaje", desc: "Ordena las letras y forma la palabra." },
  { id: "stroop", icon: "🎨", name: "Color o palabra", cat: "Atención", desc: "Di el color de la tinta, no lo que dice." },
  { id: "patron", icon: "🧩", name: "Patrón visual", cat: "Lógica", desc: "Completa la serie de figuras." },
  { id: "estimacion", icon: "🎯", name: "Estimación", cat: "Cálculo", desc: "Elige la aproximación más cercana." },
  { id: "escalera", icon: "🪜", name: "Escalera de palabras", cat: "Lenguaje", desc: "Elige la palabra que cambia una sola letra." },
  { id: "memoria-grid", icon: "🗂️", name: "Memoria en cuadrícula", cat: "Memoria", desc: "Recuerda qué casillas se iluminaron." },
  { id: "orden", icon: "↕️", name: "Orden numérico", cat: "Estrategia", desc: "Toca los números de menor a mayor." },
  { id: "reaccion", icon: "⚡", name: "Reacción", cat: "Atención", desc: "Toca en cuanto se ponga verde." },
];
const GAME_BY_ID = Object.fromEntries(GAMES.map(g => [g.id, g]));

/* Selección del día: se construye día a día desde una fecha ancla con
   semilla por fecha, eligiendo 5 de los 7 juegos que NO salieron el día
   anterior => 5 distintos y ninguno repetido respecto al día anterior. */
const ANCHOR_DAY = dayNumber("2020-01-01");
function pickDay(key, prevIds) {
  const pool = GAMES.map(g => g.id).filter(id => !prevIds.includes(id));
  return shuffle(rng("dia-" + key), pool).slice(0, 5);
}
function dailyGames(key) {
  const n = dayNumber(key);
  if (n >= ANCHOR_DAY) {
    let prev = [];
    for (let d = ANCHOR_DAY; d <= n; d++) prev = pickDay(keyFromDayNumber(d), prev);
    return prev;
  }
  let next = [];
  for (let d = ANCHOR_DAY - 1; d >= n; d--) next = pickDay(keyFromDayNumber(d), next);
  return next;
}

/* ---------- Estado ---------- */
function loadState() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY));
    if (s && typeof s === "object") return { days: {}, stats: {}, streak: 0, lastComplete: null, ...s };
  } catch (e) { /* estado corrupto: empezar de nuevo */ }
  return { days: {}, stats: {}, streak: 0, lastComplete: null };
}
const IS_BROWSER = typeof document !== "undefined" && typeof localStorage !== "undefined";
let state = IS_BROWSER ? loadState() : { days: {}, stats: {}, streak: 0, lastComplete: null };
function saveState() { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
function levelOf(id) {
  const s = state.stats[id];
  return s ? Math.min(5, Math.max(1, s.level || 1)) : 1;
}
function recordResult(id, win) {
  const s = state.stats[id] || { plays: 0, wins: 0, level: 1 };
  s.plays++; if (win) s.wins++;
  // Dificultad adaptativa: sube al ganar, baja al perder (1..5).
  s.level = Math.min(5, Math.max(1, (s.level || 1) + (win ? 1 : -1)));
  state.stats[id] = s;
}

/* ---------- UI general ---------- */
const $ = id => document.getElementById(id);
const today = todayKey();
const todaysIds = dailyGames(today);
let currentId = null;
let timers = [];
function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
function clearTimers() { timers.forEach(clearTimeout); timers = []; }

function dayRecord() {
  if (!state.days[today]) state.days[today] = { results: {} };
  return state.days[today];
}
function completedCount() {
  const r = (state.days[today] || {}).results || {};
  return todaysIds.filter(id => r[id]).length;
}

function renderHome() {
  clearTimers();
  $("play").hidden = true;
  $("home").hidden = false;
  $("dateLabel").textContent = new Intl.DateTimeFormat("es", {
    timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric",
  }).format(new Date());
  $("streak").textContent = state.streak;
  const done = completedCount();
  $("progress").textContent = done + "/5";
  $("barFill").style.width = (done / 5 * 100) + "%";
  const results = (state.days[today] || {}).results || {};
  $("cards").innerHTML = "";
  todaysIds.forEach(id => {
    const g = GAME_BY_ID[id];
    const r = results[id];
    const b = document.createElement("button");
    b.className = "card fade" + (r ? " done" : "");
    b.innerHTML = `<span class="icon">${g.icon}</span><h3>${g.name}</h3><p>${g.desc}</p>
      <span class="badge">${r ? (r.win ? "✅ Completado · ganado" : "✔️ Completado") : g.cat + " · Nivel " + levelOf(id)}</span>`;
    b.onclick = () => startGame(id);
    $("cards").appendChild(b);
  });
  const past = Object.keys(state.days).sort().reverse().slice(0, 14);
  $("historyList").innerHTML = past.length
    ? "<ul>" + past.map(k => {
        const res = state.days[k].results || {};
        const ids = dailyGames(k);
        const c = ids.filter(id => res[id]).length;
        const w = ids.filter(id => res[id] && res[id].win).length;
        return `<li>${k}: ${c}/5 completados, ${w} ganados${c === 5 ? " 🏆" : ""}</li>`;
      }).join("") + "</ul>"
    : "Todavía no hay días completados.";
}

function startGame(id) {
  clearTimers();
  currentId = id;
  const g = GAME_BY_ID[id];
  $("home").hidden = true;
  $("play").hidden = false;
  $("result").hidden = true;
  $("gameTitle").textContent = g.icon + " " + g.name;
  $("gameMeta").textContent = g.cat + " · Nivel " + levelOf(id) + " de 5 · " + g.desc;
  const stage = $("stage");
  stage.innerHTML = "";
  stage.className = "stage fade";
  PLAY[id](stage, rng(today + "-" + id), levelOf(id), finish);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function finish(win, detail) {
  clearTimers();
  const rec = dayRecord();
  const firstTimeToday = !rec.results[currentId];
  if (firstTimeToday) {
    rec.results[currentId] = { win: !!win, at: new Date().toISOString() };
    recordResult(currentId, !!win);
    // La racha solo avanza con el día completo 5/5, una vez por día.
    if (completedCount() === 5 && state.lastComplete !== today) {
      const yesterday = keyFromDayNumber(dayNumber(today) - 1);
      state.streak = state.lastComplete === yesterday ? state.streak + 1 : 1;
      state.lastComplete = today;
    }
    saveState();
  }
  const box = $("result");
  const done = completedCount();
  box.className = "result " + (win ? "win" : "lose");
  box.innerHTML = `<span class="emoji">${win ? "🎉" : "💪"}</span>
    <strong>${win ? "¡Correcto!" : "Fin del reto"}</strong><br>${detail || ""}
    <br><span class="muted">Hoy llevas ${done}/5${done === 5 ? " · ¡Día completo! Racha: 🔥 " + state.streak : ""}</span><br>
    <button class="primary" type="button" id="nextBtn">${done === 5 ? "Ver mi día 🏆" : "Siguiente reto →"}</button>`;
  box.hidden = false;
  $("nextBtn").onclick = () => {
    const res = dayRecord().results;
    const next = todaysIds.find(id => !res[id]);
    if (next) startGame(next); else renderHome();
  };
  box.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

/* ---------- Ayudantes de juego ---------- */
function optionsGame(stage, promptHtml, options, correct, explain) {
  stage.innerHTML = `<p class="prompt">${promptHtml}</p><div class="opts"></div>`;
  const box = stage.querySelector(".opts");
  options.forEach(opt => {
    const b = document.createElement("button");
    b.className = "opt"; b.type = "button"; b.textContent = opt.label;
    if (opt.style) b.setAttribute("style", opt.style);
    b.onclick = () => {
      [...box.children].forEach(x => x.disabled = true);
      const ok = opt.value === correct;
      b.classList.add(ok ? "correct" : "wrong");
      if (!ok) [...box.children].forEach(x => { if (x.textContent === String(correct)) x.classList.add("correct"); });
      later(() => finish(ok, explain), 650);
    };
    box.appendChild(b);
  });
}
function numOptions(r, answer, spread) {
  const set = new Set([answer]);
  while (set.size < 4) {
    const d = ri(r, 1, spread) * (r() < 0.5 ? -1 : 1);
    if (answer + d >= 0) set.add(answer + d);
  }
  return shuffle(r, [...set]).map(v => ({ label: String(v), value: v }));
}

/* ---------- Implementación de cada juego ---------- */
const PLAY = {
  "secuencia"(stage, r, level) {
    const kind = ri(r, 0, 2);
    let seq, answer, rule;
    if (kind === 0) { // suma creciente
      const start = ri(r, 2, 9), step = ri(r, 2, 3 + level);
      seq = Array.from({ length: 5 }, (_, i) => start + step * i + (i * (i - 1)) / 2);
      answer = start + step * 5 + 10; rule = "cada paso suma 1 más que el anterior";
    } else if (kind === 1) { // multiplicar y sumar
      const m = level >= 3 ? 3 : 2, c = ri(r, 1, 5);
      seq = [ri(r, 1, 6)];
      for (let i = 1; i < 5; i++) seq.push(seq[i - 1] * m + c);
      answer = seq[4] * m + c; rule = `cada número se multiplica por ${m} y se le suma ${c}`;
    } else { // cuadrados / pares alternados
      const start = ri(r, 1, 5);
      seq = Array.from({ length: 5 }, (_, i) => (start + i) * (start + i));
      answer = (start + 5) * (start + 5); rule = "son números al cuadrado consecutivos";
    }
    optionsGame(stage, seq.join(" · ") + " · ❓", numOptions(r, answer, 6 + level * 3), answer,
      `El número era ${answer}: ${rule}.`);
  },

  "calculo"(stage, r, level) {
    const kind = ri(r, 0, level >= 2 ? 3 : 1);
    let text, answer;
    if (kind === 0) { const a = ri(r, 12, 40 + level * 20), b = ri(r, 11, 39 + level * 15); text = `${a} + ${b}`; answer = a + b; }
    else if (kind === 1) { const a = ri(r, 30, 90 + level * 20), b = ri(r, 11, a - 5); text = `${a} − ${b}`; answer = a - b; }
    else if (kind === 2) { const a = ri(r, 6, 9 + level * 3), b = ri(r, 4, 9 + level); text = `${a} × ${b}`; answer = a * b; }
    else { const b = ri(r, 3, 9 + level), q = ri(r, 6, 15 + level * 3); text = `${b * q} ÷ ${b}`; answer = q; }
    optionsGame(stage, `¿Cuánto es ${text}?`, numOptions(r, answer, 5 + level * 4), answer,
      `${text} = ${answer}.`);
  },

  "memoria-num"(stage, r, level) {
    const len = 3 + level;
    const seq = Array.from({ length: len }, () => ri(r, 0, 9)).join("");
    stage.innerHTML = `<p class="prompt">Memoriza esta serie…</p><div class="big">${seq}</div>
      <p class="center muted">Se ocultará en unos segundos.</p>`;
    later(() => {
      stage.innerHTML = `<p class="prompt">Escribe la serie de memoria</p>
        <input class="answer" id="ans" inputmode="numeric" autocomplete="off" maxlength="${len}" aria-label="Tu respuesta">
        <button class="primary" id="ok" type="button" style="width:100%">Comprobar</button>`;
      const input = $("ans"); input.focus();
      $("ok").onclick = () => {
        const ok = input.value.trim() === seq;
        finish(ok, ok ? `Serie perfecta: ${seq}.` : `La serie era ${seq}.`);
      };
    }, 1800 + len * 350);
  },

  "diferente"(stage, r, level) {
    const pairs = [["●", "○"], ["★", "☆"], ["■", "□"], ["▲", "△"], ["♥", "♡"], ["◆", "◇"]];
    const [a, b] = pick(r, pairs);
    const size = 3 + Math.min(2, level); // 4..5
    const total = size * size;
    const odd = ri(r, 0, total - 1);
    stage.innerHTML = `<p class="prompt">Toca el símbolo diferente</p><div class="grid" style="grid-template-columns:repeat(${size},1fr)"></div>`;
    const grid = stage.querySelector(".grid");
    for (let i = 0; i < total; i++) {
      const btn = document.createElement("button");
      btn.type = "button"; btn.textContent = i === odd ? b : a;
      btn.setAttribute("aria-label", "casilla " + (i + 1));
      btn.onclick = () => finish(i === odd, i === odd ? "¡Ojo de águila!" : "Ese no era; el diferente estaba en otra casilla.");
      grid.appendChild(btn);
    }
  },

  "anagrama"(stage, r, level) {
    const words = ["casa", "perro", "libro", "playa", "mesa", "gato", "flor", "tren",
      "ventana", "escuela", "mariposa", "ordenador", "bicicleta", "chocolate", "montana", "guitarra"]
      .filter(w => level <= 2 ? w.length <= 6 : w.length >= 5);
    const word = pick(r, words);
    let scrambled = shuffle(r, word.split("")).join("");
    if (scrambled === word) scrambled = scrambled.split("").reverse().join("");
    const decoys = shuffle(r, words.filter(w => w !== word)).slice(0, 3);
    const options = shuffle(r, [word, ...decoys]).map(w => ({ label: w, value: w }));
    optionsGame(stage, `Ordena las letras: <br><span class="big">${scrambled.toUpperCase()}</span>`,
      options, word, `La palabra era «${word}».`);
  },

  "stroop"(stage, r, level) {
    const colors = [
      { name: "ROJO", css: "#ff5c6c" }, { name: "AZUL", css: "#4da3ff" },
      { name: "VERDE", css: "#2fbf71" }, { name: "AMARILLO", css: "#ffd23f" },
      { name: "MORADO", css: "#b388ff" }, { name: "NARANJA", css: "#ff9f43" },
    ];
    const word = pick(r, colors);
    let ink = pick(r, colors);
    if (ink.name === word.name) ink = colors[(colors.indexOf(ink) + 1) % colors.length];
    const options = shuffle(r, colors).slice(0, 4);
    if (!options.includes(ink)) options[0] = ink;
    optionsGame(stage,
      `¿De qué color está escrita?<br><span class="big" style="color:${ink.css}">${word.name}</span>`,
      shuffle(r, options).map(c => ({ label: c.name, value: c.name })),
      ink.name, `La tinta era ${ink.name.toLowerCase()}, aunque dijera «${word.name}».`);
  },

  "patron"(stage, r, level) {
    const sets = [["🔴", "🔵"], ["⭐", "🌙"], ["🟩", "🟨"], ["🍎", "🍐"], ["▲", "●"]];
    const [a, b] = pick(r, sets);
    const patterns = [
      { seq: [a, b, a, b, a], next: b, rule: "alternan uno y uno" },
      { seq: [a, a, b, a, a], next: b, rule: "dos iguales y uno distinto" },
      { seq: [a, b, b, a, b], next: b, rule: "uno, dos, uno, dos…" },
      { seq: [a, a, a, b, b], next: b, rule: "tres de uno y tres del otro" },
    ];
    const p = patterns[ri(r, 0, Math.min(patterns.length - 1, level))];
    const options = shuffle(r, [a, b, "⬜"]).map(v => ({ label: v, value: v }));
    optionsGame(stage, p.seq.join(" ") + " ❓", options, p.next,
      `Seguía ${p.next}: ${p.rule}.`);
  },

  "estimacion"(stage, r, level) {
    const a = ri(r, 18, 60 + level * 20), b = ri(r, 18, 60 + level * 15);
    const exact = a * b;
    const round = v => Math.round(v / 100) * 100;
    const answer = round(exact);
    const set = new Set([answer]);
    while (set.size < 4) set.add(Math.max(100, answer + ri(r, 1, 6) * 100 * (r() < 0.5 ? -1 : 1)));
    const options = shuffle(r, [...set]).map(v => ({ label: "≈ " + v.toLocaleString("es"), value: v }));
    optionsGame(stage, `Sin calcular exacto: ¿cuánto es aproximadamente ${a} × ${b}?`,
      options, answer, `${a} × ${b} = ${exact.toLocaleString("es")}, lo más cercano es ≈ ${answer.toLocaleString("es")}.`);
  },

  "escalera"(stage, r, level) {
    const ladders = [
      { from: "gato", ok: "pato", bad: ["perro", "casa", "luna"] },
      { from: "casa", ok: "caza", bad: ["mesa", "coche", "flor"] },
      { from: "luna", ok: "cuna", bad: ["sol", "estrella", "nube"] },
      { from: "mesa", ok: "meta", bad: ["silla", "puerta", "libro"] },
      { from: "flor", ok: "olor", bad: ["rosa", "jardín", "agua"] },
      { from: "tren", ok: "tres", bad: ["vía", "coche", "viaje"] },
      { from: "pato", ok: "gato", bad: ["pez", "lago", "ala"] },
      { from: "cama", ok: "capa", bad: ["dormir", "noche", "sueño"] },
    ];
    const item = pick(r, ladders);
    const options = shuffle(r, [item.ok, ...item.bad]).map(w => ({ label: w, value: w }));
    optionsGame(stage, `Desde «${item.from}», ¿qué palabra cambia una sola letra?`,
      options, item.ok, `«${item.from}» → «${item.ok}»: solo cambia una letra.`);
  },

  "memoria-grid"(stage, r, level) {
    const size = level >= 4 ? 4 : 3;
    const count = 2 + level;
    const total = size * size;
    const targets = new Set(shuffle(r, Array.from({ length: total }, (_, i) => i)).slice(0, count));
    stage.innerHTML = `<p class="prompt">Memoriza las casillas iluminadas</p>
      <div class="grid" style="grid-template-columns:repeat(${size},1fr)"></div>
      <p class="center muted" id="hint">Observa…</p>`;
    const grid = stage.querySelector(".grid");
    const cells = [];
    for (let i = 0; i < total; i++) {
      const btn = document.createElement("button");
      btn.type = "button"; btn.textContent = "·"; btn.disabled = true;
      if (targets.has(i)) btn.classList.add("flash");
      grid.appendChild(btn); cells.push(btn);
    }
    later(() => {
      cells.forEach(c => { c.classList.remove("flash"); c.disabled = false; });
      $("hint").textContent = `Toca las ${count} casillas que se iluminaron.`;
      const chosen = new Set();
      cells.forEach((c, i) => {
        c.onclick = () => {
          if (chosen.has(i)) { chosen.delete(i); c.classList.remove("sel"); }
          else { chosen.add(i); c.classList.add("sel"); }
          if (chosen.size === count) {
            const ok = [...chosen].every(x => targets.has(x));
            cells.forEach((cc, j) => { if (targets.has(j)) cc.classList.add("flash"); cc.disabled = true; });
            later(() => finish(ok, ok ? "¡Memoria fotográfica!" : "Las casillas correctas quedaron iluminadas en amarillo."), 700);
          }
        };
      });
    }, 1600 + level * 300);
  },

  "orden"(stage, r, level) {
    const count = 5 + level;
    const nums = shuffle(r, Array.from({ length: 40 }, (_, i) => i + 1)).slice(0, count);
    const sorted = [...nums].sort((x, y) => x - y);
    let idx = 0, mistakes = 0;
    stage.innerHTML = `<p class="prompt">Toca de menor a mayor</p>
      <div class="grid" style="grid-template-columns:repeat(${Math.min(count, 4)},1fr)"></div>
      <p class="center muted" id="hint">Empieza por el más pequeño.</p>`;
    const grid = stage.querySelector(".grid");
    shuffle(r, nums).forEach(n => {
      const btn = document.createElement("button");
      btn.type = "button"; btn.textContent = n;
      btn.onclick = () => {
        if (n === sorted[idx]) {
          btn.disabled = true; btn.classList.add("sel"); idx++;
          $("hint").textContent = idx < count ? `Bien. Siguiente: mayor que ${n}.` : "";
          if (idx === count) finish(mistakes === 0, mistakes === 0
            ? "Orden perfecto, sin errores." : `Lo lograste con ${mistakes} error(es).`);
        } else {
          mistakes++;
          btn.classList.add("wrong");
          later(() => btn.classList.remove("wrong"), 400);
          $("hint").textContent = "Ese no sigue todavía.";
        }
      };
      grid.appendChild(btn);
    });
  },

  "reaccion"(stage, r, level) {
    stage.innerHTML = `<p class="prompt">Espera el verde…</p>
      <button class="reaction" id="rx" type="button">Espera…</button>`;
    const btn = $("rx");
    let goAt = 0, done = false;
    const threshold = 750 - level * 60; // ms para ganar según nivel
    later(() => {
      if (done) return;
      goAt = performance.now();
      btn.classList.add("go"); btn.textContent = "¡TOCA!";
    }, ri(r, 1200, 3500));
    btn.onclick = () => {
      if (done) return;
      if (!goAt) { done = true; finish(false, "Tocaste antes de tiempo. ¡Paciencia!"); return; }
      done = true;
      const ms = Math.round(performance.now() - goAt);
      finish(ms <= threshold, `Tu reacción: ${ms} ms (meta del nivel: ≤ ${threshold} ms).`);
    };
  },
};

if (IS_BROWSER) { $("backBtn").onclick = renderHome; renderHome(); }

/* Exportable para pruebas en Node sin tocar el DOM del navegador. */
if (typeof module !== "undefined" && module.exports) {
  module.exports = { dailyGames, GAMES, todayKey, dayNumber, keyFromDayNumber };
}
