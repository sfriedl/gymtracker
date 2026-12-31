// Datenhaltung: alles lokal im Browser (IndexedDB), ohne Konto oder Server.
// Ein einziger Datensatz "state" enthält Übungen, Pläne, Trainings und Körpergewicht.

// Bleibt 'gymtracker', auch wenn die App jetzt Muskelkater heißt: sonst wären alle gespeicherten Daten weg.
const DB_NAME = 'gymtracker', STORE = 'kv', KEY = 'state';
export const SCHEMA = 2;

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

let dbPromise = null;
async function db() { return (dbPromise ??= openDB()); }

export async function loadState() {
  try {
    const d = await db();
    return await new Promise((resolve, reject) => {
      const r = d.transaction(STORE).objectStore(STORE).get(KEY);
      r.onsuccess = () => resolve(r.result || null);
      r.onerror = () => reject(r.error);
    });
  } catch (e) {
    // Fallback, falls IndexedDB nicht verfügbar ist.
    const raw = localStorage.getItem('gymtracker-state');
    return raw ? JSON.parse(raw) : null;
  }
}

let saveTimer = null, pending = null;
export function saveState(state) {
  pending = state;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 150);
}
export async function flush() {
  if (!pending) return;
  const s = pending; pending = null;
  try {
    const d = await db();
    await new Promise((resolve, reject) => {
      const tx = d.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(s, KEY);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch (e) {
    try { localStorage.setItem('gymtracker-state', JSON.stringify(s)); } catch {}
  }
}
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });

/// Bittet den Browser, die Daten nicht automatisch zu löschen.
export async function requestPersistence() {
  try { if (navigator.storage?.persist) return await navigator.storage.persist(); } catch {}
  return false;
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function emptyState() {
  return { schema: SCHEMA, exercises: [], plans: [], sessions: [], bodyWeights: [], knownLibraryKeys: [] };
}

/// Einseitige Übungen (pro Seite, links und rechts). Von Sabrina per Liste festgelegt.
export const UNILATERAL_KEYS = ['abductorcable', 'bandabduction', 'adductorcable', 'clamshell', 'singlelegstand', 'hiphike', 'hipflexorcuff',
  'copenhagen', 'splitsquat', 'curtsylunge', 'pistolbalance', 'sidelunge', 'stepdown', 'singlecalf', 'singlebridge', 'singlehipthrust',
  'dumbbellrow', 'birddog', 'sideplank', 'sideplankdip', 'sideplankrotation', 'externalrotation', 'footarchband'];
/// Eigene Übungen ohne Schlüssel, die einseitig sind (nach Name).
export const UNILATERAL_NAMES = ['Knee to Wall', 'Soleus Slouch'];

/// Eingebaute Übungen, die seit Dezember 2026 mit Gewicht erfasst werden.
const WEIGHT_ADDED_KEYS = ['inclinecrunch', 'hiphike'];
const OWN_SYMBOLS = { 'knee to wall': 'fig.kneetowall', 'soleus slouch': 'fig.soleusslouch', 'weighted passes': 'fig.weightedpasses' };

/// Die Art „Gym“ heißt jetzt „Allgemein“; Bauch-Übungen daraus gehören zu „Rumpf“.
const CATEGORY_OVERRIDES = { singlehipthrust: 'Hüft-Stabi' }; // von Sabrina gewünscht
const mapCategory = (c, group, key) => (c === 'Gym' || !c ? (CATEGORY_OVERRIDES[key] || (group === 'Bauch' ? 'Rumpf' : 'Allgemein')) : c);

function exerciseFromTemplate(t) {
  return {
    id: uid(), name: t.name, muscleGroup: t.group, category: mapCategory(t.category, t.group, t.key), symbolName: t.symbol, isUnilateral: UNILATERAL_KEYS.includes(t.key),
    image: null, notes: '', isTimed: t.isTimed, usesMinutes: t.usesMinutes, usesWeight: t.usesWeight,
    guideKey: t.key, createdAt: Date.now(),
  };
}

/// Neue eingebaute Übungen, die beim Nachtragen auch ans Ende eines vorhandenen Plans kommen.
const PLANS_ADDED = ['Klettern']; // neue eingebaute Pläne, einmalig zusammen mit ihrer Übung angelegt
const PLAN_ADDITIONS = { toeraise: 'Physio Fuß', footarchband: 'Physio Fuß' };

/// Erster Start: eingebaute Übungen und Pläne anlegen. Später: neue eingebaute Übungen nachtragen,
/// ohne vom Nutzer gelöschte zurückzuholen.
export function seedOrUpdate(state, lib) {
  const allKeys = lib.exercises.map((t) => t.key);
  if (!state.seeded) {
    const byKey = {};
    for (const t of lib.exercises) {
      const e = exerciseFromTemplate(t);
      state.exercises.push(e);
      byKey[t.key] = e;
    }
    for (const p of lib.plans) state.plans.push(makePlan(p, byKey, lib));
    state.seeded = true;
  } else {
    const known = new Set(state.knownLibraryKeys?.length ? state.knownLibraryKeys : lib.firstVersionKeys);
    const existing = new Set(state.exercises.map((e) => e.guideKey)), added = {};
    for (const t of lib.exercises) {
      if (known.has(t.key) || existing.has(t.key)) continue;
      const e = exerciseFromTemplate(t);
      state.exercises.push(e);
      added[t.key] = e;
      const plan = state.plans.find((p) => p.name === PLAN_ADDITIONS[t.key]);
      if (plan) plan.items.push({ id: uid(), order: Math.max(-1, ...plan.items.map((i) => i.order)) + 1, weight: 0, sets: t.sets, reps: t.reps, duration: t.duration, exerciseId: e.id });
    }
    for (const p of lib.plans)
      if (PLANS_ADDED.includes(p.name) && p.keys.every((k) => added[k]) && !state.plans.some((x) => x.name.trim().toLowerCase() === p.name.toLowerCase())) state.plans.push(makePlan(p, added, lib));
  }
  state.knownLibraryKeys = allKeys;
  migrate(state);
}

/// Ältere Daten umstellen: Werte pro Satz, keine Art „Gym“, einseitige Übungen.
export function migrate(state) {
  for (const s of state.sessions) {
    for (const e of s.entries) {
      if (!e.sets) {
        const done = e.setsDone || [];
        e.sets = done.map((d) => ({ done: !!d, reps: e.reps, weight: e.weight, duration: e.duration }));
        if (!e.sets.length) e.sets = [{ done: false, reps: e.reps, weight: e.weight, duration: e.duration }];
        delete e.setsDone;
      }
      e.isUnilateral ??= false;
    }
  }
  for (const e of state.exercises) {
    e.category = mapCategory(e.category, e.muscleGroup, e.guideKey);
    e.isUnilateral ??= false;
  }
  if (!state.unilateralV1) {
    for (const e of state.exercises)
      if (UNILATERAL_KEYS.includes(e.guideKey) || UNILATERAL_NAMES.includes(e.name)) e.isUnilateral = true;
    state.unilateralV1 = true;
  }
  // Einmalig: Übungen, die nachträglich ein Gewicht bekommen haben (auch in gerade laufenden Trainings).
  if (!state.weightV1) {
    const ids = new Set();
    for (const e of state.exercises) if (WEIGHT_ADDED_KEYS.includes(e.guideKey)) { e.usesWeight = true; ids.add(e.id); }
    for (const s of state.sessions) if (!s.isFinished) for (const en of s.entries) if (ids.has(en.exerciseId)) en.usesWeight = true;
    state.weightV1 = true;
  }
  // Einmalig: eigene Übungen bekommen ihr gezeichnetes Symbol (danach frei änderbar).
  if (!state.symbolsV1) {
    for (const e of state.exercises) {
      const symbol = !e.guideKey && OWN_SYMBOLS[e.name.trim().toLowerCase()];
      if (symbol) e.symbolName = symbol;
    }
    state.symbolsV1 = true;
  }
  syncCardio(state);
  syncClimbing(state);
  state.schema = SCHEMA;
}

/// Cardio wird nur in Minuten erfasst, ohne Sätze. Gespeicherte Trainings bleiben unverändert (nur markiert),
/// laufende Trainings bekommen eine einzige Zeile. Darf beliebig oft laufen.
export function syncCardio(state) {
  const cardio = new Set();
  const minutes = (sec) => (sec >= 60 ? sec : 1200);
  for (const e of state.exercises) {
    if (e.category !== 'Cardio') continue;
    cardio.add(e.id);
    Object.assign(e, { isTimed: true, usesMinutes: true, usesWeight: false, isUnilateral: false });
  }
  for (const p of state.plans) for (const it of p.items) if (cardio.has(it.exerciseId)) it.duration = minutes(it.duration);
  for (const s of state.sessions) {
    for (const en of s.entries) {
      const is = cardio.has(en.exerciseId);
      if (is && !s.isFinished) {
        Object.assign(en, { isTimed: true, usesMinutes: true, usesWeight: false, isUnilateral: false });
        if (en.sets.length !== 1 || en.sets[0].side || en.sets[0].duration < 60) {
          const done = en.sets.filter((x) => x.done);
          const sec = done.length ? done.reduce((a, x) => a + x.duration, 0) : en.sets[0]?.duration ?? en.duration;
          en.sets = [{ done: done.length > 0, reps: en.reps, weight: 0, duration: minutes(sec) }];
        }
      }
      // Gelöschte Übungen behalten ihre Markierung; ohne Markierung zählen Minuten-Übungen als Cardio.
      if (en.exerciseId) en.isCardio = is && !!en.isTimed;
      else en.isCardio ??= !!(en.isTimed && en.usesMinutes && !en.isUnilateral);
    }
  }
}

/// Klettern wird nur abgehakt: eine Zeile, ohne Gewicht, Zeit und Seiten. Gespeicherte Trainings werden nur markiert.
export function syncClimbing(state) {
  const climbing = new Set();
  for (const e of state.exercises) {
    if (e.category !== 'Klettern') continue;
    climbing.add(e.id);
    Object.assign(e, { isTimed: false, usesMinutes: false, usesWeight: false, isUnilateral: false });
  }
  for (const s of state.sessions) {
    for (const en of s.entries) {
      if (en.exerciseId) en.isClimb = climbing.has(en.exerciseId);
      if (!en.isClimb || s.isFinished) continue;
      Object.assign(en, { isTimed: false, usesMinutes: false, usesWeight: false, isUnilateral: false });
      if (en.sets.length !== 1 || en.sets[0].side) en.sets = [{ done: en.sets.some((x) => x.done), reps: 1, weight: 0, duration: 0, grade: en.sets.find((x) => x.grade)?.grade || '' }];
    }
  }
}

function makePlan(p, byKey, lib) {
  const plan = { id: uid(), name: p.name, createdAt: Date.now(), weeklyTarget: 0, items: [] };
  p.keys.forEach((key, index) => {
    const e = byKey[key], t = lib.exercises.find((x) => x.key === key);
    if (!e || !t) return;
    plan.items.push({ id: uid(), order: index, weight: 0, sets: p.sets ?? t.sets, reps: t.reps, duration: t.duration, exerciseId: e.id });
  });
  return plan;
}

/// Prüft eine Sicherungsdatei grob, bevor sie die aktuellen Daten ersetzt.
export function validateBackup(obj) {
  if (!obj || typeof obj !== 'object') return 'Die Datei ist keine Muskelkater-Sicherung.';
  const data = obj.app === 'GymTracker' ? obj.data : obj;
  if (!Array.isArray(data?.exercises) || !Array.isArray(data?.plans) || !Array.isArray(data?.sessions))
    return 'Die Datei ist keine Muskelkater-Sicherung.';
  return null;
}

// app bleibt 'GymTracker', damit alte und neue Sicherungen in jeder Version ladbar sind.
export function backupPayload(state) {
  return { app: 'GymTracker', exportedAt: new Date().toISOString(), data: state };
}

export function normalizeImported(obj) {
  const data = obj.app === 'GymTracker' ? obj.data : obj;
  const s = Object.assign(emptyState(), data);
  s.bodyWeights ||= [];
  s.seeded = true;
  return s;
}
