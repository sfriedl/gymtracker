// Punkte, Level, Erfolge und Hinweise des Coaches – 1:1 aus Coach.swift übertragen.
// Alles wird aus den gespeicherten Trainings berechnet, es gibt keinen eigenen Punktestand.

export const RULES = {
  pointsPerSet: 1, completeBonus: 5, recordBonus: 5, moreThanUsualBonus: 10, usualWeeks: 4,
  pauseReminderDays: 4, exerciseReminderDays: 14, planReminderDays: 10,
};

const THRESHOLDS = [0, 100, 250, 500, 800, 1200, 1700, 2300, 3000, 4000, 5000];
const NAMES = ['Warm-up', 'Am Start', 'Dranbleiben', 'In Fahrt', 'Routine', 'Kraft',
  'Durchhaltevermögen', 'Fels in der Brandung', 'Kraftpaket', 'Maschine', 'Legende'];

export function levelFor(points) {
  let i = 0;
  THRESHOLDS.forEach((t, idx) => { if (points >= t) i = idx; });
  const next = i + 1 < THRESHOLDS.length ? THRESHOLDS[i + 1] : null;
  return {
    number: i + 1, name: NAMES[i], minPoints: THRESHOLDS[i], nextPoints: next,
    progress: next == null ? 1 : (points - THRESHOLDS[i]) / (next - THRESHOLDS[i]),
  };
}

// --- Datumshilfen (Woche beginnt am Montag, wie im deutschen Kalender) ---
export const DAY = 86400000;
export function startOfDay(t) { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
export function startOfWeek(t) {
  const d = new Date(startOfDay(t));
  const wd = (d.getDay() + 6) % 7; // Montag = 0
  d.setDate(d.getDate() - wd);
  return d.getTime();
}
export function addWeeks(t, n) { const d = new Date(t); d.setDate(d.getDate() + 7 * n); return d.getTime(); }
export function daysBetween(a, b) { return Math.round((startOfDay(b) - startOfDay(a)) / DAY); }

// --- Modell-Helfer ---
// Ein Eintrag hat pro Satz eigene Werte: sets = [{done, reps, weight, duration, side?}].
export const completedSets = (e) => e.sets.filter((x) => x.done).length;
export const isComplete = (e) => e.sets.length > 0 && e.sets.every((x) => x.done);
export const sessionCompleted = (s) => s.entries.reduce((a, e) => a + completedSets(e), 0);
/// Fortschritt getrennt nach Sätzen und Cardio-Minuten.
export function sessionAmounts(s) {
  const r = { sets: 0, setsTotal: 0, cardio: 0, sec: 0, secTotal: 0, climbs: 0, climbsTotal: 0, grades: [] };
  for (const e of s.entries) {
    if (e.isClimb) {
      r.climbs += completedSets(e); r.climbsTotal += e.sets.length;
      for (const x of e.sets) if (x.done && x.grade) r.grades.push(x.grade);
    } else if (e.isCardio) {
      r.cardio += completedSets(e);
      for (const x of e.sets) { r.secTotal += x.duration; if (x.done) r.sec += x.duration; }
    } else { r.sets += completedSets(e); r.setsTotal += e.sets.length; }
  }
  return r;
}
export const sessionTotal = (s) => s.entries.reduce((a, e) => a + e.sets.length, 0);

/// Bester Satz: höchstes Gewicht (bei Gleichstand mehr Wiederholungen), bei Zeitübungen längste Dauer,
/// ohne Gewicht meiste Wiederholungen. Zählt nur abgehakte Sätze, sonst alle.
export function bestSet(e) {
  const pool = e.sets.filter((x) => x.done);
  const list = pool.length ? pool : e.sets;
  if (!list.length) return { reps: 0, weight: 0, duration: 0 };
  // Cardio kennt keine Sätze: es zählen alle Minuten zusammen (ältere Einträge können mehrere Sätze haben).
  if (e.isCardio) return { ...list[0], duration: list.reduce((a, x) => a + x.duration, 0) };
  const score = (x) => {
    if (e.usesWeight && x.weight > 0) return [x.weight, e.isTimed ? x.duration : x.reps];
    if (e.isTimed) return [x.duration, 0];
    return [x.reps, 0];
  };
  return list.reduce((b, x) => {
    const a = score(x), c = score(b);
    return a[0] > c[0] || (a[0] === c[0] && a[1] > c[1]) ? x : b;
  });
}
export function progressValue(e) {
  if (e.isClimb) return 0; // Schwierigkeitsgrade sind freier Text und nicht vergleichbar: kein Bestwert
  const b = bestSet(e);
  if (e.usesWeight && b.weight > 0) return b.weight;
  if (e.isTimed) return e.usesMinutes ? b.duration / 60 : b.duration;
  return b.reps;
}

/// Abgeschlossene Einträge einer Übung (mind. ein Satz), ältestes zuerst – mit Datum.
export function finishedEntries(state, exerciseId) {
  const list = [];
  for (const s of state.sessions) {
    if (!s.isFinished) continue;
    for (const e of s.entries) if (e.exerciseId === exerciseId && completedSets(e) > 0) list.push({ ...e, best: bestSet(e), date: s.startDate });
  }
  return list.sort((a, b) => a.date - b.date);
}

export function planLastTrained(state, plan) {
  let last = null;
  for (const s of state.sessions) if (s.isFinished && s.planId === plan.id && (last == null || s.startDate > last)) last = s.startDate;
  return last;
}

export function report(state, now = Date.now(), excludingId = null) {
  const plans = state.plans, exercises = state.exercises;
  const sessions = state.sessions.filter((s) => s.isFinished && s.id !== excludingId).sort((a, b) => a.startDate - b.startDate);
  const r = {
    scores: [], goalWeekCount: 0, planGoals: [], aboveUsualWeekStarts: [], thisWeekExercises: 0, usualExercises: null,
    thisWeekCount: 0, streak: 0, longestStreak: 0, totalSets: 0, totalRecords: 0, messages: [], badges: [],
  };

  const best = {};
  for (const s of sessions) {
    const records = [];
    for (const e of [...s.entries].sort((a, b) => a.order - b.order)) {
      if (completedSets(e) === 0) continue;
      // Gewicht und Wiederholungen getrennt vergleichen; das erste Mal mit Gewicht ist ein Bestwert.
      const v = progressValue(e), b = (best[e.exerciseName] ||= {});
      const kind = e.usesWeight && bestSet(e).weight > 0 ? 'weight' : 'plain';
      if (b[kind] != null ? v > b[kind] : kind === 'weight' && b.plain != null) records.push(e.exerciseName);
      b[kind] = Math.max(v, b[kind] ?? v);
    }
    const allDone = s.entries.length > 0 && s.entries.every(isComplete);
    const sets = sessionCompleted(s);
    const score = { id: s.id, date: s.startDate, planName: s.planName, sets, allDone, records };
    score.setPoints = sets * RULES.pointsPerSet;
    score.completePoints = allDone ? RULES.completeBonus : 0;
    score.recordPoints = records.length * RULES.recordBonus;
    score.total = score.setPoints + score.completePoints + score.recordPoints;
    r.scores.push(score);
    r.totalSets += sets;
    r.totalRecords += records.length;
  }

  const goalPlans = plans.filter((p) => p.weeklyTarget > 0);
  const perWeek = new Map(), perWeekPlan = new Map(), exPerWeek = new Map();
  for (const s of sessions) {
    const w = startOfWeek(s.startDate);
    perWeek.set(w, (perWeek.get(w) || 0) + 1);
    exPerWeek.set(w, (exPerWeek.get(w) || 0) + s.entries.filter((e) => completedSets(e) > 0).length);
    const plan = plans.find((p) => p.id === s.planId) || plans.find((p) => p.name === s.planName);
    if (plan) {
      const m = perWeekPlan.get(w) || {};
      m[plan.id] = (m[plan.id] || 0) + 1;
      perWeekPlan.set(w, m);
    }
  }
  const goalMet = (w) => {
    if (!goalPlans.length) return false;
    const c = perWeekPlan.get(w) || {};
    return goalPlans.every((p) => (c[p.id] || 0) >= p.weeklyTarget);
  };
  r.goalWeekCount = [...perWeek.keys()].filter(goalMet).length;
  const thisWeek = startOfWeek(now);
  r.thisWeekCount = perWeek.get(thisWeek) || 0;
  r.planGoals = goalPlans.map((p) => {
    const done = (perWeekPlan.get(thisWeek) || {})[p.id] || 0;
    return { plan: p, target: p.weeklyTarget, done, isMet: done >= p.weeklyTarget, remaining: Math.max(0, p.weeklyTarget - done) };
  });
  r.weekGoalMet = r.planGoals.length > 0 && r.planGoals.every((g) => g.isMet);

  const usual = (w) => {
    const prev = [];
    for (let o = 1; o <= RULES.usualWeeks; o++) { const c = exPerWeek.get(addWeeks(w, -o)); if (c > 0) prev.push(c); }
    return prev.length ? prev.reduce((a, b) => a + b, 0) / prev.length : null;
  };
  for (const [w, c] of exPerWeek) {
    if (c > 0) { const avg = usual(w); if (avg != null && c > avg) r.aboveUsualWeekStarts.push(w); }
  }
  r.thisWeekExercises = exPerWeek.get(thisWeek) || 0;
  r.usualExercises = usual(thisWeek);

  let ws = goalMet(thisWeek) ? thisWeek : addWeeks(thisWeek, -1);
  while (goalMet(ws)) { r.streak++; ws = addWeeks(ws, -1); }
  let run = 0, prev = null;
  for (const w of [...perWeek.keys()].filter(goalMet).sort((a, b) => a - b)) {
    run = prev != null && addWeeks(prev, 1) === w ? run + 1 : 1;
    r.longestStreak = Math.max(r.longestStreak, run);
    prev = w;
  }

  r.sessionPoints = r.scores.reduce((a, s) => a + s.total, 0);
  r.weekBonusPoints = r.aboveUsualWeekStarts.length * RULES.moreThanUsualBonus;
  r.totalPoints = r.sessionPoints + r.weekBonusPoints;
  r.level = levelFor(r.totalPoints);
  r.badges = badges(r, sessions.length);
  r.messages = messages(r, state, sessions, now);
  return r;
}

function badges(r, n) {
  const list = [{ id: 'first', title: 'Erstes Training', detail: 'Das erste Training abgeschlossen', icon: 'flag', achieved: n >= 1 }];
  for (const c of [10, 25, 50, 100])
    list.push({ id: 'sessions' + c, title: `${c} Trainings`, detail: `${c} Trainings abgeschlossen`, icon: c >= 50 ? 'trophy' : 'star', achieved: n >= c });
  list.push(
    { id: 'week', title: 'Wochenziel', detail: 'Zum ersten Mal das Wochenziel erreicht', icon: 'target', achieved: r.goalWeekCount >= 1 },
    { id: 'streak4', title: '4 Wochen am Stück', detail: '4 Wochen in Folge das Wochenziel erreicht', icon: 'flame', achieved: r.longestStreak >= 4 },
    { id: 'record1', title: 'Erster Rekord', detail: 'Eine Übung zum ersten Mal gesteigert', icon: 'circle-arrow-up', achieved: r.totalRecords >= 1 },
    { id: 'record10', title: '10 Rekorde', detail: '10 persönliche Bestwerte', icon: 'medal', achieved: r.totalRecords >= 10 },
    { id: 'sets500', title: '500 Sätze', detail: '500 Sätze abgehakt', icon: 'badge-check', achieved: r.totalSets >= 500 },
  );
  return list;
}

const fmt1 = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

function messages(r, state, sessions, now) {
  const list = [];
  const last = sessions[sessions.length - 1];
  if (!last) {
    return [{ icon: 'hand', tint: 'orange', title: 'Willkommen!',
      text: 'Starte dein erstes Training in einem Plan. Für jeden Satz, jedes Cardio und Klettern, jeden neuen Bestwert und Wochen mit mehr Übungen als sonst bekommst du Punkte. Leg oben fest, welcher Plan wie oft pro Woche dran sein soll.' }];
  }
  const today = startOfDay(now);
  const since = daysBetween(last.startDate, now);
  if (since === 0) list.push({ icon: 'thumbs-up', tint: 'green', title: 'Stark, heute schon trainiert!', text: 'Gönn deinem Körper jetzt Erholung – die gehört zum Fortschritt dazu.' });
  else if (since >= RULES.pauseReminderDays) list.push({ icon: 'alarm-clock', tint: 'red', title: 'Zeit für ein Comeback', text: `Dein letztes Training ist ${since} Tage her. Schon eine kurze Einheit bringt dich wieder in den Rhythmus.` });

  if (r.weekGoalMet) list.push({ icon: 'target', tint: 'green', title: 'Wochenziel geschafft 🎉', text: 'Alle Pläne mit Ziel sind diese Woche erledigt. Gut gemacht!' });
  else if (r.planGoals.length) {
    const open = r.planGoals.filter((g) => !g.isMet);
    const remaining = open.reduce((a, g) => a + g.remaining, 0);
    const weekEnd = addWeeks(startOfWeek(now), 1);
    const daysLeft = Math.max(1, Math.round((weekEnd - today) / DAY));
    const tight = remaining >= daysLeft;
    list.push({ icon: tight ? 'circle-x' : 'calendar', tint: tight ? 'orange' : 'blue',
      title: tight ? 'Wochenziel wird knapp' : `Noch ${remaining} bis zum Wochenziel`,
      text: `Noch offen: ${open.map((g) => `${g.plan.name} ${g.remaining}×`).join(', ')}. Noch ${daysLeft} ${daysLeft === 1 ? 'Tag' : 'Tage'} diese Woche.` });
  }

  if (r.usualExercises != null) {
    const avg = r.usualExercises, u = fmt1.format(avg);
    if (r.thisWeekExercises > avg)
      list.push({ icon: 'trending-up', tint: 'green', title: 'Mehr als sonst 💪', text: `${r.thisWeekExercises} Übungen diese Woche, sonst im Schnitt ${u}. +${RULES.moreThanUsualBonus} Bonuspunkte!` });
    else if (r.thisWeekExercises > 0) {
      const missing = Math.floor(avg) + 1 - r.thisWeekExercises;
      list.push({ icon: 'chart-bar', tint: 'blue', title: `Noch ${missing} Übung${missing === 1 ? '' : 'en'} bis zum Bonus`, text: `${r.thisWeekExercises} Übungen diese Woche, sonst im Schnitt ${u}. Mehr als sonst gibt +${RULES.moreThanUsualBonus} Punkte.` });
    }
  }

  if (r.streak >= 2) list.push({ icon: 'flame', tint: 'orange', title: `${r.streak} Wochen in Folge 🔥`, text: `Du hältst dein Wochenziel seit ${r.streak} Wochen. Weiter so!` });

  const last7 = sessions.filter((s) => s.startDate >= now - 7 * DAY).length;
  const weekly = r.planGoals.reduce((a, g) => a + g.target, 0);
  if (weekly > 0 && last7 > weekly && last7 >= 3)
    list.push({ icon: 'heart-pulse', tint: 'pink', title: 'Besonders fleißig!', text: `${last7} Trainings in den letzten 7 Tagen – mehr als dein Ziel. Plane auch Ruhetage ein, damit sich Muskeln und Gelenke erholen.` });

  const ls = r.scores[r.scores.length - 1];
  if (ls && ls.records.length && Math.floor((now - ls.date) / DAY) <= 3)
    list.push({ icon: 'circle-arrow-up', tint: 'green', title: ls.records.length === 1 ? 'Neuer Bestwert!' : `${ls.records.length} neue Bestwerte!`, text: `Gesteigert: ${ls.records.slice(0, 3).join(', ')}.` });

  const planEx = new Set(state.plans.flatMap((p) => p.items.map((i) => i.exerciseId)));
  const stale = [];
  for (const ex of state.exercises) {
    if (!planEx.has(ex.id)) continue;
    const fe = finishedEntries(state, ex.id);
    if (!fe.length) continue;
    const days = daysBetween(fe[fe.length - 1].date, now);
    if (days >= RULES.exerciseReminderDays) stale.push([ex, days]);
  }
  stale.sort((a, b) => b[1] - a[1]);
  for (const [ex, days] of stale.slice(0, 3))
    list.push({ icon: 'history', tint: 'purple', title: `Mal wieder: ${ex.name}`, text: `Zuletzt vor ${days} Tagen gemacht.`, exerciseId: ex.id });

  for (const p of state.plans) {
    const lt = planLastTrained(state, p);
    if (lt == null) continue;
    const days = daysBetween(lt, now);
    if (days >= RULES.planReminderDays)
      list.push({ icon: 'clipboard-list', tint: 'teal', title: `Plan „${p.name}“ wartet`, text: `Seit ${days} Tagen nicht trainiert.`, planId: p.id });
  }
  return list;
}

export function cheer(score) {
  if (score.records.length) return 'Neue Bestwerte – du wirst stärker!';
  if (score.allDone) return 'Alles abgehakt. Sauber durchgezogen!';
  if (score.sets >= 10) return 'Starke Einheit, gut gemacht!';
  return 'Jedes Training zählt. Gut, dass du da warst!';
}
