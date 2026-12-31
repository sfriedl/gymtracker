// Muskelkater (früher GymTracker) als WebApp – gleiche Funktionen wie die iPhone-App, alle Daten bleiben auf dem Gerät.
import { icon } from './icons.js';
import { paint, progressAt, thumbnailURL } from './figure.js';
import * as store from './store.js';
import * as coach from './coach.js';

const { completedSets, isComplete, sessionCompleted, sessionTotal, finishedEntries, planLastTrained, startOfWeek, startOfDay, DAY, bestSet, sessionAmounts } = coach;

let S = null;     // gespeicherte Daten
let LIB = null;   // eingebaute Übungen (Tipps + Animationen)
const app = document.getElementById('app');

// ---------------------------------------------------------------- Konstanten
const MUSCLE_GROUPS = ['Hüfte', 'Beine', 'Gesäß', 'Rücken', 'Nacken', 'Bauch', 'Brust', 'Schultern', 'Arme', 'Ganzkörper', 'Cardio'];
const DEFAULT_CATEGORIES = ['Hüft-Stabi', 'Nacken-Stabi', 'Rumpf', 'Allgemein', 'Cardio', 'Klettern'];
const C = { mint: '#00c7be', blue: '#007aff', purple: '#af52de', orange: '#ff9500', pink: '#ff2d55', teal: '#30b0c7', indigo: '#5856d6', green: '#34c759', red: '#ff3b30', yellow: '#ffcc00' };
const CLIMB_COLOR = '#74a80f';
const PALETTE = [C.purple, C.blue, C.pink, C.teal, C.indigo, C.green, C.red, C.yellow];
const SYMBOLS = [
  ['dumbbell.fill', 'dumbbell'], ['figure.strengthtraining.traditional', 'person-standing'], ['figure.run', 'footprints'],
  ['figure.indoor.cycle', 'bike'], ['figure.stair.stepper', 'activity'], ['figure.mixed.cardio', 'heart-pulse'],
  ['figure.flexibility', 'waves'], ['figure.climbing', 'mountain'], ['figure.core.training', 'flame'], ['figure.highintensity.intervaltraining', 'zap'],
];
/// Gezeichnete Symbole für eigene Übungen (data/library.json → symbols), auch unter „Bearbeiten“ wählbar.
const figureSymbol = (name) => LIB.symbols?.[name] || null;
const symbolHTML = (name, size) => {
  const anim = figureSymbol(name);
  return anim ? `<img class="fig" src="${thumbnailURL(anim, name, Math.min(320, size * 2))}" alt="">` : icon(symbolIcon(name));
};
function symbolIcon(name) {
  const hit = SYMBOLS.find((s) => s[0] === name);
  if (hit) return hit[1];
  if (/run|walk/.test(name)) return 'footprints';
  if (/cycle/.test(name)) return 'bike';
  if (/elliptical|stair|step/.test(name)) return 'activity';
  if (/cardio|jumprope/.test(name)) return 'heart-pulse';
  if (/yoga|pilates|flexib|cooldown/.test(name)) return 'waves';
  if (/figure/.test(name)) return 'person-standing';
  return 'dumbbell';
}
function categoryColor(cat) {
  const fixed = { 'Hüft-Stabi': C.mint, 'Nacken-Stabi': C.blue, 'Rumpf': C.purple, 'Allgemein': C.orange, 'Cardio': C.pink, 'Klettern': CLIMB_COLOR }[cat];
  if (fixed) return fixed;
  let sum = 0;
  for (const ch of cat) sum += ch.codePointAt(0);
  return PALETTE[sum % PALETTE.length];
}
function muscleColor(g) {
  // Eigene Farben, damit sich nichts mit Hüft-Stabi (mint), Nacken-Stabi (blau), Rumpf (lila), Cardio (pink) überschneidet.
  return { 'Hüfte': C.indigo, 'Beine': C.orange, 'Gesäß': '#a2845e', 'Rücken': C.teal, 'Bauch': C.yellow, 'Brust': C.green, 'Schultern': '#5f7fa3', 'Arme': C.red }[g] || '#8e8e93';
}
/// Farbe der Kachel: die der Art; Arten mit Körperteil-Namen haben die Farbe des Körperteils.
const tileColor = (e) => {
  const c = e?.category || e?.muscleGroup || '';
  return MUSCLE_GROUPS.includes(c) && !DEFAULT_CATEGORIES.includes(c) ? muscleColor(c) : categoryColor(c);
};
function categoryRank(c) {
  const i = DEFAULT_CATEGORIES.indexOf(c);
  if (i >= 0) return i;
  const j = MUSCLE_GROUPS.indexOf(c);
  return j >= 0 ? 10 + j : 100;
}
const muscleSort = (g) => { const i = MUSCLE_GROUPS.indexOf(g); return i < 0 ? MUSCLE_GROUPS.length : i; };

// ---------------------------------------------------------------- Formatierung
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf2 = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });
const nf1 = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
const nf1f = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const kg = (w) => nf2.format(w) + ' kg';
const durationText = (sec, minutes) => (minutes ? `${Math.floor(sec / 60)} min` : `${sec} s`);
const dShort = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short', year: 'numeric' });
const dTime = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const dFull = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const dDM = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short' });
const dDMnum = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'numeric' });
const dMonthYear = new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric' });
const dMonthLong = new Intl.DateTimeFormat('de-DE', { month: 'long' });
const dMonthShort = new Intl.DateTimeFormat('de-DE', { month: 'short' });
const dDayLong = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
const dHM = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' });
const rtf = new Intl.RelativeTimeFormat('de-DE', { numeric: 'auto' });
function relative(t) {
  const days = coach.daysBetween(t, Date.now());
  if (days < 7) return rtf.format(-days, 'day');
  if (days < 30) return rtf.format(-Math.floor(days / 7), 'week');
  if (days < 365) return rtf.format(-Math.floor(days / 30), 'month');
  return rtf.format(-Math.floor(days / 365), 'year');
}
/// Nachgetragene Trainings haben keine Gesamtzeit (ältere haben noch eine geplante Dauer).
const isBackfill = (s) => !!s.noDuration || s.plannedDuration > 0;
const sessionDuration = (s) => (s.noDuration ? '' : durationString((s.endDate || s.startDate) - s.startDate));
function durationString(ms) {
  const min = Math.floor(ms / 60000), h = Math.floor(min / 60), m = min % 60;
  return h > 0 ? `${h} Std., ${m} Min.` : `${m} Min.`;
}
function clock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(x)}` : `${m}:${pad(x)}`;
}
const parseNum = (v) => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : 0; };
const plural = (n, one, many) => (n === 1 ? one : many);

// ---------------------------------------------------------------- Modell-Helfer
const ex = (id) => S.exercises.find((e) => e.id === id);
const plan = (id) => S.plans.find((p) => p.id === id);
const session = (id) => S.sessions.find((s) => s.id === id);
const libFor = (key) => (key ? LIB.exercises.find((t) => t.key === key) : null);
const guideOf = (e) => (e ? libFor(e.guideKey)?.guide : null);
const sortedItems = (p) => [...p.items].sort((a, b) => a.order - b.order);
const sortedEntries = (s) => [...s.entries].sort((a, b) => a.order - b.order);
/// Alle laufenden Trainings (es dürfen mehrere gleichzeitig laufen), in der Reihenfolge, in der sie gestartet wurden.
const activeSessions = () => S.sessions.filter((s) => !s.isFinished);
/// Das laufende Training, das gerade geöffnet ist oder zuletzt geöffnet war.
const activeSession = () => { const list = activeSessions(); return list.find((s) => s.id === ui.workoutId) || list[0]; };
const finishedSessions = () => S.sessions.filter((s) => s.isFinished);
const byName = (a, b) => a.name.localeCompare(b.name, 'de');
/// Cardio wird nur in Minuten erfasst, ohne Sätze.
const isCardio = (e) => e?.category === 'Cardio';
/// Klettern wird nur abgehakt, ohne Sätze und Zeit; dazu freiwillig der höchste geschaffte Schwierigkeitsgrad nach UIAA.
const isClimb = (e) => e?.category === 'Klettern';
const UIAA = ['1', '2', ...[3, 4, 5, 6, 7, 8, 9, 10, 11].flatMap((n) => [`${n}-`, `${n}`, `${n}+`]), '12-', '12'];
const gradeText = (x) => (x.grade ? `bis ${x.grade}` : 'geklettert');
/// Ein Training, das nur aus Klettern besteht: Uhr und Dauer sind dort nicht wichtig.
const isClimbSession = (s) => s.entries.length > 0 && s.entries.every((e) => e.isClimb);
/// Sätze und Cardio-Minuten als Text, z. B. "3 / 10 Sätze · 0 / 20 min" bzw. erledigt "3 Sätze · 20 min".
function amountText(s, { sep = ' / ', doneOnly = false } = {}) {
  const a = sessionAmounts(s), min = (sec) => Math.floor(sec / 60), out = [];
  if (doneOnly) {
    if (a.sets || !(a.cardio || a.climbs)) out.push(`${a.sets} ${plural(a.sets, 'Satz', 'Sätze')}`);
    if (a.cardio) out.push(`${min(a.sec)} min`);
    if (a.climbs) out.push(a.grades.length ? `Klettern bis ${a.grades.join(', ')}` : 'geklettert');
  } else {
    if (a.setsTotal || !(a.secTotal || a.climbsTotal)) out.push(`${a.sets}${sep}${a.setsTotal} Sätze`);
    if (a.secTotal) out.push(`${min(a.sec)}${sep}${min(a.secTotal)} min`);
    if (a.climbsTotal) out.push(`${a.climbs}${sep}${a.climbsTotal} Klettern`);
  }
  return out.join(' · ');
}
function itemSummary(item) {
  const e = ex(item.exerciseId) || {};
  if (isClimb(e)) return 'Nur abhaken';
  if (isCardio(e)) return durationText(item.duration, true);
  const amount = e.isTimed ? durationText(item.duration, e.usesMinutes) : `${item.reps} Wdh.`;
  let t = e.isTimed && e.usesMinutes && item.sets === 1 ? amount : `${item.sets} × ${amount}`;
  if ((e.usesWeight ?? true) && (item.weight > 0 || !e.isTimed)) t += ' · ' + kg(item.weight);
  if (e.isUnilateral) t += ' · pro Seite';
  return t;
}
/// Text für einen Satz, z. B. "10 Wdh. · 20 kg" oder "30 s".
function setText(en, x) {
  if (en.isClimb) return gradeText(x);
  let t = en.isTimed ? durationText(x.duration, en.usesMinutes) : `${x.reps} Wdh.`;
  if (en.usesWeight && (x.weight > 0 || !en.isTimed)) t += ' · ' + kg(x.weight);
  return t;
}
/// Bester Satz eines Eintrags als Text (für Verlauf und „Zuletzt …“).
const targetText = (en) => setText(en, bestSet(en));
const shortSet = (en, x) => (en.isTimed ? durationText(x.duration, en.usesMinutes) : String(x.reps)) + (en.usesWeight && x.weight > 0 ? ' × ' + nf2.format(x.weight) : '') + (x.side ? ' ' + x.side : '');
/// Übungen nach Art gruppiert: erst die Standard-Arten, dann Körperteil-Arten (früher „Gym“), dann eigene.
function groupedByMuscle(list) {
  const m = new Map();
  for (const e of list) { const k = e.category || e.muscleGroup; if (!m.has(k)) m.set(k, []); m.get(k).push(e); }
  // Innerhalb einer Art nach Muskelgruppe, dann nach Name sortiert.
  const order = (a, b) => muscleSort(a.muscleGroup) - muscleSort(b.muscleGroup) || byName(a, b);
  return [...m.entries()].map(([name, items]) => ({ name, items: items.sort(order) }))
    .sort((a, b) => categoryRank(a.name) - categoryRank(b.name) || a.name.localeCompare(b.name, 'de'));
}
function filterExercises(q) {
  const list = [...S.exercises].sort(byName);
  if (!q) return list;
  const s = q.toLocaleLowerCase('de');
  return list.filter((e) => [e.name, e.muscleGroup, e.category].some((x) => x.toLocaleLowerCase('de').includes(s)));
}
function save() { store.saveState(S); }

// ---------------------------------------------------------------- UI-Zustand
const ui = {
  tab: 'plans',
  stacks: { plans: [{ v: 'plans' }], exercises: [{ v: 'exercises' }], coach: [{ v: 'coach' }], stats: [{ v: 'stats' }] },
  sheets: [],          // offene Blätter, oberstes zuletzt
  dialog: null,        // Aktionsblatt oder Eingabe
  workoutOpen: false,
  workoutId: null,     // welches laufende Training das Blatt zeigt
  timers: {},          // entryId -> Endzeit (ms)
  timerSet: {},        // entryId -> Index des Satzes, der läuft
  timerTotal: {},      // entryId -> Gesamtdauer (ms)
  search: '',
  detailTab: 'guide', metric: 'main', weightRange: '3M',
  statOff: { week: 0, month: 0, cal: 0 }, statOnly: { week: null, month: null }, calDay: null, allScores: false, // Statistik: wie viele Schritte zurück; angetippter Kalendertag
};
const top = () => ui.stacks[ui.tab][ui.stacks[ui.tab].length - 1];
function push(view) { ui.stacks[ui.tab].push(view); ui.detailTab = 'guide'; ui.metric = 'main'; render(true); }
function pop() { if (ui.stacks[ui.tab].length > 1) ui.stacks[ui.tab].pop(); render(true); }
function openSheet(sheet) { sheet.fresh = true; ui.sheets.push(sheet); render(); }
function closeSheet() { const s = ui.sheets.pop(); render(); s?.onClose?.(); }

let toastTimer;
/// Kurzer Hinweis unten; mit undo zusätzlich ein Knopf „Rückgängig“ (bleibt dann länger stehen).
function toast(text, undo = null) {
  document.querySelector('.toast')?.remove();
  const el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status');
  const label = document.createElement('span'); label.textContent = text; el.appendChild(label);
  if (undo) {
    const b = document.createElement('button'); b.textContent = 'Rückgängig';
    b.addEventListener('click', () => { el.remove(); undo(); });
    el.classList.add('undo'); el.appendChild(b);
  }
  document.body.appendChild(el);
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.remove(), undo ? 7000 : 2600);
}

// Aktionsblatt: actions = [{label, role:'destructive'|'cancel', fn}]
function actionSheet(title, message, actions) { ui.dialog = { kind: 'actions', title, message, actions }; ui.dialogFresh = true; render(); }
function prompt(title, value, placeholder, okLabel, fn, message = '') { ui.dialog = { kind: 'prompt', title, value, placeholder, okLabel, fn, message }; render(); setTimeout(() => document.getElementById('pinput')?.focus(), 50); }
function alertBox(title, message, actions) { ui.dialog = { kind: 'alert', title, message, actions }; render(); }

// ---------------------------------------------------------------- Bausteine
function thumb(e, size = 44, extra = '') {
  const r = Math.round(size * 0.22);
  const style = `width:${size}px;height:${size}px;border-radius:${r}px`;
  if (e?.image) return `<span class="thumb ${extra}" style="${style}"><img class="photo" src="${esc(e.image)}" alt=""></span>`;
  const color = tileColor(e);
  const bg = `background:linear-gradient(135deg, ${color}cc, ${color})`;
  const g = guideOf(e);
  const inner = g ? `<img class="fig" src="${thumbnailURL(g.anim, e.guideKey, Math.min(256, size * 2))}" alt="">` : symbolHTML(e?.symbolName || '', size);
  return `<span class="thumb ${extra}" style="${style};${bg}">${inner}</span>`;
}
function thumbSym(symbol, d, size) {
  const color = tileColor(d);
  return `<span class="thumb" style="width:${size}px;height:${size}px;border-radius:${Math.round(size * .22)}px;background:linear-gradient(135deg, ${color}cc, ${color})">${symbolHTML(symbol, size)}</span>`;
}
const group = (header, body, footer = '') =>
  `<section class="group">${header ? `<div class="gh">${header}</div>` : ''}<div class="card">${body}</div>${footer ? `<div class="gf">${footer}</div>` : ''}</section>`;
const topbar = ({ left = '', title = '', right = '' }) => `<header class="topbar"><div class="l">${left}</div><div class="t">${title}</div><div class="r">${right}</div></header>`;
const backBtn = (label = 'Zurück', a = 'back') => `<button class="tb" data-a="${a}" aria-label="${esc(label)}">${icon('chevron-left')}<span>${esc(label)}</span></button>`;
const iconBtn = (name, a, label, data = '') => `<button class="tb" data-a="${a}" ${data} aria-label="${esc(label)}">${icon(name)}</button>`;
const textBtn = (label, a, strong = false, data = '', disabled = false) => `<button class="tb ${strong ? 'strong' : ''}" data-a="${a}" ${data} ${disabled ? 'disabled' : ''}>${esc(label)}</button>`;
const lab = (k, v) => `<div class="row"><div class="lab"><span>${k}</span><span class="num">${v}</span></div></div>`;
const seg = (options, current, a) => `<div class="seg" role="tablist">${options.map(([v, l]) => `<button role="tab" aria-selected="${v === current}" class="${v === current ? 'on' : ''}" data-a="${a}" data-v="${esc(v)}">${esc(l)}</button>`).join('')}</div>`;
function stepper({ value, label, a, data, min, max, unit = '' }) {
  return `<div class="stepper"><button class="sb" data-a="${a}" data-d="-1" ${data} ${value <= min ? 'disabled' : ''} aria-label="${esc(label)} verringern">${icon('minus')}</button>
    <span class="sv">${esc(value)}${unit ? ' ' + unit : ''}</span>
    <button class="sb" data-a="${a}" data-d="1" ${data} ${value >= max ? 'disabled' : ''} aria-label="${esc(label)} erhöhen">${icon('plus')}</button></div>`;
}
function weightStepper(weight, a, data, f) {
  return `<div class="stepper"><button class="sb" data-a="${a}" data-d="-1" ${data} aria-label="Gewicht verringern">${icon('minus')}</button>
    <input class="sv" inputmode="decimal" value="${esc(nf2.format(weight))}" data-f="${f}" ${data} aria-label="Gewicht in kg"><span class="sec">kg</span>
    <button class="sb" data-a="${a}" data-d="1" ${data} aria-label="Gewicht erhöhen">${icon('plus')}</button></div>`;
}
/// Minutenfeld zum Hineintippen (Cardio); steht zwischen Minus und Plus.
const minutesOf = (sec) => Math.max(1, Math.floor(sec / 60));
const minutesField = (sec, f, data) => `<label class="kgin min"><input inputmode="numeric" value="${minutesOf(sec)}" data-f="${f}" ${data} aria-label="Minuten"><span class="sec">min</span></label>`;
/// Eingetippte Minuten übernehmen (1 bis 240); leere oder ungültige Eingaben ändern nichts.
function typedMinutes(el, target) {
  const n = Math.round(parseNum(el.value));
  if (n >= 1) target.duration = Math.min(240, n) * 60;
  save();
  el.value = minutesOf(target.duration);
}
function toggle(checked, f, label) {
  return `<label class="toggle"><input type="checkbox" role="switch" ${checked ? 'checked' : ''} data-f="${f}" aria-label="${esc(label)}"><span></span></label>`;
}
function progressBar(value, total, done = false) {
  const p = total > 0 ? Math.min(100, (value / total) * 100) : 0;
  return `<div class="progress ${done ? 'done' : ''}"><i style="width:${p}%"></i></div>`;
}
const empty = (ic, title, text, btn = '') => `<div class="empty">${icon(ic)}<b>${esc(title)}</b><div>${esc(text)}</div>${btn}</div>`;

// ---------------------------------------------------------------- Diagramme (SVG)
function lineChart(points, { height = 220, unit = '', area = false, dots = true, dateLabels = true, yPad = null } = {}) {
  const W = 360, H = Math.round(height * 0.75), L = 34, R = 8, T = 14, B = dateLabels ? 22 : 8;
  if (!points.length) return '';
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
  let x0 = Math.min(...xs), x1 = Math.max(...xs); if (x0 === x1) { x0 -= DAY; x1 += DAY; }
  let y0 = Math.min(...ys), y1 = Math.max(...ys);
  if (yPad != null) { y0 -= yPad; y1 += yPad; } else { const pad = (y1 - y0) * 0.15 || Math.max(1, Math.abs(y1) * 0.1); y0 = Math.max(0, y0 - pad); y1 += pad; }
  const X = (x) => L + ((x - x0) / (x1 - x0)) * (W - L - R), Y = (y) => T + (1 - (y - y0) / (y1 - y0)) * (H - T - B);
  const pts = points.map((p) => [X(p.x), Y(p.y)]);
  const path = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  let grid = '';
  for (let i = 0; i <= 3; i++) {
    const v = y0 + ((y1 - y0) * i) / 3, y = Y(v);
    grid += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y}" y2="${y}"/><text x="${L - 6}" y="${y + 4}" text-anchor="end">${nf1.format(v)}</text>`;
  }
  if (dateLabels) for (let i = 0; i < 4; i++) {
    const t = x0 + ((x1 - x0) * i) / 3;
    grid += `<text x="${X(t)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === 3 ? 'end' : 'middle'}">${dDM.format(t)}</text>`;
  }
  const areaPath = area ? `<path d="${path} L${pts[pts.length - 1][0]} ${H - B} L${pts[0][0]} ${H - B} Z" fill="rgba(255,149,0,0.12)"/>` : '';
  const dotEls = dots ? pts.map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="#ff9500"/>`).join('') : '';
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Verlauf ${esc(unit)}">${grid}${areaPath}<path d="${path}" fill="none" stroke="#ff9500" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>${dotEls}${unit ? `<text x="4" y="10">${esc(unit)}</text>` : ''}</svg>`;
}
/// Fortschritt einer Übung: jeder Trainingstag mit Datum, Abstände wie in echt, der 1. jedes Monats als Orientierung.
/// Bei längeren Zeiträumen seitlich wischbar.
function dayChart(points, unit) {
  // Mehrere Trainings am selben Tag: der beste Wert zählt.
  const byDay = new Map();
  for (const p of points) { const d = startOfDay(p.x); byDay.set(d, Math.max(p.y, byDay.get(d) ?? -Infinity)); }
  const days = [...byDay].map(([x, y]) => ({ x, y })), first = days[0].x, last = days[days.length - 1].x;
  const PAD = 24, MINW = 326, T = 48, AX = 172, total = coach.daysBetween(first, last);
  const px = total ? Math.max(8, (MINW - 2 * PAD) / total) : 0, W = Math.max(MINW, total * px + 2 * PAD);
  const ys = days.map((d) => d.y), y0 = Math.min(...ys), span = Math.max(...ys) - y0;
  const X = (d) => (total ? PAD + coach.daysBetween(first, d) * px : W / 2), Y = (y) => (span ? AX - 18 - ((y - y0) / span) * (AX - 18 - T) : (T + AX) / 2);
  let grid = `<line class="grid" x1="0" x2="${W}" y1="${AX}" y2="${AX}"/>`, labels = '';
  for (let m = startOfMonth(first); m <= last; m = startOfMonth(m, 1)) {
    if (m < first) continue;
    grid += `<line class="first" x1="${X(m)}" x2="${X(m)}" y1="18" y2="${AX}"/><text x="${X(m)}" y="12" text-anchor="middle">${dDM.format(m)}</text>`;
  }
  // Datumsangaben, die sich berühren würden, rutschen eine Zeile tiefer.
  const rows = [], placed = [];
  let lastShown = null;
  days.forEach((d, i) => {
    const x = X(d.x), y = Y(d.y), date = dDMnum.format(d.x), half = date.length * 3.1 + 2;
    let r = 0;
    while ((rows[r] ?? -Infinity) > x - half) r++;
    rows[r] = x + half;
    const ly = AX + 16 + r * 15;
    grid += `<line class="grid" x1="${x}" x2="${x}" y1="${y}" y2="${ly - 11}"/>`;
    labels += `<text class="day" x="${x}" y="${ly}" text-anchor="middle">${date}</text>`;
    // Zahl neben die Linie rücken; passt sie über dem Punkt nicht, darunter oder höher.
    const v = nf1.format(d.y), w = v.length * 3.5 + 1, next = days[i + 1], prev = days[i - 1];
    const cx = x + (next && next.y > d.y ? -5 : prev && prev.y > d.y ? 5 : 0);
    const free = (ty) => !placed.some((q) => Math.abs(q.x - cx) < q.w + w && Math.abs(q.y - ty) < 13);
    const same = lastShown && lastShown.v === v && !free(y - 10);
    const ty = same ? null : [y - 10, y + 19, y - 24, y + 33].find((c) => c > 26 && c < AX - 2 && free(c));
    if (ty != null) { placed.push({ x: cx, y: ty, w }); lastShown = { v }; labels += `<text class="val" x="${cx}" y="${ty}" text-anchor="middle">${v}</text>`; }
  });
  const H = AX + 8 + rows.length * 15;
  const path = days.map((d, i) => `${i ? 'L' : 'M'}${X(d.x).toFixed(1)} ${Y(d.y).toFixed(1)}`).join(' ');
  const dots = days.map((d) => `<circle cx="${X(d.x)}" cy="${Y(d.y)}" r="4" fill="#ff9500"/>`).join('');
  const label = `Verlauf in ${unit}: ` + days.map((d) => `${dShort.format(d.x)} ${nf1.format(d.y)}`).join(', ');
  return `<div class="small sec">${esc(unit)}</div><div class="daychart" data-scroll-end tabindex="0"><svg class="chart" viewBox="0 0 ${W} ${H}" style="${W > MINW ? `width:${W}px` : ''}" role="img" aria-label="${esc(label)}">${grid}<path d="${path}" fill="none" stroke="#ff9500" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>${labels}${dots}</svg></div>`;
}
function sparkline(values) {
  if (values.length < 2) return '';
  const W = 60, H = 28, mn = Math.min(...values), mx = Math.max(...values), span = mx - mn || 1;
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${(i / (values.length - 1)) * (W - 4) + 2} ${H - 3 - ((v - mn) / span) * (H - 6)}`).join(' ');
  return `<svg width="${W}" height="${H}" aria-hidden="true"><path d="${d}" fill="none" stroke="#ff9500" stroke-width="2" stroke-linejoin="round"/></svg>`;
}

// ---------------------------------------------------------------- Reiter: Pläne
function viewPlans() {
  const plans = [...S.plans].sort((a, b) => a.createdAt - b.createdAt);
  const body = plans.length ? group('', plans.map((p) => {
    const items = sortedItems(p).slice(0, 5);
    const last = planLastTrained(S, p);
    return `<div class="row">
      <button class="grow tap" style="text-align:left;display:grid;gap:8px;padding:4px 0" data-a="open-plan" data-id="${p.id}">
        <b style="font-weight:600">${esc(p.name)}</b>
        ${items.length ? `<span class="stack">${items.map((i) => thumb(ex(i.exerciseId), 32)).join('')}</span>` : ''}
        <span class="small sec">${p.items.length} ${plural(p.items.length, 'Übung', 'Übungen')}${last ? ` · Zuletzt ${relative(last)}` : ''}</span>
      </button>
      ${iconBtn('ellipsis', 'plan-menu', 'Plan-Optionen', `data-id="${p.id}"`)}
    </div>`;
  }).join('')) : empty('clipboard-list', 'Noch keine Trainingspläne', 'Erstelle deinen ersten Plan und füge Übungen hinzu.', `<button class="btn" style="width:auto;padding:0 20px" data-a="new-plan">Plan erstellen</button>`);
  return topbar({ right: iconBtn('plus', 'new-plan', 'Neuer Plan') }) + `<h1 class="bigtitle">Trainingspläne</h1>` + body;
}

const GRIP = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 8h16M4 12h16M4 16h16"/></svg>';
function viewPlan(v) {
  const p = plan(v.id);
  if (!p) { ui.stacks.plans = [{ v: 'plans' }]; return viewPlans(); }
  const items = sortedItems(p);
  const rows = items.map((it) => {
    const e = ex(it.exerciseId), name = esc(e?.name || 'Übung');
    return `<div class="swipe" data-item="${it.id}"><button class="swdel" data-a="item-remove" data-id="${it.id}" aria-label="${name} aus dem Plan löschen">Löschen</button>
      <div class="row thumbrow"><button class="grow tap" style="display:flex;align-items:center;gap:12px;text-align:left" data-a="open-item" data-id="${it.id}">
      ${thumb(e, 44)}<span class="grow"><span style="font-weight:500">${name}</span><div class="sub num">${esc(itemSummary(it))}</div></span></button>
      <button class="grip" aria-label="${name} verschieben, mit den Pfeiltasten oder durch Ziehen">${GRIP}</button></div></div>`;
  }).join('');
  return topbar({
    left: backBtn('Pläne'), title: esc(p.name),
    right: iconBtn('plus', 'add-to-plan', 'Übung hinzufügen') + iconBtn('ellipsis', 'plan-menu', 'Plan-Optionen', `data-id="${p.id}" data-detail="1"`),
  }) + `<div style="padding:12px 16px 22px;display:grid;gap:10px"><button class="btn" data-a="start" data-id="${p.id}" ${items.length ? '' : 'disabled'}>${icon('play')} Training starten</button>
      <button class="btn soft" data-a="backfill" data-id="${p.id}" ${items.length ? '' : 'disabled'}>${icon('history')} Training nachtragen</button></div>`
    + group('Übungen', (items.length ? '' : `<button class="row link" data-a="add-to-plan">${icon('circle-plus')} Übungen hinzufügen</button>`) + rows,
      items.length ? 'Antippen: Werte ändern. An den drei Strichen ziehen: verschieben. Nach links wischen: löschen.' : '');
}

function viewPlanItem(v) {
  const p = plan(v.planId), it = p?.items.find((i) => i.id === v.itemId);
  if (!it) { pop(); return ''; }
  const e = ex(it.exerciseId) || {};
  const d = `data-id="${it.id}" data-plan="${p.id}"`;
  let amount;
  if (isClimb(e)) amount = '';
  else if (isCardio(e)) amount = `<div class="row"><span class="grow">Minuten</span><div class="stepper"><button class="sb" data-a="item-step" ${d} data-k="min" data-d="-1" aria-label="Minuten verringern">${icon('minus')}</button>${minutesField(it.duration, 'item-min', d)}<button class="sb" data-a="item-step" ${d} data-k="min" data-d="1" aria-label="Minuten erhöhen">${icon('plus')}</button></div></div>`;
  else if (e.isTimed && e.usesMinutes) amount = `<div class="row"><span class="grow">Minuten</span>${stepper({ value: Math.max(1, Math.floor(it.duration / 60)), label: 'Minuten', a: 'item-step', data: d + ' data-k="min"', min: 1, max: 240, unit: 'min' })}</div>`;
  else if (e.isTimed) amount = `<div class="row"><span class="grow">Sekunden</span>${stepper({ value: it.duration, label: 'Sekunden', a: 'item-step', data: d + ' data-k="sec"', min: 5, max: 600, unit: 's' })}</div>`;
  else amount = `<div class="row"><span class="grow">Wiederholungen</span>${stepper({ value: it.reps, label: 'Wiederholungen', a: 'item-step', data: d + ' data-k="reps"', min: 1, max: 100 })}</div>`;
  return topbar({ left: backBtn(p.name), title: 'Übung bearbeiten' })
    + `<div class="group"><div class="card"><div class="row">${thumb(e, 64)}<div><div style="font-size:20px;font-weight:600">${esc(e.name || 'Übung')}</div><div class="sec">${esc([e.muscleGroup, e.category, e.isUnilateral ? 'pro Seite' : ''].filter(Boolean).join(' · '))}</div></div></div></div></div>`
    + (e.usesWeight ? group('Gewicht', `<div class="row center">${weightStepper(it.weight, 'item-weight', d, 'item-weight')}</div>`) : '')
    + (isClimb(e) ? group('', `<div class="row sec">Beim Klettern hakst du nur ab. Den höchsten Schwierigkeitsgrad kannst du im Training eintragen.</div>`) : group(isCardio(e) ? 'Dauer' : e.isTimed ? (e.usesMinutes ? 'Sätze & Dauer' : 'Sätze & Haltedauer') : 'Sätze & Wiederholungen',
      (isCardio(e) ? '' : `<div class="row"><span class="grow">Sätze</span>${stepper({ value: it.sets, label: 'Sätze', a: 'item-step', data: d + ' data-k="sets"', min: 1, max: 20 })}</div>`) + amount))
    + (e.id ? group('', `<button class="row" data-a="open-exercise" data-id="${e.id}"><span class="grow">Ausführung & Fortschritt</span><span class="chev">${icon('chevron-right')}</span></button>`) : '');
}

// ---------------------------------------------------------------- Reiter: Übungen
function exerciseRow(e, a = 'open-exercise') {
  const fe = finishedEntries(S, e.id);
  const last = fe[fe.length - 1];
  return `<button class="row thumbrow" data-a="${a}" data-id="${e.id}">${thumb(e, 44)}<span class="grow"><span>${esc(e.name)}</span><div class="sub">${esc([e.muscleGroup, e.isUnilateral ? 'pro Seite' : ''].filter(Boolean).join(' · '))}${last ? ' · Zuletzt ' + esc(targetText(last)) : ''}</div></span><span class="chev">${icon('chevron-right')}</span></button>`;
}
function searchBox(id = 'q') {
  return `<label class="search">${icon('search')}<input id="${id}" type="search" placeholder="Übung suchen" value="${esc(ui.search)}" data-f="search" autocomplete="off" enterkeyhint="search"></label>`;
}
function viewExercises() {
  const list = filterExercises(ui.search);
  const groups = groupedByMuscle(list);
  const body = list.length ? groups.map((g) => group(esc(g.name), g.items.map((e) => exerciseRow(e)).join(''))).join('')
    : ui.search ? empty('search', 'Keine Ergebnisse', `Keine Übung passt zu „${ui.search}“.`) : empty('dumbbell', 'Keine Übungen', 'Tippe auf +, um eine Übung anzulegen.');
  return topbar({ right: iconBtn('plus', 'new-exercise', 'Neue Übung') }) + `<h1 class="bigtitle">Übungen</h1>` + searchBox() + `<div id="exlist">${body}</div>`;
}

function guideSections(g) {
  return group('Ausgangsposition', `<div class="row">${esc(g.setup)}</div>`)
    + group('Ausführung', g.steps.map((s, i) => `<div class="row steps"><span class="n">${i + 1}</span><span class="grow">${esc(s)}</span></div>`).join(''))
    + group('Darauf achten', g.focus.map((s) => `<div class="row"><span class="green">${icon('circle-check')}</span><span class="grow">${esc(s)}</span></div>`).join(''))
    + group('Typische Fehler', g.mistakes.map((s) => `<div class="row"><span class="red">${icon('circle-x')}</span><span class="grow">${esc(s)}</span></div>`).join(''),
      (g.hint ? esc(g.hint) + '<br><br>' : '') + 'Bei Schmerzen abbrechen und mit deiner Physiotherapeutin bzw. deinem Physiotherapeuten absprechen.');
}
const animCard = (key) => `<div class="animcard"><canvas class="anim" data-anim="${esc(key)}" aria-hidden="true"></canvas></div>`;

function mainLabel(e) {
  if (e.usesWeight) return ['Gewicht', 'kg'];
  if (e.isTimed) return e.usesMinutes ? ['Dauer', 'min'] : ['Haltedauer', 's'];
  return ['Wiederholungen', 'Wdh.'];
}
function mainValue(e, p) {
  if (e.usesWeight) return p.weight;
  if (e.isTimed) return e.usesMinutes ? p.duration / 60 : p.duration;
  return p.reps;
}
function viewExercise(v, inSheet = false) {
  const e = ex(v.id);
  if (!e) { if (!inSheet) pop(); return ''; }
  const g = guideOf(e);
  const head = g && !e.image ? animCard(e.guideKey) : `<div style="display:flex;justify-content:center;padding:0 0 16px">${thumb(e, 160)}</div>`;
  const meta = [e.muscleGroup, e.category, e.isUnilateral ? 'pro Seite' : '', e.isTimed ? 'zeitbasiert' : '', !e.usesWeight && !isClimb(e) ? 'ohne Gewicht' : ''].filter(Boolean).map(esc).join(' · ');
  let body = '';
  if (isClimb(e)) {
    const list = finishedEntries(S, e.id).reverse(), last = list.find((en) => en.best.grade);
    if (e.notes) body += group('Meine Notizen', `<div class="row" style="white-space:pre-wrap">${esc(e.notes)}</div>`);
    if (!list.length) body += group('', empty('trending-up', 'Noch keine Daten', 'Sobald du Klettern in einem Training abhakst, siehst du es hier.'));
    else body += `<div class="tiles"><div class="tile"><div class="k">${icon('calendar')} Klettertage</div><div class="v num t-blue">${new Set(list.map((en) => startOfDay(en.date))).size}</div></div>
        <div class="tile"><div class="k">${icon('trending-up')} Zuletzt</div><div class="v num accent">${last ? esc(last.best.grade) : '–'}</div></div></div>`
      + group('Verlauf', list.map((en) => `<div class="row"><span class="grow">${dShort.format(en.date)}</span><span class="sec">${esc(gradeText(en.best))}</span></div>`).join(''), 'Rechts steht der höchste geschaffte Schwierigkeitsgrad (UIAA).');
  } else if (ui.detailTab === 'guide') {
    if (g) body += guideSections(g);
    if (e.notes) body += group('Meine Notizen', `<div class="row" style="white-space:pre-wrap">${esc(e.notes)}</div>`);
    if (!g && !e.notes) body += group('', `<div class="row sec">Für eigene Übungen kannst du unter „Bearbeiten“ Notizen zur Ausführung hinterlegen.</div>`);
  } else {
    const pts = finishedEntries(S, e.id).map((en) => ({ date: en.date, weight: en.best.weight, reps: en.best.reps, duration: en.best.duration, sets: completedSets(en), en,
      volume: en.sets.filter((x) => x.done).reduce((a, x) => a + x.weight * x.reps, 0) }));
    if (!pts.length) body += group('', empty('trending-up', 'Noch keine Daten', 'Sobald du diese Übung in einem Training abhakst, siehst du hier deinen Fortschritt.'));
    else {
      const [lname, unit] = mainLabel(e);
      const fmt = (x) => nf1.format(x) + ' ' + unit;
      const mv = pts.map((p) => mainValue(e, p));
      const diff = mv[mv.length - 1] - mv[0];
      body += `<div class="tiles three">
        <div class="tile"><div class="k">${icon('trophy')} Bestwert</div><div class="v num accent">${fmt(Math.max(...mv))}</div></div>
        <div class="tile"><div class="k">${icon('trending-up')} Steigerung</div><div class="v num green">${(diff >= 0 ? '+' : '−') + fmt(Math.abs(diff))}</div></div>
        <div class="tile"><div class="k">${icon('calendar')} Trainings</div><div class="v num t-blue">${pts.length}</div></div></div>`;
      const volume = ui.metric === 'volume';
      const val = (p) => (volume ? p.volume : mainValue(e, p));
      body += group('Fortschritt', (e.usesWeight && !e.isTimed ? `<div class="row">${seg([['main', 'Gewicht'], ['volume', 'Volumen']], ui.metric, 'metric')}</div>` : '')
        + `<div class="row"><div class="grow">${dayChart(pts.map((p) => ({ x: p.date, y: val(p) })), volume ? 'kg × Wdh.' : unit)}</div></div>`,
        (volume ? 'Volumen = Summe aus Gewicht × Wiederholungen aller erledigten Sätze.' : isCardio(e) ? 'Minuten pro Training.' : `${lname} im besten Satz pro Training.`) + (coach.daysBetween(pts[0].date, pts[pts.length - 1].date) > 34 ? ' Wische im Diagramm nach rechts für ältere Trainings.' : ''));
      body += group('Verlauf', [...pts].reverse().map((p) => `<div class="row"><span class="grow">${dShort.format(p.date)}${p.en.isCardio ? '' : `<div class="sub">${p.sets} ${plural(p.sets, 'Satz', 'Sätze')}: ${esc(p.en.sets.filter((x) => x.done).map((x) => shortSet(p.en, x)).join(' · '))}</div>`}</span><span class="sec num"${p.en.isCardio ? '' : ' title="Bester Satz"'}>${esc(setText(p.en, p.en.best))}</span></div>`).join(''),
        isCardio(e) ? '' : 'Rechts steht jeweils der beste Satz.');
    }
  }
  const bar = inSheet ? '' : topbar({ left: backBtn(), title: esc(e.name), right: textBtn('Bearbeiten', 'edit-exercise', false, `data-id="${e.id}"`) });
  return bar + `<div style="height:12px"></div>` + head
    + `<div class="group" style="margin-bottom:8px">${isClimb(e) ? '' : seg([['guide', 'Ausführung'], ['progress', 'Fortschritt']], ui.detailTab, 'detail-tab')}<div class="gf">${meta}</div></div><div style="height:14px"></div>` + body;
}

// ---------------------------------------------------------------- Reiter: Coach
function levelCard(points) {
  const l = coach.levelFor(points);
  return `<div class="level"><div class="top"><div><div class="lb">Level ${l.number}</div><div class="big">${esc(l.name)}</div></div>
    <div style="text-align:right"><div class="big num">${points}</div><div class="lb">Punkte</div></div></div>
    <div class="progress"><i style="width:${l.progress * 100}%"></i></div>
    <div class="small">${l.nextPoints != null ? `Noch ${l.nextPoints - points} Punkte bis Level ${l.number + 1}` : 'Höchstes Level erreicht!'}</div></div>`;
}
function goalRing(done, goal) {
  const p = goal === 0 ? 0 : Math.min(1, done / goal), c = 2 * Math.PI * 28;
  const inner = goal === 0 ? `<span class="sec">${icon('target')}</span>` : p >= 1 ? `<span class="green">${icon('check')}</span>` : `${done}/${goal}`;
  return `<div class="ring" role="img" aria-label="${done} von ${goal} Trainings diese Woche"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="28" fill="none" stroke="var(--fill)" stroke-width="8"/>
    <circle cx="32" cy="32" r="28" fill="none" stroke="${p >= 1 ? 'var(--green)' : '#ff9500'}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${c * p} ${c}"/></svg>${inner}</div>`;
}
function viewCoach() {
  const r = coach.report(S);
  const goalDone = r.planGoals.reduce((a, g) => a + Math.min(g.done, g.target), 0);
  const goalTotal = r.planGoals.reduce((a, g) => a + g.target, 0);
  const plans = [...S.plans].sort((a, b) => a.createdAt - b.createdAt);
  const goalRows = plans.map((p) => {
    const done = r.planGoals.find((g) => g.plan.id === p.id)?.done || 0;
    const met = p.weeklyTarget > 0 && done >= p.weeklyTarget;
    return `<div class="row"><span class="grow">${esc(p.name)}<div class="sub ${met ? 'green' : ''}">${p.weeklyTarget === 0 ? 'Kein Ziel' : `${done} von ${p.weeklyTarget}× diese Woche`}</div></span>
      ${stepper({ value: p.weeklyTarget, label: 'Wochenziel', a: 'goal-step', data: `data-id="${p.id}"`, min: 0, max: 7, unit: p.weeklyTarget ? '×' : '' })}</div>`;
  }).join('');
  const msgs = r.messages.map((m) => {
    const inner = `<span class="mi t-${m.tint}">${icon(m.icon)}</span><span class="grow"><b style="font-size:15px">${esc(m.title)}</b><div class="sub" style="font-size:15px">${esc(m.text)}</div></span>`;
    if (m.exerciseId) return `<button class="row msgrow" data-a="open-exercise" data-id="${m.exerciseId}">${inner}<span class="chev">${icon('chevron-right')}</span></button>`;
    if (m.planId) return `<button class="row msgrow" data-a="open-plan-coach" data-id="${m.planId}">${inner}<span class="chev">${icon('chevron-right')}</span></button>`;
    return `<div class="row msgrow">${inner}</div>`;
  }).join('');
  const badges = `<div class="badges">${r.badges.map((b) => `<div class="badge ${b.achieved ? '' : 'off'}" title="${esc(b.detail)}"><span class="bi">${icon(b.icon)}</span>${esc(b.title)}</div>`).join('')}</div>`;
  let lastPts = '';
  if (r.scores.length) {
    // Alle Trainings mit ihren Punkten, antippbar; zuerst nur die letzten 8.
    const all = [...r.scores].reverse(), shown = ui.allScores ? all : all.slice(0, 8);
    lastPts = group('Letzte Trainings und Punkte', shown.map((p) => {
      const s = session(p.id);
      return `<button class="row" data-a="open-session" data-id="${p.id}"><span class="grow"><span style="font-weight:500">${esc(trainName(s))}</span><div class="sub">${dTime.format(p.date)}</div><div class="sub">${s.noDuration || isClimbSession(s) ? '' : sessionDuration(s) + ' · '}${esc(amountText(s, { doneOnly: true }))}${p.records.length ? ` · ${p.records.length} ${plural(p.records.length, 'Bestwert', 'Bestwerte')}` : ''}</div></span><b class="green num">+${p.total}</b><span class="chev">${icon('chevron-right')}</span></button>`;
    }).join('')
      + (all.length > 8 ? `<button class="row link" data-a="all-scores">${ui.allScores ? 'Weniger anzeigen' : `Alle ${all.length} Trainings anzeigen`}</button>` : '')
      + (r.aboveUsualWeekStarts.length ? lab('Wochen mit mehr Übungen als sonst', `${r.aboveUsualWeekStarts.length}× · +${r.weekBonusPoints}`) : ''));
  }
  return topbar({ right: iconBtn('info', 'rules', 'So gibt es Punkte') }) + `<h1 class="bigtitle">Coach</h1>` + levelCard(r.totalPoints)
    + group('Wochenziel', `<div class="row">${goalRing(goalDone, goalTotal)}<span class="grow"><b>${goalTotal === 0 ? 'Noch kein Ziel festgelegt' : `${goalDone} von ${goalTotal} Trainings`}</b>
      <div class="${r.streak > 0 ? 'accent' : 'sec'}" style="font-size:15px">${icon('flame')} ${r.streak === 1 ? '1 Woche in Folge' : `${r.streak} Wochen in Folge`}</div></span></div>` + goalRows)
    + group('Dein Coach sagt', msgs)
    + group(`Erfolge · ${r.badges.filter((b) => b.achieved).length}/${r.badges.length}`, badges)
    + lastPts;
}

// ---------------------------------------------------------------- Reiter: Statistik
function periodCounts(kind, n) {
  const fin = statSessions(), out = [];
  for (let o = n - 1; o >= 0; o--) {
    let start, end;
    if (kind === 'week') { start = coach.addWeeks(startOfWeek(Date.now()), -o); end = coach.addWeeks(start, 1); }
    else { const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); d.setMonth(d.getMonth() - o); start = d.getTime(); d.setMonth(d.getMonth() + 1); end = d.getTime(); }
    out.push({ start, count: fin.filter((s) => s.startDate >= start && s.startDate < end).length });
  }
  return out;
}
function rangeStart(r) {
  const d = new Date();
  if (r === '1M') d.setMonth(d.getMonth() - 1); else if (r === '3M') d.setMonth(d.getMonth() - 3);
  else if (r === '6M') d.setMonth(d.getMonth() - 6); else if (r === '1J') d.setFullYear(d.getFullYear() - 1); else return null;
  return d.getTime();
}
function bodyWeightSection() {
  const entries = [...S.bodyWeights].sort((a, b) => a.date - b.date);
  let inner = '';
  if (entries.length) {
    const latest = entries[entries.length - 1];
    const rs = rangeStart(ui.weightRange);
    const visible = rs == null ? entries : entries.filter((e) => e.date >= rs);
    let change = '–';
    if (visible.length > 1) { const d = latest.weight - visible[0].weight; change = (d > 0 ? '+' : d < 0 ? '−' : '±') + kg(Math.abs(d)); }
    const ws = visible.map((e) => e.weight);
    inner += `<div class="row" style="align-items:flex-end"><span class="grow"><span class="small sec">Aktuell</span><div class="num" style="font-size:34px;font-weight:700">${kg(latest.weight)}</div><span class="small sec">${dShort.format(latest.date)}</span></span>
      <span style="text-align:right"><span class="small sec">Veränderung (${ui.weightRange})</span><div class="num" style="font-size:20px;font-weight:600">${change}</div></span></div>`
      + `<div class="row">${seg([['1M', '1M'], ['3M', '3M'], ['6M', '6M'], ['1J', '1J'], ['Alle', 'Alle']], ui.weightRange, 'weight-range')}</div>`
      + `<div class="row">${visible.length ? lineChart(visible.map((e) => ({ x: e.date, y: e.weight })), { area: true, unit: 'kg', dots: visible.length <= 40, yPad: 1 }) : '<div class="sec" style="width:100%;text-align:center;padding:40px 0">Keine Einträge in diesem Zeitraum.</div>'}</div>`
      + `<button class="row" data-a="open-weights"><div class="lab"><span>Alle Einträge</span><span>${entries.length}</span></div><span class="chev">${icon('chevron-right')}</span></button>`;
  } else inner += `<div class="row sec">Trage regelmäßig dein Gewicht ein, um hier den Verlauf zu sehen.</div>`;
  inner += `<button class="row link" data-a="add-weight">${icon('circle-plus')} Gewicht eintragen</button>`;
  return group('Körpergewicht', inner);
}
// addDays, startOfMonth: rechnen mit Kalendertagen, damit die Zeitumstellung nicht stört.
const addDays = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };
const startOfMonth = (t, n = 0) => { const d = new Date(startOfDay(t)); d.setDate(1); d.setMonth(d.getMonth() + n); return d.getTime(); };
/// Name des Trainings für die Statistik: der heutige Name des Plans, sonst der damals gespeicherte.
const trainName = (s) => (plan(s.planId) || S.plans.find((p) => p.name === s.planName))?.name || s.planName;
/// Feste Farben, von Sabrina so gewünscht; in dieser Reihenfolge stehen die Trainings auch in den Diagrammen.
const FIXED_COLORS = { 'training 1': '#f08c00', 'training 2': '#2f6fde', 'physio hüfte': '#0b9e8e', 'physio fuß': '#8e4ec6', cardio: '#e5487a', klettern: CLIMB_COLOR };
const FREE_COLORS = ['#8a6a4a', '#38a3d1', '#c8372d', '#6f7785'];
const colorKey = (name) => name.trim().toLocaleLowerCase('de').normalize('NFC');
/// Alle anderen Trainings bekommen beim ersten Mal eine freie Farbe, die mit den Daten gespeichert wird.
function trainColor(name) {
  const fixed = FIXED_COLORS[colorKey(name)];
  if (fixed) return fixed;
  const map = (S.trainColors ||= {});
  if (!Object.hasOwn(map, name) || !FREE_COLORS.includes(map[name])) {
    const used = Object.entries(map).filter(([n]) => n !== name && !FIXED_COLORS[colorKey(n)]).map(([, c]) => c), count = (c) => used.filter((u) => u === c).length;
    map[name] = FREE_COLORS.reduce((a, c) => (count(c) < count(a) ? c : a));
    save();
  }
  return map[name];
}
/// Welche Trainings in der Statistik zählen: mindestens 5 gemachte Übungen, Cardio ab 30 Minuten, kein „Freies Training“.
/// Klettern zählt immer, sobald es abgehakt ist, auch wenn das Training sonst nicht zählen würde; es erscheint dann als „Klettern“.
/// Ein freies Training nur aus Cardio-Übungen erscheint als „Cardio“.
const MIN_EXERCISES = 5, MIN_CARDIO_MINUTES = 30;
const doneEntries = (s) => s.entries.filter((e) => completedSets(e) > 0);
const onlyCardio = (s) => { const done = doneEntries(s); return done.length > 0 && done.every((e) => ex(e.exerciseId)?.category === 'Cardio'); };
const isFree = (s) => colorKey(trainName(s)) === 'freies training';
const climbed = (s) => s.entries.some((e) => e.isClimb && completedSets(e) > 0);
function statName(s) {
  if (climbed(s) && !countsWithoutClimbing(s)) return isClimbSession(s) && !isFree(s) ? trainName(s) : 'Klettern';
  return isFree(s) && onlyCardio(s) ? 'Cardio' : trainName(s);
}
/// Eingetragene Minuten der erledigten Sätze; ohne Zeitangabe die Dauer des Trainings.
function cardioMinutes(s) {
  const sec = doneEntries(s).filter((e) => e.isTimed).reduce((a, e) => a + e.sets.filter((x) => x.done).reduce((b, x) => b + x.duration, 0), 0);
  return sec > 0 ? sec / 60 : ((s.endDate || s.startDate) - s.startDate) / 60000;
}
function countsWithoutClimbing(s) {
  if (onlyCardio(s) || colorKey(trainName(s)).includes('cardio')) return doneEntries(s).length > 0 && cardioMinutes(s) >= MIN_CARDIO_MINUTES;
  return !isFree(s) && doneEntries(s).length >= MIN_EXERCISES;
}
const countsInStats = (s) => climbed(s) || countsWithoutClimbing(s);
const statSessions = () => finishedSessions().filter(countsInStats).sort((a, b) => b.startDate - a.startDate);
const statNav = (kind, title, isFirst, isLast) => {
  const b = (d, ic, label, off) => `<button class="tb" data-a="stat-nav" data-k="${kind}" data-d="${d}" aria-label="${label}" ${off ? 'disabled' : ''}>${icon(ic)}</button>`;
  return `<div class="tnav">${b(1, 'chevron-left', 'Zurück blättern', isFirst)}<b class="grow" aria-live="polite">${title}</b>${b(-1, 'chevron-right', 'Weiter blättern', isLast)}</div>`;
};
const legend = (names) => (names.length ? `<div class="leg">${names.map((n) => `<span><i style="background:${trainColor(n)}"></i>${esc(n)}</span>`).join('')}</div>` : '');
/// Legende zum Antippen: zeigt im Diagramm nur dieses Training, nochmal antippen zeigt wieder alle.
function filterLegend(kind, names) {
  const only = ui.statOnly[kind], list = only && !names.includes(only) ? [...names, only] : names;
  return list.length ? `<div class="leg pick${only ? ' has' : ''}">${list.map((n) => `<button data-a="stat-only" data-k="${kind}" data-n="${esc(n)}" aria-pressed="${n === only}" class="${n === only ? 'on' : ''}"><i style="background:${trainColor(n)}"></i>${esc(n)}</button>`).join('')}</div>` : '';
}
/// Achse und Rahmen für die Säulendiagramme.
function columnFrame(max, step, label, draw) {
  const W = 326, H = 170, L = 22, B = 22, T = 18, Y = (v) => T + (1 - v / max) * (H - T - B);
  let s = '';
  for (let v = 0; v <= max; v += step) s += `<line class="grid" x1="${L}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L - 7}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${s}${draw({ W, H, L, T, Y })}</svg>`;
}
const axis = (n) => { const step = n <= 6 ? 1 : n <= 12 ? 2 : n <= 30 ? 5 : 10; return [Math.max(4, Math.ceil(n / step) * step), step]; };
const tally = (list, names) => names.map((n) => list.filter((s) => statName(s) === n).length);

/// Ein Monat, eine Säule pro Woche, ein Kasten pro Training.
function weekColumns(fin, order) {
  const off = ui.statOff.week, start = startOfMonth(Date.now(), -off), end = startOfMonth(start, 1);
  const inMonth = fin.filter((s) => s.startDate >= start && s.startDate < end), all = order.filter((n) => inMonth.some((s) => statName(s) === n));
  const only = ui.statOnly.week, names = only ? [only] : all;
  const weeks = [];
  for (let w = startOfWeek(start); w < end; w = coach.addWeeks(w, 1)) {
    const a = Math.max(w, start), b = Math.min(coach.addWeeks(w, 1), end), from = new Date(a).getDate(), to = new Date(addDays(b, -1)).getDate();
    weeks.push({ label: from === to ? `${from}.` : `${from}.–${to}.`, n: tally(inMonth.filter((s) => s.startDate >= a && s.startDate < b), names) });
  }
  const sum = (w) => w.n.reduce((a, b) => a + b, 0), [max, step] = axis(Math.max(...weeks.map(sum)));
  const text = `Trainings pro Woche, ${dMonthYear.format(start)}: ` + weeks.map((w) => `${w.label} ${sum(w)}`).join(', ');
  const chart = columnFrame(max, step, text, ({ W, H, L, Y }) => weeks.map((w, i) => {
    const bw = (W - L) / weeks.length, cw = Math.min(36, bw * 0.66), x = L + i * bw + (bw - cw) / 2;
    let y = 0, s = '';
    w.n.forEach((n, k) => { for (let q = 0; q < n; q++, y++) s += `<rect x="${x}" y="${Y(y + 1) + 1}" width="${cw}" height="${Y(y) - Y(y + 1) - 2}" rx="3" fill="${trainColor(names[k])}"/>`; });
    return s + (y ? `<text class="val" x="${x + cw / 2}" y="${Y(y) - 4}" text-anchor="middle">${y}</text>` : '') + `<text x="${x + cw / 2}" y="${H - 5}" text-anchor="middle">${w.label}</text>`;
  }).join(''));
  return group('Trainings pro Woche', `<div class="stat" data-swipe="week">${statNav('week', dMonthYear.format(start), !canMove('week', 1), !canMove('week', -1))}<div class="sw">${chart}${filterLegend('week', all)}</div></div>`);
}
/// Drei Monate, pro Monat eine Säule je Training.
function monthColumns(fin, order) {
  const off = ui.statOff.month, months = [2, 1, 0].map((i) => startOfMonth(Date.now(), -off * 3 - i)), start = months[0], end = startOfMonth(months[2], 1);
  const inRange = fin.filter((s) => s.startDate >= start && s.startDate < end), all = order.filter((n) => inRange.some((s) => statName(s) === n));
  const only = ui.statOnly.month, names = only ? [only] : all;
  const data = months.map((m) => tally(inRange.filter((s) => s.startDate >= m && s.startDate < startOfMonth(m, 1)), names));
  const sum = (n) => n.reduce((a, b) => a + b, 0), [max, step] = axis(Math.max(0, ...data.flat()));
  const sameYear = new Date(start).getFullYear() === new Date(months[2]).getFullYear();
  const title = sameYear ? `${dMonthLong.format(start)} – ${dMonthYear.format(months[2])}` : `${dMonthShort.format(start)} ${new Date(start).getFullYear()} – ${dMonthShort.format(months[2])} ${new Date(months[2]).getFullYear()}`;
  const text = 'Trainings pro Monat: ' + months.map((m, i) => `${dMonthYear.format(m)} ${sum(data[i])}` + (sum(data[i]) ? ` (${names.map((n, k) => `${n} ${data[i][k]}`).join(', ')})` : '')).join('; ');
  const chart = columnFrame(max, step, text, ({ W, H, L, T, Y }) => data.map((n, i) => {
    const bw = (W - L) / 3, cw = Math.min(only ? 30 : 17, (bw - 10) / Math.max(1, names.length)), x = L + i * bw + (bw - cw * names.length) / 2;
    return (i ? `<line class="grid" x1="${L + i * bw}" x2="${L + i * bw}" y1="${T}" y2="${Y(0)}"/>` : '')
      + n.map((c, k) => (c ? `<rect x="${x + k * cw + 0.5}" y="${Y(c)}" width="${cw - 1}" height="${Y(0) - Y(c)}" rx="2" fill="${trainColor(names[k])}"/><text class="val" x="${x + (k + 0.5) * cw}" y="${Y(c) - 4}" text-anchor="middle">${c}</text>` : '')).join('')
      + `<text x="${L + (i + 0.5) * bw}" y="${H - 5}" text-anchor="middle">${dMonthShort.format(months[i])}: ${sum(n)} gesamt</text>`;
  }).join(''));
  return group('Trainings pro Monat', `<div class="stat" data-swipe="month">${statNav('month', title, !canMove('month', 1), !canMove('month', -1))}<div class="sw">${chart}${filterLegend('month', all)}</div></div>`);
}
/// Monatskalender: schmaler Balken in der Farbe des Trainings, darunter die Trainings des angetippten Tages.
function calendarSection(fin, order) {
  const off = ui.statOff.cal, start = startOfMonth(Date.now(), -off), end = startOfMonth(start, 1), today = startOfDay(Date.now());
  const inMonth = fin.filter((s) => s.startDate >= start && s.startDate < end).reverse(), names = order.filter((n) => inMonth.some((s) => statName(s) === n));
  const on = (d) => inMonth.filter((s) => startOfDay(s.startDate) === d);
  const sel = ui.calDay ?? (inMonth.length ? startOfDay(inMonth[inMonth.length - 1].startDate) : null);
  let cells = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((d) => `<span class="wd">${d}</span>`).join('') + '<span></span>'.repeat(coach.daysBetween(startOfWeek(start), start));
  for (let d = start; d < end; d = addDays(d, 1)) {
    const list = on(d);
    cells += `<button class="cd${d === sel ? ' sel' : ''}${d === today ? ' today' : ''}" data-a="cal-day" data-d="${d}" ${d > today ? 'disabled' : ''} aria-pressed="${d === sel}" aria-label="${esc(dDayLong.format(d) + ': ' + (list.map(statName).join(', ') || 'kein Training'))}"><span class="num">${new Date(d).getDate()}</span><span class="cb">${list.slice(0, 3).map((s) => `<i style="background:${trainColor(statName(s))}"></i>`).join('')}</span></button>`;
  }
  const detail = sel == null ? '' : `<div class="cday"><div class="small sec">${dDayLong.format(sel)}</div>${on(sel).map((s) => `<button class="dayw" data-a="open-session" data-id="${s.id}"><i style="background:${trainColor(statName(s))}"></i><span class="grow"><b>${esc(statName(s))}</b><div class="small sec">${dHM.format(s.startDate)} Uhr${isClimbSession(s) ? ' · ' + esc(targetText(s.entries[0])) : onlyCardio(s) ? ' · ' + durationString(cardioMinutes(s) * 60000) : s.noDuration ? '' : ' · ' + sessionDuration(s)}</div></span><span class="chev">${icon('chevron-right')}</span></button>`).join('') || '<div class="sec none">Kein Training</div>'}</div>`;
  return group('Kalender', `<div class="stat" data-swipe="cal">${statNav('cal', dMonthYear.format(start), !canMove('cal', 1), !canMove('cal', -1))}<div class="sw"><div class="cal">${cells}</div>${legend(names)}${detail}</div></div>`);
}
/// Blättern geht mindestens ein Jahr zurück, bei älteren Trainings bis zum ersten. Weiter als bis heute geht es nicht.
function canMove(kind, d) {
  const off = ui.statOff[kind];
  if (d < 0) return off > 0;
  const fin = statSessions(), oldest = Math.min(startOfMonth(Date.now(), -11), fin.length ? startOfMonth(fin[fin.length - 1].startDate) : Infinity);
  return startOfMonth(Date.now(), kind === 'month' ? -off * 3 - 2 : -off) > oldest;
}
/// Zurück (+1) oder weiter (−1) blättern; der neue Zeitraum rutscht von der Seite herein.
function statMove(kind, d) {
  if (!canMove(kind, d)) return;
  ui.statOff[kind] += d;
  if (kind === 'cal') ui.calDay = null;
  render();
  document.querySelector(`[data-swipe="${kind}"] .sw`)?.classList.add(d > 0 ? 'from-left' : 'from-right');
}
/// Seitlich wischen: Die Ansicht folgt dem Finger. Senkrechtes Scrollen bleibt unberührt.
function bindSwipe(el) {
  const kind = el.dataset.swipe, sw = el.querySelector('.sw');
  let from = null, dx = 0, dir = null;
  const reset = () => { sw.style.transition = 'transform .2s'; sw.style.transform = ''; from = null; };
  const end = () => {
    if (!from) return;
    const d = dx > 0 ? 1 : -1, go = dir === 'x' && Math.abs(dx) > 40 && canMove(kind, d);
    if (go) { from = null; statMove(kind, d); } else reset();
  };
  el.addEventListener('touchstart', (ev) => {
    if (ev.touches.length !== 1) { if (from) reset(); return; }
    from = { x: ev.touches[0].clientX, y: ev.touches[0].clientY }; dx = 0; dir = null; sw.style.transition = 'none';
  }, { passive: true });
  // Nicht passiv: Sobald klar ist, dass seitlich gewischt wird, darf das iPhone nicht zusätzlich scrollen.
  el.addEventListener('touchmove', (ev) => {
    if (!from) return;
    const mx = ev.touches[0].clientX - from.x, my = ev.touches[0].clientY - from.y;
    if (!dir && Math.hypot(mx, my) > 6) dir = Math.abs(mx) > Math.abs(my) ? 'x' : 'y';
    if (dir !== 'x') return;
    if (ev.cancelable) ev.preventDefault();
    dx = mx;
    sw.style.transform = `translateX(${canMove(kind, dx > 0 ? 1 : -1) ? dx : dx / 5}px)`;
  }, { passive: false });
  el.addEventListener('touchend', end);
  el.addEventListener('touchcancel', end);
}
// ---------------------------------------------------------------- Plan: Übungen verschieben und löschen
function setItems(p, items) { items.forEach((it, k) => { it.order = k; }); p.items = items; save(); }
function moveItem(p, from, to) {
  const items = sortedItems(p);
  if (from === to || !items[from] || !items[to]) return false;
  items.splice(to, 0, items.splice(from, 1)[0]);
  setItems(p, items);
  return true;
}
const SWIPE_W = 96;          // Breite von „Löschen“
let openSwipe = null;        // Zeile, bei der „Löschen“ gerade zu sehen ist
function closeSwipe() {
  if (openSwipe) { openSwipe.classList.remove('open'); openSwipe.querySelector('.row').style.transform = ''; }
  openSwipe = null;
}
// Tippen irgendwo anders schließt „Löschen“ wieder.
document.addEventListener('pointerdown', (ev) => { if (openSwipe && !ev.target.closest('.swipe')) closeSwipe(); }, true);

/// Zeilen eines Plans: nach links wischen zeigt „Löschen“, am Griff ziehen verschiebt.
/// Senkrechtes Scrollen bleibt über touch-action (pan-y) beim Browser; nur der Griff scrollt nicht.
function bindPlanRows(list, p) {
  const rows = [...list.querySelectorAll('.swipe')];
  let g = null, quietUntil = 0;
  list.addEventListener('dragstart', (ev) => ev.preventDefault());
  // Nach einer Geste kein Antippen auslösen.
  list.addEventListener('click', (ev) => { if (ev.timeStamp < quietUntil) { quietUntil = 0; ev.preventDefault(); ev.stopPropagation(); } }, true);

  const startDrag = (el, ev) => {
    const box = rows.map((r) => ({ top: r.offsetTop, h: r.offsetHeight }));
    const i = rows.indexOf(el);
    g = { kind: 'drag', id: ev.pointerId, el, i, to: i, box, y: ev.clientY, startY: ev.clientY + window.scrollY, raf: 0 };
    el.classList.add('dragging'); list.classList.add('sorting');
    g.raf = requestAnimationFrame(autoScroll);
  };
  const place = () => {
    const { box, i, el } = g, last = box[box.length - 1];
    const dy = Math.max(box[0].top - box[i].top, Math.min(last.top + last.h - box[i].h - box[i].top, g.y + window.scrollY - g.startY));
    const t = box[i].top + dy, b = t + box[i].h;
    g.to = i;
    el.style.transform = `translateY(${dy}px)`;
    rows.forEach((r, j) => {
      if (j === i) return;
      const mid = box[j].top + box[j].h / 2;
      const shift = j > i && b > mid ? -1 : j < i && t < mid ? 1 : 0;
      g.to -= shift;
      r.style.transform = shift ? `translateY(${shift * box[i].h}px)` : '';
    });
  };
  // Am oberen oder unteren Rand scrollt die Liste mit.
  const autoScroll = () => {
    if (g?.kind !== 'drag') return;
    if (!list.isConnected) { g = null; return; }
    const hi = document.querySelector('.topbar').getBoundingClientRect().bottom + 30;
    const lo = (document.querySelector('.runbars') || document.querySelector('.tabbar')).getBoundingClientRect().top - 30;
    const d = g.y < hi ? g.y - hi : g.y > lo ? g.y - lo : 0;
    if (d) { window.scrollBy(0, Math.max(-12, Math.min(12, d / 4))); place(); }
    g.raf = requestAnimationFrame(autoScroll);
  };

  // Wischen: mit dem Finger über Touch-Ereignisse (wie in der Statistik; mit Pointer-Ereignissen bewegte sich auf dem iPhone nichts), sonst mit der Maus.
  const swipeStart = (el, x, y, id) => {
    const wasOpen = openSwipe === el, closing = !!openSwipe;
    if (closing && !wasOpen) closeSwipe();
    g = { kind: 'swipe', id, el, row: el.querySelector('.row'), x, y, base: wasOpen ? -SWIPE_W : 0, dx: 0, on: false, closing };
  };
  /// Liefert true, solange seitlich gewischt wird.
  const swipeMove = (cx, cy) => {
    const mx = cx - g.x, my = cy - g.y;
    if (!g.on) {
      if (Math.hypot(mx, my) <= 6) return false;
      if (Math.abs(mx) <= Math.abs(my)) { if (g.closing) closeSwipe(); g = null; return false; }
      g.on = true; g.el.classList.add('moving');
    }
    const x = Math.min(0, g.base + mx);
    g.dx = x < -SWIPE_W ? -SWIPE_W + (x + SWIPE_W) / 4 : x; // hinter „Löschen“ wird es zäh
    g.row.style.transform = `translateX(${g.dx}px)`;
    return true;
  };
  const swipeEnd = (ev, cancelled) => {
    const s = g; g = null;
    s.el.classList.remove('moving');
    if (s.on || s.closing) quietUntil = ev.timeStamp + 400;
    openSwipe = s.el;
    if (s.on && !cancelled && s.dx < -SWIPE_W / 3) {
      s.el.classList.add('open'); s.row.style.transform = `translateX(${-SWIPE_W}px)`;
    } else closeSwipe();
  };

  let delTouch = null; // Finger liegt auf „Löschen“
  list.addEventListener('touchstart', (ev) => {
    delTouch = null;
    if (g?.kind === 'drag') return;
    if (ev.touches.length !== 1) { if (g) swipeEnd(ev, true); return; }
    const t = ev.touches[0], el = ev.target.closest('.swipe'), del = ev.target.closest('.swdel');
    if (del) delTouch = { del, x: t.clientX, y: t.clientY };
    else if (el) swipeStart(el, t.clientX, t.clientY, 'touch');
  }, { passive: true });
  // Nicht passiv: Sobald klar ist, dass seitlich gewischt wird, darf das iPhone nicht zusätzlich scrollen.
  list.addEventListener('touchmove', (ev) => {
    const t = ev.touches[0];
    if (delTouch && Math.hypot(t.clientX - delTouch.x, t.clientY - delTouch.y) > 12) delTouch = null;
    if (g?.id === 'touch' && swipeMove(t.clientX, t.clientY) && ev.cancelable) ev.preventDefault();
  }, { passive: false });
  list.addEventListener('touchend', (ev) => {
    if (delTouch) { const { del } = delTouch; delTouch = null; quietUntil = 0; ev.preventDefault(); del.click(); }
    else if (g?.id === 'touch') swipeEnd(ev, false);
  });
  list.addEventListener('touchcancel', (ev) => { delTouch = null; if (g?.id === 'touch') swipeEnd(ev, true); });

  list.addEventListener('pointerdown', (ev) => {
    quietUntil = 0;
    if (g || !ev.isPrimary || ev.button || ev.target.closest('.swdel')) return;
    const el = ev.target.closest('.swipe');
    if (!el) return;
    if (ev.target.closest('.grip') && !openSwipe) { ev.preventDefault(); el.setPointerCapture(ev.pointerId); startDrag(el, ev); }
    else if (ev.pointerType !== 'touch') swipeStart(el, ev.clientX, ev.clientY, ev.pointerId);
  });
  list.addEventListener('pointermove', (ev) => {
    if (ev.pointerId !== g?.id) return;
    if (g.kind === 'drag') { g.y = ev.clientY; place(); return; }
    if (swipeMove(ev.clientX, ev.clientY) && !g.el.hasPointerCapture(ev.pointerId)) g.el.setPointerCapture(ev.pointerId);
  });
  const finish = (ev, cancelled) => {
    if (ev.pointerId !== g?.id) return;
    if (g.kind === 'swipe') { swipeEnd(ev, cancelled); return; }
    const s = g; g = null;
    cancelAnimationFrame(s.raf);
    if (!list.isConnected) return;
    if (cancelled || !moveItem(p, s.i, s.to)) {
      rows.forEach((r) => { r.style.transform = ''; });
      s.el.classList.remove('dragging'); list.classList.remove('sorting');
    } else render();
  };
  list.addEventListener('pointerup', (ev) => finish(ev, false));
  list.addEventListener('pointercancel', (ev) => finish(ev, true));
  // Ohne Touch: Griff auswählen, Pfeiltasten verschieben.
  list.addEventListener('keydown', (ev) => {
    const d = { ArrowUp: -1, ArrowDown: 1 }[ev.key];
    if (!d || !ev.target.closest('.grip')) return;
    ev.preventDefault();
    const i = rows.indexOf(ev.target.closest('.swipe'));
    if (moveItem(p, i, i + d)) { render(); document.querySelectorAll('.swipe .grip')[i + d]?.focus(); }
  });
}
function viewStats() {
  const fin = statSessions();
  const weekly = periodCounts('week', 12), monthly = periodCounts('month', 12);
  const avg = weekly.reduce((a, d) => a + d.count, 0) / weekly.length;
  const wkStart = startOfWeek(Date.now()), mStart = monthly[monthly.length - 1].start;
  // Reihenfolge in allen Diagrammen: erst die Trainings mit fester Farbe, dann die übrigen Pläne, dann ältere Namen.
  const rank = (n) => { const i = Object.keys(FIXED_COLORS).indexOf(colorKey(n)); return i < 0 ? 99 : i; };
  const order = [...new Set([...S.plans.map((p) => p.name), ...fin.map(statName).reverse()])].filter((n) => fin.some((s) => statName(s) === n)).sort((a, b) => rank(a) - rank(b));
  for (const k of ['week', 'month']) if (!order.includes(ui.statOnly[k])) ui.statOnly[k] = null;
  order.forEach(trainColor); // Farben in dieser Reihenfolge vergeben
  const trained = [...S.exercises].sort(byName).filter((e) => finishedEntries(S, e.id).length);
  return topbar({}) + `<h1 class="bigtitle">Statistik</h1>`
    + `<div class="tiles">
      <div class="tile"><div class="k">${icon('calendar')} Diese Woche</div><div class="v num accent">${fin.filter((s) => s.startDate >= wkStart).length}</div></div>
      <div class="tile"><div class="k">${icon('calendar-clock')} Dieser Monat</div><div class="v num accent">${fin.filter((s) => s.startDate >= mStart).length}</div></div>
      <div class="tile"><div class="k">${icon('trending-up')} Ø pro Woche</div><div class="v num accent">${nf1f.format(avg)}</div></div>
      <div class="tile"><div class="k">${icon('trophy')} Gesamt</div><div class="v num green">${fin.length}</div></div></div>`
    + bodyWeightSection()
    + calendarSection(fin, order) + weekColumns(fin, order) + monthColumns(fin, order)
    + `<div class="group statnote"><div class="gf">Gezählt werden Trainings mit mindestens ${MIN_EXERCISES} gemachten Übungen und Cardio ab ${MIN_CARDIO_MINUTES} Minuten und jedes Klettern, ohne „Freies Training“. Alle Trainings findest du im Coach.</div></div>`
    + group('Fortschritt pro Übung', trained.length ? trained.map((e) => {
      const fe = finishedEntries(S, e.id), last = fe[fe.length - 1];
      return `<button class="row thumbrow" data-a="open-exercise" data-id="${e.id}">${thumb(e, 40)}<span class="grow">${esc(e.name)}<div class="sub">Zuletzt ${esc(targetText(last))}</div></span>${sparkline(fe.slice(-10).map(coach.progressValue))}<span class="chev">${icon('chevron-right')}</span></button>`;
    }).join('') : `<div class="row sec">Schließe ein Training ab, um hier deinen Fortschritt zu sehen.</div>`)
    + group('Deine Daten', `<button class="row link" data-a="export">${icon('download')} Sicherung speichern</button><button class="row link" data-a="import">${icon('upload')} Sicherung laden</button>`,
      'Alle Daten liegen nur auf diesem Gerät. Speichere ab und zu eine Sicherung (z. B. in iCloud Drive), dann gehen sie auch bei einem neuen iPhone nicht verloren.')
    + `<input type="file" id="importfile" accept="application/json,.json" hidden>`;
}
function viewSession(v) {
  const s = session(v.id);
  if (!s) { pop(); return ''; }
  const am = sessionAmounts(s);
  const volume = s.entries.reduce((a, e) => a + (e.isTimed ? 0 : e.sets.filter((x) => x.done).reduce((b, x) => b + x.reps * x.weight, 0)), 0);
  return topbar({ left: backBtn(ui.tab === 'coach' ? 'Coach' : 'Statistik'), title: esc(s.planName), right: textBtn('Bearbeiten', 'edit-session', false, `data-id="${s.id}"`) + iconBtn('trash-2', 'delete-session', 'Training löschen', `data-id="${s.id}"`) })
    + `<div style="height:16px"></div>` + group('', lab('Datum', esc(dFull.format(s.startDate))) + (s.noDuration || isClimbSession(s) ? '' : lab('Dauer', sessionDuration(s))) + (am.setsTotal || !(am.secTotal || am.climbsTotal) ? lab('Sätze', `${am.sets} / ${am.setsTotal}`) + lab('Volumen', kg(volume)) : '') + (am.secTotal ? lab('Cardio', durationText(am.sec, true)) : '') + (am.grades.length ? lab('Höchster Grad', esc(am.grades.join(', '))) : ''))
    + group('Übungen', sortedEntries(s).map((e) => `<div class="row thumbrow">${thumb(ex(e.exerciseId) || { category: '' }, 40)}<span class="grow">${esc(e.exerciseName)}<div class="sub">${e.isCardio || e.isClimb ? (completedSets(e) ? esc(targetText(e)) : 'nicht gemacht') : `${completedSets(e)}/${e.sets.length} Sätze · bester ${esc(targetText(e))}`}</div>${completedSets(e) && !e.isCardio && !e.isClimb ? `<div class="sub num">${esc(e.sets.filter((x) => x.done).map((x) => shortSet(e, x)).join(' · '))}</div>` : ''}</span>${isComplete(e) ? `<span class="green">${icon('circle-check')}</span>` : ''}</div>`).join(''));
}
function viewWeights() {
  const entries = [...S.bodyWeights].sort((a, b) => b.date - a.date);
  return topbar({ left: backBtn('Statistik'), title: 'Gewichtseinträge', right: iconBtn('plus', 'add-weight', 'Gewicht eintragen') }) + `<div style="height:16px"></div>`
    + (entries.length ? group('', entries.map((e, i) => {
      const prev = entries[i + 1]; const d = prev ? e.weight - prev.weight : 0;
      return `<div class="row"><span class="grow">${dShort.format(e.date)}</span>${d ? `<span class="small sec num">${(d > 0 ? '+' : '−') + nf1.format(Math.abs(d))}</span>` : ''}<b class="num" style="font-weight:500">${kg(e.weight)}</b>
        <button class="tb" style="color:var(--red)" data-a="delete-weight" data-id="${e.id}" aria-label="Eintrag löschen">${icon('trash-2')}</button></div>`;
    }).join('')) : empty('scale', 'Keine Einträge', 'Tippe auf +, um dein Gewicht einzutragen.'));
}

// ---------------------------------------------------------------- Training (Blatt)
/// Umschalter oben im Training, sobald mehrere laufen.
function workoutSwitcher(current) {
  const list = activeSessions();
  if (list.length < 2) return '';
  return `<div class="wswitch" role="tablist" aria-label="Laufende Trainings">${list.map((s) => `<button role="tab" aria-selected="${s === current}" class="${s === current ? 'on' : ''}" data-a="switch-workout" data-id="${s.id}"><b>${esc(s.planName)}</b><span class="num">${amountText(s, { sep: '/' })}</span></button>`).join('')}</div>`;
}
function workoutSheet() {
  const s = activeSession();
  if (!s) return '';
  const done = sessionCompleted(s), total = sessionTotal(s);
  const entries = sortedEntries(s).map((en) => {
    const e = ex(en.exerciseId);
    const d = `data-id="${en.id}"`;
    const c = completedSets(en), full = isComplete(en);
    const uni = en.isUnilateral;
    // Eine Zeile pro Satz (bei einseitigen Übungen je eine kleinere für L und R).
    let n = 0;
    const rows = en.sets.map((x, i) => {
      if (!x.side || x.side === 'L') n++;
      const di = `${d} data-i="${i}"`;
      if (en.isClimb) return `<div class="setrow cardio"><label class="grade"><span>Höchster Grad <small>UIAA, freiwillig</small></span><select data-f="set-grade" ${di} aria-label="Höchster Grad nach UIAA"><option value="">–</option>${UIAA.map((g) => `<option ${g === x.grade ? 'selected' : ''}>${g}</option>`).join('')}</select></label>
        <button class="set ${x.done ? 'done' : ''}" data-a="toggle-set" ${di} aria-label="${esc(en.exerciseName)}, ${x.done ? 'erledigt' : 'offen'}">${icon('check')}</button></div>`;
      const amount = en.isTimed
        ? `<div class="mini"><button class="sb" data-a="set-step" ${di} data-d="-1" aria-label="kürzer">${icon('minus')}</button>${en.isCardio ? minutesField(x.duration, 'set-min', di) : `<span class="num">${durationText(x.duration, en.usesMinutes)}</span>`}<button class="sb" data-a="set-step" ${di} data-d="1" aria-label="länger">${icon('plus')}</button></div>`
        : `<div class="mini"><button class="sb" data-a="set-step" ${di} data-d="-1" aria-label="weniger Wiederholungen">${icon('minus')}</button><span class="num">${x.reps}</span><button class="sb" data-a="set-step" ${di} data-d="1" aria-label="mehr Wiederholungen">${icon('plus')}</button></div>`;
      const weight = en.usesWeight ? `<label class="kgin"><input inputmode="decimal" value="${esc(nf2.format(x.weight))}" data-f="set-weight" ${di} aria-label="Gewicht Satz ${n}${x.side ? ' ' + x.side : ''}"><span class="sec">kg</span></label>` : '';
      const label = en.isCardio ? '' : x.side ? (x.side === 'L' ? `<b>${n}</b> L` : 'R') : `<b>${n}</b>`;
      return `<div class="setrow ${en.isCardio ? 'cardio' : en.usesWeight ? '' : 'nw'} ${x.side ? 'side' : ''} ${x.side === 'R' ? 'r' : ''}"><span class="sl">${label}</span>${amount}${weight}
        <button class="set ${x.done ? 'done' : ''} ${x.side ? 'small' : ''}" data-a="toggle-set" ${di} aria-label="${en.isCardio ? esc(en.exerciseName) : `Satz ${n}${x.side ? ' ' + (x.side === 'L' ? 'links' : 'rechts') : ''}`}, ${x.done ? 'erledigt' : 'offen'}">${x.done || en.isCardio ? icon('check') : (x.side || n)}</button></div>`;
    }).join('');
    const head = en.isCardio || en.isClimb ? '' : `<div class="setrow hdr ${en.usesWeight ? '' : 'nw'}"><span class="sl">Satz</span><span>${en.isTimed ? 'Dauer' : 'Wdh.'}</span>${en.usesWeight ? '<span>Gewicht</span>' : ''}<span></span></div>`;
    let timer = '';
    if (en.isTimed && !en.isCardio && !full) {
      const end = ui.timers[en.id];
      const next = en.sets.find((x) => !x.done);
      timer = end ? `<div class="countdown" data-countdown="${en.id}">${progressBar(end - Date.now(), ui.timerTotal[en.id] || 1)}<b>${clock(end - Date.now() + 999)}</b><button data-a="timer-stop" ${d} aria-label="Timer stoppen">${icon('circle-stop')}</button></div>`
        : `<button class="timerbtn" data-a="timer-start" ${d}>${icon('timer')} ${en.usesMinutes ? 'Timer starten · ' : 'Halten starten · '}${durationText(next.duration, en.usesMinutes)}${next.side ? ' · ' + (next.side === 'L' ? 'links' : 'rechts') : ''}</button>`;
    }
    const setsWord = en.isCardio || en.isClimb ? (full ? 'erledigt' : 'offen') : uni ? `${c} / ${en.sets.length} Seiten-Sätze` : `${c} / ${en.sets.length} Sätze`;
    return `<section class="group"><div class="card entry">
      <div class="hd">${thumb(e || { category: '', muscleGroup: '' }, 52)}<span class="grow"><b>${esc(en.exerciseName)}</b><div class="small num ${full ? 'green' : 'sec'}" style="font-size:15px">${setsWord}${uni ? ' · L/R' : ''}</div></span>
        ${full ? `<span class="green">${icon('badge-check', '')}</span>` : ''}
        ${e && guideOf(e) ? iconBtn('info', 'guide', 'Ausführung anzeigen', `data-id="${e.id}"`) : ''}
        ${iconBtn('ellipsis', 'entry-menu', 'Optionen', d)}</div>
      ${timer}
      <div class="sets">${head}${rows}</div>
      ${en.isCardio || en.isClimb ? '' : `<button class="addset" data-a="add-set" ${d}>${icon('plus')} Satz hinzufügen</button>`}
    </div></section>`;
  }).join('');
  const fresh = ui.workoutFresh; ui.workoutFresh = false;
  return `<div class="sheet-wrap ${fresh ? 'in' : ''}" data-sheet="workout"><div class="sheet">
    ${topbar({ left: `<button class="tb" data-a="minimize" aria-label="Minimieren">${icon('chevron-down')}</button>`, title: esc(s.planName), right: textBtn('Beenden', 'finish', true) })}
    <div class="body">
      ${workoutSwitcher(s)}
      <section class="group"><div class="card" style="padding:14px 16px;display:grid;gap:10px">
        <div style="display:flex;justify-content:space-between;align-items:center">${isBackfill(s) ? `<b style="font-size:17px">${icon('history')} Nachgetragen · ${dTime.format(s.startDate)}</b>` : isClimbSession(s) ? '<b style="font-size:17px">Klettern</b>' : `<b style="font-size:20px" class="num">${icon('timer')} <span data-elapsed="${s.startDate}">${clock(Date.now() - s.startDate)}</span></b>`}<span class="sec num" data-amount>${isClimbSession(s) ? (done ? 'erledigt' : 'offen') : amountText(s)}</span></div>
        ${progressBar(done, Math.max(total, 1), total > 0 && done === total)}</div></section>
      ${entries}
      ${group('', `<button class="row link" data-a="add-to-session">${icon('plus')} Übung hinzufügen</button>`)}
    </div></div></div>`;
}

// ---------------------------------------------------------------- Weitere Blätter
function sheetFrame(content, { left = '', title = '', right = '', half = false, fresh = false } = {}) {
  return `<div class="sheet-wrap ${fresh ? 'in' : ''}"><div class="sheet ${half ? 'half' : ''}">${topbar({ left, title, right })}<div class="body">${content}</div></div></div>`;
}
function pickerSheet(sh) {
  const list = filterExercises(sh.search);
  const rows = groupedByMuscle(list).map((g) => group(esc(g.name), g.items.map((e) => {
    const on = sh.selection.has(e.id);
    return `<button class="row thumbrow" data-a="pick" data-id="${e.id}" aria-pressed="${on}">${thumb(e, 40)}<span class="grow">${esc(e.name)}<div class="sub">${esc([e.muscleGroup, e.isUnilateral ? 'pro Seite' : ''].filter(Boolean).join(' · '))}</div></span><span class="${on ? 'accent' : 'sec'}" style="font-size:22px">${icon(on ? 'circle-check' : 'circle-x').replace('circle-x', '')}${on ? '' : '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/></svg>'}</span></button>`;
  }).join(''))).join('');
  const n = sh.selection.size;
  return sheetFrame(group('', `<button class="row link" data-a="picker-new">${icon('circle-plus')} Neue Übung anlegen</button>`)
    + `<label class="search">${icon('search')}<input type="search" placeholder="Übung suchen" value="${esc(sh.search)}" data-f="picker-search" autocomplete="off"></label><div id="pickerlist">${rows}</div>`,
  { left: textBtn('Abbrechen', 'close'), title: esc(sh.title), right: textBtn(n ? `Hinzufügen (${n})` : 'Hinzufügen', 'picker-add', true, '', !n) });
}
function editSheet(sh) {
  const d = sh.draft;
  const g = libFor(d.guideKey)?.guide;
  const cats = [...DEFAULT_CATEGORIES, ...[...new Set(S.exercises.map((e) => e.category))].filter((c) => c && !DEFAULT_CATEGORIES.includes(c)).sort((a, b) => categoryRank(a) - categoryRank(b) || a.localeCompare(b, 'de'))];
  if (d.category && !cats.includes(d.category)) cats.push(d.category);
  const preview = d.image ? thumb({ image: d.image }, 120) : g ? thumb({ ...d, image: null }, 120) : thumbSym(d.symbolName, d, 120);
  let c = `<div style="display:flex;justify-content:center;padding-bottom:12px">${preview}</div>`
    + group('', `<button class="row link" data-a="pick-photo">${icon('image')} ${d.image ? 'Anderes Foto wählen' : 'Foto auswählen'}</button>` + (d.image ? `<button class="row danger" data-a="remove-photo">${icon('trash-2')} Foto entfernen</button>` : ''),
      g ? 'Ohne eigenes Foto wird die animierte Anleitung angezeigt.' : 'Wähle ein eigenes Foto oder unten ein Symbol.')
    + `<input type="file" id="photofile" accept="image/*" hidden>`
    + group('Name', `<div class="row"><input class="field" data-f="ed-name" value="${esc(d.name)}" placeholder="z. B. Bankdrücken" autocomplete="off"></div>`)
    + group('Einordnung', `<label class="row"><span class="grow">Art</span><select class="field" data-f="ed-category">${cats.map((x) => `<option ${x === d.category ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
        <button class="row link" data-a="new-category">${icon('tag')} Neue Art anlegen</button>
        <label class="row"><span class="grow">Muskelgruppe</span><select class="field" data-f="ed-group">${MUSCLE_GROUPS.map((x) => `<option ${x === d.muscleGroup ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>`,
      'Die Art ist wie ein Tag, z. B. Hüft-Stabi oder Allgemein. Danach sind die Übungen sortiert, innerhalb einer Art nach Muskelgruppe.')
    + (isClimb(d) ? group('Erfassung', `<div class="row sec">Nur abhaken, dazu freiwillig der höchste Schwierigkeitsgrad.</div>`) : isCardio(d) ? group('Erfassung', `<div class="row"><span class="grow">Dauer</span><span class="sec">nur Minuten</span></div>`, 'Cardio wird ohne Sätze erfasst: Du trägst nur die Minuten ein.') : group('Erfassung', `<div class="row"><span class="grow">Mit Gewicht</span>${toggle(d.usesWeight, 'ed-weight', 'Mit Gewicht')}</div>
        <div class="row"><span class="grow">Einseitig (links und rechts)</span>${toggle(d.isUnilateral, 'ed-uni', 'Einseitig')}</div>
        <div class="row"><span class="grow">Zeitbasiert</span>${toggle(d.isTimed, 'ed-timed', 'Zeitbasiert')}</div>
        ${d.isTimed ? `<div class="row">${seg([['s', 'Sekunden'], ['m', 'Minuten']], d.usesMinutes ? 'm' : 's', 'ed-unit')}</div>` : ''}`,
      'Einseitige Übungen haben im Training pro Satz einen Kreis für links und einen für rechts. Bei zeitbasierten Übungen trägst du eine Dauer statt Wiederholungen ein – Sekunden z. B. für Planks, Minuten für längere Übungen – und bekommst im Training einen Timer.'));
  if (!d.image && !g) c += group('Symbol', `<div class="symgrid">${[...SYMBOLS.map(([name]) => name), ...Object.keys(LIB.symbols || {})].map((name) => `<button class="${(figureSymbol(d.symbolName) || figureSymbol(name) ? d.symbolName === name : symbolIcon(d.symbolName) === symbolIcon(name)) ? 'on' : ''}" data-a="ed-symbol" data-v="${name}" aria-label="Symbol">${thumbSym(name, d, 52)}</button>`).join('')}</div>`);
  c += group('Notizen', `<div class="row"><textarea class="field" data-f="ed-notes" rows="3" placeholder="z. B. Sitzeinstellung 4, enger Griff">${esc(d.notes)}</textarea></div>`);
  if (sh.id) c += group('', `<button class="row danger center" data-a="delete-exercise" data-id="${sh.id}">Übung löschen</button>`);
  return sheetFrame(c, { left: textBtn('Abbrechen', 'close'), title: sh.id ? 'Übung bearbeiten' : 'Neue Übung', right: textBtn('Sichern', 'ed-save', true, '', !d.name.trim()) });
}
function guideSheet(sh) {
  const e = ex(sh.id);
  const g = guideOf(e);
  return sheetFrame((g ? animCard(e.guideKey) + guideSections(g) : `<div style="display:flex;justify-content:center;padding-bottom:16px">${thumb(e, 120)}</div>` + group('Notizen', `<div class="row ${e.notes ? '' : 'sec'}">${esc(e.notes || 'Keine Notizen hinterlegt.')}</div>`)),
    { title: esc(e?.name || ''), right: textBtn('Fertig', 'close', true) });
}
function rulesSheet() {
  const R = coach.RULES;
  return sheetFrame(group('', lab('Pro abgehaktem Satz, Cardio oder Klettern', `+${R.pointsPerSet}`) + lab('Alles geschafft', `+${R.completeBonus}`) + lab('Neuer Bestwert pro Übung', `+${R.recordBonus}`) + lab('Mehr Übungen als sonst (pro Woche)', `+${R.moreThanUsualBonus}`),
    'Ein Bestwert zählt, wenn du bei einer Übung mehr schaffst als je zuvor: mehr Gewicht, bei Übungen ohne Gewicht mehr Wiederholungen, bei Zeitübungen eine längere Dauer.<br><br>„Mehr als sonst“: In dieser Woche machst du mehr Übungen als im Schnitt deiner Trainingswochen in den 4 Wochen davor.'),
  { title: 'So gibt es Punkte', right: textBtn('Fertig', 'close', true), half: true });
}
function summarySheet(sh) {
  const after = coach.report(S), before = coach.report(S, Date.now(), sh.id);
  const score = after.scores.find((x) => x.id === sh.id);
  const gained = after.totalPoints - before.totalPoints;
  const weekBonus = after.weekBonusPoints - before.weekBonusPoints;
  const levelUp = after.level.number > before.level.number;
  let c = `<div class="hero">${icon(levelUp ? 'star' : 'party-popper')}<div class="pts num">+${gained} Punkte</div>${score ? `<div class="sec">${esc(coach.cheer(score))}</div>` : ''}${levelUp ? `<b class="accent">Level ${after.level.number}: ${esc(after.level.name)}!</b>` : ''}</div>`;
  if (score) {
    c += group('Punkte', lab(esc(amountText(session(sh.id), { doneOnly: true })), `+${score.setPoints}`) + (score.allDone ? lab('Alles geschafft', `+${score.completePoints}`) : '')
      + (score.records.length ? lab(`${score.records.length} ${plural(score.records.length, 'Bestwert', 'Bestwerte')}`, `+${score.recordPoints}`) : '')
      + (weekBonus > 0 ? lab('Mehr Übungen als sonst 💪', `+${weekBonus}`) : ''));
    if (score.records.length) c += group('Neue Bestwerte', score.records.map((n) => `<div class="row green">${icon('circle-arrow-up')} ${esc(n)}</div>`).join(''));
  }
  c += levelCard(after.totalPoints);
  return sheetFrame(c, { title: 'Stark gemacht!', right: textBtn('Fertig', 'close', true) });
}
function weightSheet(sh) {
  return sheetFrame(group('', `<label class="row"><span class="grow">Datum</span><input type="date" class="field" style="width:auto;text-align:right" data-f="bw-date" value="${sh.date}" max="${isoDay(Date.now())}"></label>
    <div class="row"><span class="grow">Gewicht</span>${weightStepper(sh.weight, 'bw-step', '', 'bw-weight')}</div>`),
  { left: textBtn('Abbrechen', 'close'), title: 'Gewicht eintragen', right: textBtn('Sichern', 'bw-save', true, '', sh.weight <= 0), half: true });
}
function localDT(t) { const d = new Date(t); return isoDay(t) + 'T' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
function dateTimeSheet(sh, title, okLabel, okAction) {
  return sheetFrame(group('', `<label class="row"><span class="grow">Wann</span><input type="datetime-local" class="field" style="width:auto;text-align:right" data-f="dt-start" value="${sh.start}" max="${localDT(Date.now())}"></label>
    ${sh.minutes == null ? '' : `<div class="row"><span class="grow">Dauer</span>${stepper({ value: sh.minutes, label: 'Dauer', a: 'dt-step', data: '', min: 5, max: 240, unit: 'min' })}</div>`}`,
    sh.type === 'backfill' ? 'Danach hakst du wie gewohnt alles ab und speicherst das Training. Es zählt für den gewählten Tag.' : ''),
  { left: textBtn('Abbrechen', 'close'), title, right: textBtn(okLabel, okAction, true), half: true });
}
function isoDay(t) { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function sheetHTML(sh) {
  const html = sheetBody(sh);
  if (sh.fresh) { sh.fresh = false; return html.replace('class="sheet-wrap ', 'class="sheet-wrap in '); }
  return html;
}
function sheetBody(sh) {
  switch (sh.type) {
    case 'picker': return pickerSheet(sh);
    case 'edit': return editSheet(sh);
    case 'guide': return guideSheet(sh);
    case 'rules': return rulesSheet();
    case 'summary': return summarySheet(sh);
    case 'weight': return weightSheet(sh);
    case 'backfill': return dateTimeSheet(sh, 'Training nachtragen', 'Weiter', 'backfill-go');
    case 'session-edit': return dateTimeSheet(sh, 'Training bearbeiten', 'Sichern', 'session-save');
    case 'exercise': return sheetFrame(viewExercise({ id: sh.id }, true), { title: esc(ex(sh.id)?.name || ''), right: textBtn('Fertig', 'close', true) });
    default: return '';
  }
}
function dialogHTML() {
  const d = ui.dialog;
  if (!d) return '';
  if (d.kind === 'prompt') {
    return `<div class="dlg-wrap center"><form class="prompt" data-form="prompt"><div class="pt">${esc(d.title)}</div>${d.message ? `<div class="pm sec">${esc(d.message)}</div>` : ''}
      <input id="pinput" value="${esc(d.value)}" placeholder="${esc(d.placeholder)}" autocomplete="off" enterkeyhint="done">
      <div class="pb"><button type="button" data-a="dlg-cancel">Abbrechen</button><button type="submit">${esc(d.okLabel)}</button></div></form></div>`;
  }
  if (d.kind === 'alert') {
    return `<div class="dlg-wrap center"><div class="prompt"><div class="pt">${esc(d.title)}</div><div class="pm sec" style="padding-bottom:16px">${esc(d.message)}</div>
      <div class="pb" style="flex-direction:column">${d.actions.map((a, i) => `<button type="button" data-a="dlg-act" data-i="${i}" style="${i ? 'border-left:0;border-top:0.5px solid var(--sep)' : ''};${a.role === 'cancel' ? 'font-weight:600' : 'font-weight:400'}">${esc(a.label)}</button>`).join('')}</div></div></div>`;
  }
  const main = d.actions.filter((a) => a.role !== 'cancel');
  return `<div class="dlg-wrap ${ui.dialogFresh ? 'in' : ''}" data-a="dlg-cancel"><div class="actions"><div class="card">${d.title || d.message ? `<div class="msg">${d.title ? `<b>${esc(d.title)}</b>` : ''}${esc(d.message || '')}</div>` : ''}
    ${main.map((a) => `<button class="row ${a.role === 'destructive' ? 'danger' : ''}" data-a="dlg-act" data-i="${d.actions.indexOf(a)}">${esc(a.label)}</button>`).join('')}</div>
    <div class="card"><button class="row cancel" data-a="dlg-cancel">${esc(d.actions.find((a) => a.role === 'cancel')?.label || 'Abbrechen')}</button></div></div></div>`;
}

// ---------------------------------------------------------------- Rendern
const VIEWS = { plans: viewPlans, plan: viewPlan, planItem: viewPlanItem, exercises: viewExercises, exercise: viewExercise, coach: viewCoach, stats: viewStats, session: viewSession, weights: viewWeights };
const TABS = [['plans', 'Pläne', 'clipboard-list'], ['exercises', 'Übungen', 'dumbbell'], ['coach', 'Coach', 'medal'], ['stats', 'Statistik', 'chart-column']];
const scrollPos = {};

function render(resetScroll = false) {
  const key = ui.tab + ':' + ui.stacks[ui.tab].length;
  const prevScroll = window.scrollY;
  const sheetScroll = [...document.querySelectorAll('.sheet .body')].map((b) => b.scrollTop);
  const running = activeSessions(), active = activeSession();
  const showRun = active && !ui.workoutOpen;
  const v = top();
  let html = `<main class="screen">${VIEWS[v.v](v)}</main>`;
  if (showRun) {
    html += `<div class="runbars">${running.map((r) => `<button class="runbar" data-a="open-workout" data-id="${r.id}" aria-label="Laufendes Training ${esc(r.planName)} öffnen"><span class="dot">${icon('dumbbell')}</span><span class="grow"><b style="font-size:15px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${running.length > 1 ? '' : 'Training läuft · '}${esc(r.planName)}</b>
      <span class="small sec num">${isBackfill(r) ? 'Nachgetragen · ' + dDM.format(r.startDate) : `<span data-elapsed="${r.startDate}">${clock(Date.now() - r.startDate)}</span>`} · ${amountText(r, { sep: '/' })}</span></span><span class="sec">${icon('chevron-up')}</span></button>`).join('')}</div>`;
  }
  html += `<nav class="tabbar">${TABS.map(([id, label, ic]) => `<button class="${ui.tab === id ? 'on' : ''}" data-a="tab" data-v="${id}" aria-current="${ui.tab === id}">${icon(ic)}${label}</button>`).join('')}</nav>`;
  if (ui.workoutOpen && active) html += workoutSheet();
  html += ui.sheets.map(sheetHTML).join('');
  html += dialogHTML();
  ui.dialogFresh = false;
  const focusedF = document.activeElement?.dataset?.f;
  const selStart = document.activeElement?.selectionStart;
  app.innerHTML = html;
  document.body.classList.toggle('has-run', !!showRun);
  document.body.style.setProperty('--runs', Math.min(3, running.length));
  document.body.style.overflow = ui.sheets.length || (ui.workoutOpen && active) ? 'hidden' : '';
  if (resetScroll) window.scrollTo(0, scrollPos[key] || 0); else window.scrollTo(0, prevScroll);
  document.querySelectorAll('.sheet .body').forEach((b, i) => { if (sheetScroll[i] != null) b.scrollTop = sheetScroll[i]; });
  if (focusedF === 'search' || focusedF === 'picker-search') {
    const el = document.querySelector(`[data-f="${focusedF}"]`);
    if (el) { el.focus(); try { el.setSelectionRange(selStart, selStart); } catch {} }
  }
  // Fortschritts-Diagramm: das neueste Training zuerst zeigen.
  document.querySelectorAll('[data-scroll-end]').forEach((el) => { el.scrollLeft = el.scrollWidth; });
  document.querySelectorAll('[data-swipe]').forEach(bindSwipe);
  openSwipe = null;
  const planRows = document.querySelector('.swipe')?.parentElement;
  if (planRows) bindPlanRows(planRows, plan(v.id));
  startAnimations();
}
addEventListener('scroll', () => { scrollPos[ui.tab + ':' + ui.stacks[ui.tab].length] = window.scrollY; }, { passive: true });

// Animationen der Detailansichten
let rafId = null;
function startAnimations() {
  cancelAnimationFrame(rafId);
  const canvases = [...document.querySelectorAll('canvas[data-anim]')];
  if (!canvases.length) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tick = (now) => {
    for (const c of canvases) {
      const g = libFor(c.dataset.anim)?.guide;
      if (g) paint(c, g.anim, reduce ? g.anim.thumb : progressAt(g.anim, performance.timeOrigin + now), 'card');
    }
    if (!reduce) rafId = requestAnimationFrame(tick);
  };
  rafId = requestAnimationFrame(tick);
}

// Sekundentakt: Trainingsdauer und Halte-Timer
let audioCtx = null;
function beep() {
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination);
    g.gain.setValueAtTime(0.0001, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.3, audioCtx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.5);
    o.start(); o.stop(audioCtx.currentTime + 0.55);
  } catch {}
}
setInterval(() => {
  document.querySelectorAll('[data-elapsed]').forEach((el) => { el.textContent = clock(Date.now() - Number(el.dataset.elapsed)); });
  let changed = false;
  for (const [id, end] of Object.entries(ui.timers)) {
    const en = findEntry(id);
    if (!en) { delete ui.timers[id]; continue; }
    if (Date.now() >= end) {
      delete ui.timers[id];
      const i = ui.timerSet[id] ?? en.sets.findIndex((x) => !x.done);
      if (en.sets[i]) en.sets[i].done = true;
      beep(); navigator.vibrate?.(200);
      changed = true;
    } else {
      const el = document.querySelector(`[data-countdown="${id}"]`);
      if (el) {
        el.querySelector('b').textContent = clock(end - Date.now() + 999);
        el.querySelector('.progress i').style.width = Math.max(0, ((end - Date.now()) / (ui.timerTotal[id] || 1)) * 100) + '%';
      }
    }
  }
  if (changed) { save(); render(); }
}, 250);

// ---------------------------------------------------------------- Aktionen
function newPlan() {
  prompt('Neuer Trainingsplan', '', 'Name, z. B. Push Day', 'Erstellen', (name) => {
    const p = { id: store.uid(), name: name.trim() || 'Neuer Plan', createdAt: Date.now(), weeklyTarget: 0, items: [] };
    S.plans.push(p); save();
    ui.tab = 'plans'; ui.stacks.plans = [{ v: 'plans' }, { v: 'plan', id: p.id }]; render(true);
  });
}
function renamePlan(p) {
  prompt('Plan umbenennen', p.name, 'Name', 'Speichern', (name) => { if (name.trim()) { const c = S.trainColors?.[p.name]; p.name = name.trim(); if (c) S.trainColors[p.name] ??= c; save(); render(); } });
}
function deletePlan(p, fromDetail) {
  actionSheet('Plan löschen?', 'Die Übungen selbst und deine vergangenen Trainings bleiben erhalten.', [
    { label: `„${p.name}“ löschen`, role: 'destructive', fn: () => {
      S.plans = S.plans.filter((x) => x.id !== p.id);
      for (const s of S.sessions) if (s.planId === p.id) s.planId = null;
      save();
      for (const k of Object.keys(ui.stacks)) ui.stacks[k] = ui.stacks[k].filter((v) => !((v.v === 'plan' && v.id === p.id) || (v.v === 'planItem' && v.planId === p.id)));
      render(true);
    } },
    { label: 'Abbrechen', role: 'cancel' },
  ]);
}
function lastValues(e) {
  const fe = finishedEntries(S, e.id);
  return fe[fe.length - 1];
}
function addToPlan(p, ids) {
  let order = Math.max(-1, ...p.items.map((i) => i.order)) + 1;
  for (const id of ids) {
    const e = ex(id); if (!e) continue;
    const item = { id: store.uid(), order: order++, weight: 0, sets: 3, reps: 10, duration: 30, exerciseId: id };
    const last = lastValues(e), t = libFor(e.guideKey);
    if (last) { item.weight = last.best.weight; item.reps = last.best.reps; item.duration = last.best.duration; }
    else if (t) { item.reps = t.reps; item.duration = t.duration; item.sets = t.sets; }
    else if (e.usesMinutes) { item.sets = 1; item.duration = 1200; }
    if (isCardio(e) || isClimb(e)) item.sets = 1;
    p.items.push(item);
  }
  save();
}
function addToSession(s, ids) {
  let order = Math.max(-1, ...s.entries.map((e) => e.order)) + 1;
  for (const id of ids) {
    const e = ex(id); if (!e) continue;
    const last = lastValues(e)?.best;
    const base = { reps: last?.reps ?? libFor(e.guideKey)?.reps ?? 10, weight: last?.weight ?? 0, duration: last?.duration ?? libFor(e.guideKey)?.duration ?? (e.usesMinutes ? 1200 : 30) };
    s.entries.push({
      id: store.uid(), order: order++, exerciseName: e.name, ...base, sets: makeSets(isCardio(e) || isClimb(e) ? 1 : 3, base, e.isUnilateral), isCardio: isCardio(e), isClimb: isClimb(e),
      isTimed: e.isTimed, usesMinutes: e.usesMinutes, usesWeight: e.usesWeight, isUnilateral: !!e.isUnilateral, exerciseId: e.id,
    });
  }
  save();
}
/// Sätze anlegen; bei einseitigen Übungen je Satz einen für links und einen für rechts.
function makeSets(n, base, unilateral) {
  const one = (side) => ({ done: false, reps: base.reps, weight: base.weight, duration: base.duration, ...(side ? { side } : {}) });
  const out = [];
  for (let i = 0; i < Math.max(1, n); i++) { if (unilateral) out.push(one('L'), one('R')); else out.push(one()); }
  return out;
}
function openWorkout(id) { ui.workoutId = id; ui.workoutOpen = true; ui.workoutFresh = true; }
function startWorkout(p, backfill = null, again = false) {
  // Mehrere Trainings dürfen gleichzeitig laufen. Nur beim selben Plan kurz nachfragen (versehentliches Tippen).
  const same = !backfill && !again && activeSessions().find((s) => s.planId === p.id && !isBackfill(s));
  if (same) {
    actionSheet(`„${p.name}“ läuft schon`, '', [
      { label: 'Zum laufenden Training', fn: () => openWorkout(same.id) },
      { label: 'Noch einmal starten', fn: () => startWorkout(p, null, true) },
      { label: 'Abbrechen', role: 'cancel' }]);
    return;
  }
  const s = { id: store.uid(), planName: p.name, planId: p.id, startDate: backfill?.start ?? Date.now(), endDate: null, isFinished: false, plannedDuration: 0, ...(backfill ? { noDuration: true } : {}), entries: [] };
  sortedItems(p).forEach((it, i) => {
    const e = ex(it.exerciseId) || {};
    const base = { reps: it.reps, weight: it.weight, duration: it.duration };
    s.entries.push({ id: store.uid(), order: i, exerciseName: e.name || 'Übung', ...base, sets: makeSets(isCardio(e) || isClimb(e) ? 1 : it.sets, base, !!e.isUnilateral), isCardio: isCardio(e), isClimb: isClimb(e),
      isTimed: !!e.isTimed, usesMinutes: !!e.usesMinutes, usesWeight: e.usesWeight ?? true, isUnilateral: !!e.isUnilateral, exerciseId: it.exerciseId });
  });
  S.sessions.push(s); save();
  openWorkout(s.id); render();
}
/// Nur die Timer dieses Trainings beenden, die anderen laufen weiter.
function clearTimers(s) { for (const en of s.entries) delete ui.timers[en.id]; }
function finishWorkout() {
  const s = activeSession();
  const p = s.planId ? plan(s.planId) : null;
  const finish = (updatePlan) => {
    s.endDate = s.noDuration ? s.startDate : s.plannedDuration > 0 ? s.startDate + s.plannedDuration * 1000 : Date.now(); s.isFinished = true;
    // Klettern gilt beim Speichern als gemacht, wenn ein Grad eingetragen ist oder das Training nur daraus besteht.
    for (const en of s.entries) if (en.isClimb) for (const x of en.sets) if (x.grade || isClimbSession(s)) x.done = true;
    if (updatePlan && p) {
      for (const en of s.entries) {
        if (completedSets(en) === 0 || !en.exerciseId) continue;
        const it = p.items.find((i) => i.exerciseId === en.exerciseId);
        const b = bestSet(en);
        if (it) { it.weight = b.weight; it.reps = b.reps; it.duration = b.duration; }
      }
    }
    clearTimers(s); save();
    ui.workoutOpen = false;
    ui.sheets.push({ type: 'summary', id: s.id });
  };
  const acts = [];
  if (p && !isClimbSession(s)) acts.push({ label: 'Speichern & Gewichte in Plan übernehmen', fn: () => finish(true) });
  acts.push({ label: 'Speichern', fn: () => finish(false) });
  acts.push({ label: 'Training verwerfen', role: 'destructive', fn: () => {
    S.sessions = S.sessions.filter((x) => x.id !== s.id); clearTimers(s); ui.workoutOpen = false; save();
  } });
  acts.push({ label: 'Weiter trainieren', role: 'cancel' });
  actionSheet(activeSessions().length > 1 ? `„${s.planName}“ beenden?` : 'Training beenden?', isClimbSession(s) ? '' : `${amountText(s)} erledigt.`, acts);
}
function openEdit(id, onSave) {
  const e = id ? ex(id) : null;
  const draft = e ? { ...e } : { name: '', muscleGroup: 'Beine', category: 'Allgemein', symbolName: 'dumbbell.fill', image: null, notes: '', isTimed: false, usesMinutes: false, usesWeight: true, isUnilateral: false, guideKey: '' };
  openSheet({ type: 'edit', id, draft, onSave });
}
function saveEdit(sh) {
  const d = sh.draft, name = d.name.trim();
  if (!name) return;
  let e = sh.id ? ex(sh.id) : null;
  if (!e) { e = { id: store.uid(), createdAt: Date.now(), guideKey: '' }; S.exercises.push(e); }
  Object.assign(e, { name, muscleGroup: d.muscleGroup, category: d.category, symbolName: d.symbolName, image: d.image, notes: d.notes, isTimed: d.isTimed, usesMinutes: d.isTimed && d.usesMinutes, usesWeight: d.usesWeight, isUnilateral: !!d.isUnilateral });
  for (const s of S.sessions) for (const en of s.entries) if (en.exerciseId === e.id) en.exerciseName = name;
  store.syncCardio(S);
  store.syncClimbing(S);
  save();
  ui.sheets.pop();
  sh.onSave?.(e);
  render();
}
function deleteExercise(id) {
  const e = ex(id);
  actionSheet('Übung löschen?', 'Die Übung wird auch aus allen Trainingsplänen entfernt. Vergangene Trainings bleiben in der Statistik erhalten.', [
    { label: `„${e.name}“ löschen`, role: 'destructive', fn: () => {
      S.exercises = S.exercises.filter((x) => x.id !== id);
      for (const p of S.plans) p.items = p.items.filter((i) => i.exerciseId !== id);
      for (const s of S.sessions) for (const en of s.entries) if (en.exerciseId === id) en.exerciseId = null;
      save();
      ui.sheets = ui.sheets.filter((s) => !(s.type === 'edit' && s.id === id) && !(s.type === 'exercise' && s.id === id));
      for (const k of Object.keys(ui.stacks)) ui.stacks[k] = ui.stacks[k].filter((v) => !(v.v === 'exercise' && v.id === id));
      render(true);
    } },
    { label: 'Abbrechen', role: 'cancel' },
  ]);
}
function downscale(file, maxSide = 800) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Bild konnte nicht geladen werden')); };
    img.src = url;
  });
}
async function exportBackup() {
  await store.flush();
  const json = JSON.stringify(store.backupPayload(S));
  const name = `muskelkater-sicherung-${isoDay(Date.now())}.json`;
  const file = new File([json], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Muskelkater-Sicherung' }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
async function importBackup(file) {
  let obj;
  try { obj = JSON.parse(await file.text()); } catch { toast('Die Datei konnte nicht gelesen werden.'); return; }
  const err = store.validateBackup(obj);
  if (err) { toast(err); return; }
  const data = store.normalizeImported(obj);
  const n = data.sessions.filter((s) => s.isFinished).length;
  actionSheet('Sicherung laden?', `Die Sicherung enthält ${data.exercises.length} Übungen, ${data.plans.length} Pläne und ${n} Trainings. Sie ersetzt alle Daten, die gerade in der WebApp sind.`, [
    { label: 'Laden und ersetzen', role: 'destructive', fn: () => {
      S = data; store.seedOrUpdate(S, LIB); save(); store.flush();
      ui.timers = {}; ui.workoutOpen = false;
      for (const k of Object.keys(ui.stacks)) ui.stacks[k] = [ui.stacks[k][0]];
      render(true); toast('Sicherung geladen.');
    } },
    { label: 'Abbrechen', role: 'cancel' },
  ]);
}

function findEntry(id) { for (const s of activeSessions()) { const en = s.entries.find((e) => e.id === id); if (en) return en; } }
function topSheet() { return ui.sheets[ui.sheets.length - 1]; }

const ACTIONS = {
  tab: (el) => { if (ui.tab === el.dataset.v && ui.stacks[ui.tab].length > 1) ui.stacks[ui.tab] = [ui.stacks[ui.tab][0]]; ui.tab = el.dataset.v; ui.search = ''; render(true); },
  back: () => pop(),
  close: () => closeSheet(),
  'new-plan': () => newPlan(),
  'open-plan': (el) => push({ v: 'plan', id: el.dataset.id }),
  'open-plan-coach': (el) => push({ v: 'plan', id: el.dataset.id }),
  'plan-menu': (el) => {
    const p = plan(el.dataset.id);
    const acts = [{ label: 'Umbenennen', fn: () => renamePlan(p) }];
    acts.push({ label: 'Plan löschen', role: 'destructive', fn: () => deletePlan(p, !!el.dataset.detail) }, { label: 'Abbrechen', role: 'cancel' });
    actionSheet(p.name, '', acts);
  },
  'item-remove': (el) => {
    const p = plan(top().id), items = sortedItems(p), i = items.findIndex((x) => x.id === el.dataset.id);
    if (i < 0) return;
    const [gone] = items.splice(i, 1);
    setItems(p, items); render();
    toast(`${ex(gone.exerciseId)?.name || 'Übung'} entfernt`, () => {
      // Nur zurückholen, wenn es Plan und Übung noch gibt.
      if (!S.plans.includes(p) || !ex(gone.exerciseId)) return;
      const now = sortedItems(p);
      now.splice(Math.min(i, now.length), 0, gone);
      setItems(p, now); render();
    });
  },
  'open-item': (el) => push({ v: 'planItem', planId: top().id, itemId: el.dataset.id }),
  'add-to-plan': () => { const p = plan(top().id); openSheet({ type: 'picker', title: 'Zum Plan hinzufügen', selection: new Set(), search: '', onAdd: (ids) => addToPlan(p, ids) }); },
  'item-step': (el) => {
    const it = plan(el.dataset.plan).items.find((i) => i.id === el.dataset.id), d = Number(el.dataset.d);
    const k = el.dataset.k;
    if (k === 'sets') it.sets = Math.min(20, Math.max(1, it.sets + d));
    if (k === 'reps') it.reps = Math.min(100, Math.max(1, it.reps + d));
    if (k === 'sec') it.duration = Math.min(600, Math.max(5, it.duration + 5 * d));
    if (k === 'min') it.duration = Math.min(240, Math.max(1, Math.floor(it.duration / 60) + d)) * 60;
    save(); render();
  },
  'item-weight': (el) => {
    const it = plan(el.dataset.plan).items.find((i) => i.id === el.dataset.id);
    const step = it.weight < 10 ? 0.5 : 2.5, d = Number(el.dataset.d);
    it.weight = Math.max(0, Math.round((it.weight + d * step) * 100) / 100);
    save(); render();
  },
  start: (el) => startWorkout(plan(el.dataset.id)),
  backfill: (el) => openSheet({ type: 'backfill', planId: el.dataset.id, start: localDT(Date.now() - 3600000) }),
  'dt-step': (el) => { const sh = topSheet(); sh.minutes = Math.min(240, Math.max(5, sh.minutes + 5 * Number(el.dataset.d))); render(); },
  'backfill-go': () => {
    const sh = ui.sheets.pop();
    const start = Math.min(new Date(sh.start).getTime() || Date.now(), Date.now());
    startWorkout(plan(sh.planId), { start });
    render();
  },
  'edit-session': (el) => {
    const x = session(el.dataset.id);
    openSheet({ type: 'session-edit', id: x.id, start: localDT(x.startDate), minutes: x.noDuration || isClimbSession(x) ? null : Math.max(5, Math.round(((x.endDate || x.startDate) - x.startDate) / 300000) * 5) });
  },
  'session-save': () => {
    const sh = topSheet(), x = session(sh.id);
    const start = new Date(sh.start).getTime();
    if (start) { x.startDate = Math.min(start, Date.now()); x.endDate = x.startDate + (sh.minutes ?? 0) * 60000; save(); }
    closeSheet();
  },
  'open-workout': (el) => { openWorkout(el.dataset.id); render(); },
  'switch-workout': (el) => {
    if (el.dataset.id === activeSession()?.id) return;
    ui.workoutId = el.dataset.id; render();
    const body = document.querySelector('[data-sheet="workout"] .body'); if (body) body.scrollTop = 0;
  },
  minimize: () => { ui.workoutOpen = false; render(); },
  finish: () => finishWorkout(),
  'toggle-set': (el) => { const x = findEntry(el.dataset.id).sets[+el.dataset.i]; x.done = !x.done; if (x.done) navigator.vibrate?.(15); save(); render(); },
  'add-set': (el) => {
    const en = findEntry(el.dataset.id), last = en.sets[en.sets.length - 1] || en;
    const base = { reps: last.reps, weight: last.weight, duration: last.duration };
    en.sets.push(...makeSets(1, base, en.isUnilateral)); save(); render();
  },
  'entry-menu': (el) => {
    const s = activeSession(), en = findEntry(el.dataset.id);
    const per = en.isUnilateral ? 2 : 1;
    const acts = [];
    if (en.sets.length > per) acts.push({ label: 'Letzten Satz entfernen', fn: () => { en.sets.splice(-per, per); save(); } });
    acts.push({ label: 'Übung entfernen', role: 'destructive', fn: () => { s.entries = s.entries.filter((x) => x.id !== en.id); delete ui.timers[en.id]; save(); } });
    acts.push({ label: 'Abbrechen', role: 'cancel' });
    actionSheet(en.exerciseName, '', acts);
  },
  'set-step': (el) => {
    const en = findEntry(el.dataset.id), x = en.sets[+el.dataset.i], d = Number(el.dataset.d);
    if (!en.isTimed) x.reps = Math.min(100, Math.max(1, x.reps + d));
    else if (en.usesMinutes) x.duration = Math.min(240, Math.max(1, Math.floor(x.duration / 60) + d)) * 60;
    else x.duration = Math.min(600, Math.max(5, x.duration + 5 * d));
    // Folgende, noch offene Sätze übernehmen den neuen Wert (bei L/R nur dieselbe Seite).
    for (let j = +el.dataset.i + 1; j < en.sets.length; j++) {
      const y = en.sets[j];
      if (!y.done && y.side === x.side) { y.reps = x.reps; y.duration = x.duration; }
    }
    save(); render();
  },
  'timer-start': (el) => {
    const en = findEntry(el.dataset.id), i = en.sets.findIndex((x) => !x.done);
    if (i < 0) return;
    ui.timerSet[en.id] = i; ui.timerTotal[en.id] = en.sets[i].duration * 1000;
    ui.timers[en.id] = Date.now() + en.sets[i].duration * 1000;
    try { audioCtx ||= new (window.AudioContext || window.webkitAudioContext)(); audioCtx.resume(); } catch {}
    render();
  },
  'timer-stop': (el) => { delete ui.timers[el.dataset.id]; render(); },
  'add-to-session': () => { const s = activeSession(); openSheet({ type: 'picker', title: 'Übung hinzufügen', selection: new Set(), search: '', onAdd: (ids) => addToSession(s, ids) }); },
  guide: (el) => openSheet({ type: 'guide', id: el.dataset.id }),
  pick: (el) => { const sh = topSheet(); sh.selection.has(el.dataset.id) ? sh.selection.delete(el.dataset.id) : sh.selection.add(el.dataset.id); render(); },
  'picker-add': () => { const sh = ui.sheets.pop(); const ids = S.exercises.filter((e) => sh.selection.has(e.id)).map((e) => e.id); sh.onAdd(ids); render(); },
  'picker-new': () => { const sh = topSheet(); openEdit(null, (e) => sh.selection.add(e.id)); },
  'new-exercise': () => openEdit(null),
  'open-exercise': (el) => {
    if (ui.workoutOpen || ui.sheets.length) openSheet({ type: 'exercise', id: el.dataset.id });
    else push({ v: 'exercise', id: el.dataset.id });
  },
  'edit-exercise': (el) => openEdit(el.dataset.id),
  'delete-exercise': (el) => deleteExercise(el.dataset.id),
  'detail-tab': (el) => { ui.detailTab = el.dataset.v; render(); },
  metric: (el) => { ui.metric = el.dataset.v; render(); },
  'pick-photo': () => document.getElementById('photofile')?.click(),
  'remove-photo': () => { topSheet().draft.image = null; render(); },
  'new-category': () => prompt('Neue Art', '', 'z. B. Mobility', 'Anlegen', (v) => { if (v.trim()) { topSheet().draft.category = v.trim(); render(); } }),
  'ed-unit': (el) => { topSheet().draft.usesMinutes = el.dataset.v === 'm'; render(); },
  'ed-symbol': (el) => { topSheet().draft.symbolName = el.dataset.v; render(); },
  'ed-save': () => saveEdit(topSheet()),
  rules: () => openSheet({ type: 'rules' }),
  'goal-step': (el) => { const p = plan(el.dataset.id); p.weeklyTarget = Math.min(7, Math.max(0, p.weeklyTarget + Number(el.dataset.d))); save(); render(); },
  'weight-range': (el) => { ui.weightRange = el.dataset.v; render(); },
  'all-scores': () => { ui.allScores = !ui.allScores; render(); },
  'stat-nav': (el) => statMove(el.dataset.k, Number(el.dataset.d)),
  'stat-only': (el) => { const { k, n } = el.dataset; ui.statOnly[k] = ui.statOnly[k] === n ? null : n; render(); },
  'cal-day': (el) => { ui.calDay = Number(el.dataset.d); render(); },
  'open-weights': () => push({ v: 'weights' }),
  'add-weight': () => { const last = [...S.bodyWeights].sort((a, b) => b.date - a.date)[0]; openSheet({ type: 'weight', date: isoDay(Date.now()), weight: last?.weight ?? 70 }); },
  'bw-step': (el) => { const sh = topSheet(); sh.weight = Math.max(0, Math.round((sh.weight + Number(el.dataset.d) * 0.1) * 10) / 10); render(); },
  'bw-save': () => {
    const sh = topSheet();
    const [y, m, d] = sh.date.split('-').map(Number);
    const now = new Date(), date = new Date(y, m - 1, d, now.getHours(), now.getMinutes()).getTime();
    S.bodyWeights.push({ id: store.uid(), date: Math.min(date, Date.now()), weight: sh.weight }); save(); closeSheet();
  },
  'delete-weight': (el) => actionSheet('Eintrag löschen?', '', [
    { label: 'Löschen', role: 'destructive', fn: () => { S.bodyWeights = S.bodyWeights.filter((w) => w.id !== el.dataset.id); save(); } }, { label: 'Abbrechen', role: 'cancel' }]),
  'open-session': (el) => push({ v: 'session', id: el.dataset.id }),
  'delete-session': (el) => actionSheet('Training löschen?', 'Es verschwindet aus Statistik und Coach-Punkten.', [
    { label: 'Training löschen', role: 'destructive', fn: () => { S.sessions = S.sessions.filter((s) => s.id !== el.dataset.id); save(); ui.stacks[ui.tab].pop(); render(true); } },
    { label: 'Abbrechen', role: 'cancel' }]),
  export: () => exportBackup(),
  import: () => document.getElementById('importfile')?.click(),
  'dlg-cancel': (el, ev) => { if (ev.target.closest('.actions') && !ev.target.closest('[data-a="dlg-cancel"]').matches('.row')) return; ui.dialog = null; render(); },
  'dlg-act': (el) => { const a = ui.dialog.actions[+el.dataset.i]; ui.dialog = null; a.fn?.(); render(); },
};

app.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-a]');
  if (!el || el.disabled) return;
  const fn = ACTIONS[el.dataset.a];
  // Auf dem iPhone bleibt ein Zahlenfeld beim Tippen auf einen Knopf aktiv und meldet seine Eingabe nicht.
  // Deshalb hier zuerst übernehmen, sonst geht sie beim Neuzeichnen verloren.
  const typing = document.activeElement;
  if (typing !== ev.target && typing?.matches(WEIGHT_FIELDS)) typing.blur();
  if (fn) { ev.preventDefault(); fn(el, ev); }
});
app.addEventListener('submit', (ev) => {
  if (ev.target.dataset.form === 'prompt') {
    ev.preventDefault();
    const d = ui.dialog, v = document.getElementById('pinput').value;
    ui.dialog = null; d.fn(v); render();
  }
});
app.addEventListener('input', (ev) => {
  const el = ev.target, f = el.dataset.f;
  if (f === 'set-min' || f === 'item-min') {
    // Minuten schon beim Tippen speichern, nicht erst beim Verlassen des Feldes.
    const n = Math.round(parseNum(el.value));
    const target = f === 'set-min' ? findEntry(el.dataset.id)?.sets[+el.dataset.i] : plan(el.dataset.plan)?.items.find((i) => i.id === el.dataset.id);
    if (target && n >= 1) { target.duration = Math.min(240, n) * 60; save(); }
  } else if (f === 'set-grade') {
    const x = findEntry(el.dataset.id)?.sets[+el.dataset.i];
    if (x) { x.grade = el.value; save(); }
  } else if (f === 'search') {
    ui.search = el.value;
    const list = filterExercises(ui.search);
    document.getElementById('exlist').innerHTML = list.length ? groupedByMuscle(list).map((g) => group(esc(g.name), g.items.map((e) => exerciseRow(e)).join(''))).join('') : empty('search', 'Keine Ergebnisse', `Keine Übung passt zu „${ui.search}“.`);
  } else if (f === 'picker-search') {
    topSheet().search = el.value; render();
  } else if (f === 'ed-name') {
    const sh = topSheet(); sh.draft.name = el.value;
    const btn = document.querySelector('[data-a="ed-save"]'); if (btn) btn.disabled = !el.value.trim();
  } else if (f === 'ed-notes') topSheet().draft.notes = el.value;
});
app.addEventListener('change', async (ev) => {
  const el = ev.target, f = el.dataset.f;
  const sh = topSheet();
  if (f === 'set-grade') return; // schon gespeichert; nicht neu zeichnen, sonst geht ein gleichzeitiger Tipp auf den Haken verloren
  if (f === 'ed-category') sh.draft.category = el.value;
  else if (f === 'ed-group') sh.draft.muscleGroup = el.value;
  else if (f === 'ed-weight') sh.draft.usesWeight = el.checked;
  else if (f === 'ed-timed') sh.draft.isTimed = el.checked;
  else if (f === 'ed-uni') sh.draft.isUnilateral = el.checked;
  else if (f === 'item-weight') { const it = plan(el.dataset.plan).items.find((i) => i.id === el.dataset.id); it.weight = Math.max(0, parseNum(el.value)); save(); el.value = nf2.format(it.weight); return; }
  else if (f === 'item-min') { typedMinutes(el, plan(el.dataset.plan).items.find((i) => i.id === el.dataset.id)); return; }
  else if (f === 'set-min') {
    typedMinutes(el, findEntry(el.dataset.id).sets[+el.dataset.i]);
    // Nicht neu zeichnen, sonst geht ein gleichzeitiger Tipp auf den Haken verloren.
    const sum = document.querySelector('[data-amount]'); if (sum) sum.textContent = amountText(activeSession());
    return;
  }
  else if (f === 'set-weight') {
    const en = findEntry(el.dataset.id), i = +el.dataset.i, x = en.sets[i];
    x.weight = Math.max(0, parseNum(el.value));
    for (let j = i + 1; j < en.sets.length; j++) { const y = en.sets[j]; if (!y.done && y.side === x.side) y.weight = x.weight; }
    save();
    // Felder direkt aktualisieren statt neu zu zeichnen, sonst verliert das nächste angetippte Feld den Fokus.
    document.querySelectorAll(`[data-f="set-weight"][data-id="${en.id}"]`).forEach((inp) => {
      if (inp === el || inp !== document.activeElement) inp.value = nf2.format(en.sets[+inp.dataset.i].weight);
    });
    return;
  }
  else if (f === 'bw-weight') {
    sh.weight = Math.max(0, parseNum(el.value)); el.value = nf2.format(sh.weight);
    const btn = document.querySelector('[data-a="bw-save"]'); if (btn) btn.disabled = sh.weight <= 0;
    return;
  }
  else if (f === 'bw-date') sh.date = el.value || isoDay(Date.now());
  else if (f === 'dt-start') { sh.start = el.value || sh.start; return; }
  else if (el.id === 'photofile' && el.files[0]) { try { sh.draft.image = await downscale(el.files[0]); } catch (e) { toast(e.message); } }
  else if (el.id === 'importfile' && el.files[0]) { await importBackup(el.files[0]); el.value = ''; return; }
  else return;
  render();
});
// Gewicht antippen: ganze Zahl markieren, damit man direkt losschreiben kann.
// iOS setzt den Cursor erst nach dem Fokus, deshalb beim ersten Tippen noch einmal markieren.
const WEIGHT_FIELDS = 'input.sv, .kgin input';
const selectAll = (el) => { try { el.setSelectionRange(0, el.value.length); } catch {} };
let justFocused = null;
app.addEventListener('focusin', (ev) => {
  if (!ev.target.matches(WEIGHT_FIELDS)) return;
  justFocused = ev.target; selectAll(ev.target);
});
app.addEventListener('click', (ev) => {
  const el = document.activeElement;
  if (el && el === justFocused && (ev.target === el || ev.target.contains(el))) {
    selectAll(el);
    setTimeout(() => { if (document.activeElement === el) selectAll(el); }, 0);
  }
  justFocused = null;
});
app.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter' && ev.target.matches(WEIGHT_FIELDS)) ev.target.blur();
  if (ev.key === 'Escape') { if (ui.dialog) { ui.dialog = null; render(); } else if (ui.sheets.length) closeSheet(); else if (ui.workoutOpen) { ui.workoutOpen = false; render(); } }
});

// Training durch Herunterwischen am Kopf minimieren
let swipeY = null;
app.addEventListener('touchstart', (ev) => { if (ev.target.closest('[data-sheet="workout"] .topbar')) swipeY = ev.touches[0].clientY; }, { passive: true });
app.addEventListener('touchend', (ev) => {
  if (swipeY != null && ev.changedTouches[0].clientY - swipeY > 70) { ui.workoutOpen = false; render(); }
  swipeY = null;
}, { passive: true });

// ---------------------------------------------------------------- Start
async function boot() {
  const res = await fetch('data/library.json');
  LIB = await res.json();
  S = (await store.loadState()) || store.emptyState();
  S.bodyWeights ||= [];
  store.seedOrUpdate(S, LIB);
  save();
  store.requestPersistence();
  render(true);
}
boot().catch((e) => {
  app.innerHTML = `<div class="empty">${icon('circle-x')}<b>Muskelkater konnte nicht starten</b><div>${esc(e.message)}</div></div>`;
  console.error(e);
});

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const sw = navigator.serviceWorker;
  let hadVersion = !!sw.controller, updateReady = false;
  // Neue Version sofort zeigen, aber nie mitten in einer Eingabe oder einem offenen Training.
  const applyUpdate = async () => {
    const busy = ui.sheets.length || ui.dialog || ui.workoutOpen || Object.keys(ui.timers).length || document.querySelector('.dragging, .moving, .toast.undo') || document.activeElement?.matches('input, textarea, select');
    if (!updateReady || busy || !S) return;
    updateReady = false;
    await store.flush();
    location.reload();
  };
  sw.addEventListener('controllerchange', () => {
    if (hadVersion) { updateReady = true; applyUpdate(); }
    hadVersion = true; // beim allerersten Öffnen ist nichts zu erneuern
  });
  sw.register('sw.js').then((reg) => {
    // Auf dem iPhone wird die App oft nur fortgesetzt statt neu geladen: auch dann nach Updates sehen.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      applyUpdate();
      reg.update().catch(() => {});
    });
  }).catch((e) => console.warn('Service Worker:', e));
}
