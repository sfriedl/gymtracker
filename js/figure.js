// Strichfiguren-Animationen der eingebauten Übungen.
// Die Keyframes stammen 1:1 aus der iOS-App (FigureAnimation.swift / ExerciseLibrary*.swift,
// per tools/DumpAnimations.swift nach data/library.json exportiert). Hier wird nur gezeichnet.

const LIMB = 0.058, TORSO = 0.095;

export const STYLES = {
  card: () => {
    const dark = matchMedia('(prefers-color-scheme: dark)').matches;
    return {
      front: dark ? '#f2f2f7' : '#1c1c1e', back: dark ? '#8e8e93' : '#9e9e9e',
      prop: 'rgba(142,142,147,0.3)', gear: dark ? '#aeaeb2' : '#737373', accent: '#ff9500', highlight: true,
    };
  },
  thumbnail: () => ({
    front: '#ffffff', back: 'rgba(255,255,255,0.6)', prop: 'rgba(255,255,255,0.3)',
    gear: 'rgba(255,255,255,0.85)', accent: '#ffffff', highlight: false,
  }),
};

function lerpPose(a, b, t) {
  const r = {};
  for (const j of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const p = a[j] || b[j], q = b[j] || a[j];
    r[j] = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  }
  return r;
}

export function poseAt(anim, progress) {
  const frames = anim.frames;
  if (!frames.length) return {};
  let prev = frames[0];
  for (let i = 1; i < frames.length; i++) {
    const f = frames[i];
    if (progress <= f[0]) {
      const span = f[0] - prev[0];
      const raw = span > 0 ? Math.min(1, Math.max(0, (progress - prev[0]) / span)) : 1;
      return lerpPose(prev[1], f[1], raw * raw * (3 - 2 * raw));
    }
    prev = f;
  }
  return prev[1];
}

export function progressAt(anim, ms) {
  const d = anim.duration;
  return ((ms / 1000) % d) / d;
}

/// Nahaufnahme eines Fußes von der Seite.
function drawFoot(ctx, J, side, style) {
  const [shin, ankle, heel, arch, ball, toe] = ['shin', 'ankle', 'heel', 'arch', 'ball', 'toe'].map(J);
  const stroke = (color, width, path) => {
    ctx.beginPath(); path(); ctx.strokeStyle = color; ctx.lineWidth = width * side; ctx.stroke();
  };
  // Unterschenkel, Ferse und Fußrücken
  stroke(style.front, 0.13, () => { ctx.moveTo(...shin); ctx.lineTo(...ankle); });
  stroke(style.front, 0.12, () => { ctx.moveTo(...ankle); ctx.lineTo(...heel); });
  stroke(style.front, 0.1, () => { ctx.moveTo(...ankle); ctx.quadraticCurveTo(arch[0], arch[1] - 0.05 * side, ...ball); });
  // Fußsohle mit Gewölbe
  stroke(style.front, 0.07, () => { ctx.moveTo(heel[0], heel[1] + 0.025 * side); ctx.quadraticCurveTo(arch[0], arch[1], ball[0], ball[1] + 0.015 * side); });
  // Fußkörper ausfüllen
  ctx.beginPath(); ctx.moveTo(...ankle); ctx.quadraticCurveTo(arch[0], arch[1] - 0.05 * side, ...ball);
  ctx.quadraticCurveTo(arch[0], arch[1], heel[0], heel[1] + 0.025 * side); ctx.closePath(); ctx.fillStyle = style.front; ctx.fill();
  // Zehen: die kleinen liegen hinter dem großen Zeh
  stroke(style.back, 0.06, () => { const o = J('toesOther'); ctx.moveTo(...ball); ctx.lineTo(...o); });
  stroke(style.front, 0.07, () => { ctx.moveTo(...ball); ctx.lineTo(...toe); });
}

export function drawFigure(ctx, anim, pose, style, w, h) {
  const full = Math.min(w, h);
  const ox = (w - full) / 2, oy = (h - full) / 2;
  const z = anim.zoom || 1;
  const side = full * z;
  const P = (pt) => [ox + (0.5 + (pt[0] - 0.5) * z) * full, oy + (0.98 + (pt[1] - 0.98) * z) * full];
  const J = (j) => P(pose[j] || [0, 0]);
  const M = (m) => {
    const a = pose[m.from] || [0, 0], b = pose[m.to] || [0, 0];
    return P([a[0] + (b[0] - a[0]) * m.t, a[1] + (b[1] - a[1]) * m.t]);
  };
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const line = (a, b, width, color) => {
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
    ctx.strokeStyle = color; ctx.lineWidth = width * side; ctx.stroke();
  };
  const chain = (joints, width, color) => {
    const av = joints.filter((j) => pose[j]);
    if (av.length < 2) return;
    ctx.beginPath();
    const s = J(av[0]); ctx.moveTo(s[0], s[1]);
    for (const j of av.slice(1)) { const p = J(j); ctx.lineTo(p[0], p[1]); }
    ctx.strokeStyle = color; ctx.lineWidth = width * side; ctx.stroke();
  };
  const disc = (c, r, color) => {
    ctx.beginPath(); ctx.arc(c[0], c[1], r * side, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
  };
  const rrect = (x, y, rw, rh, rad, color) => {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, rw, rh, rad); else ctx.rect(x, y, rw, rh);
    ctx.fillStyle = color; ctx.fill();
  };
  const capsule = (c, cw, ch, color) =>
    rrect(c[0] - cw * side / 2, c[1] - ch * side / 2, cw * side, ch * side, Math.min(cw, ch) * side / 2, color);

  for (const pr of anim.props) {
    if (pr.k === 'floor') line(P([0.03, pr.y]), P([0.97, pr.y]), 0.012, style.prop);
    else if (pr.k === 'box') { const o = P([pr.x, pr.y]); rrect(o[0], o[1], pr.w * side, pr.h * side, 0.015 * side, style.prop); }
    else if (pr.k === 'line') line(P(pr.a), P(pr.b), pr.w, style.prop);
    else if (pr.k === 'circle') disc(P(pr.c), pr.r, style.prop);
  }
  for (const g of anim.gear) {
    if (g.k === 'cable') { line(P(g.p), M(g.m), 0.01, style.gear); disc(P(g.p), 0.022, style.gear); }
    else if (g.k === 'rod') line(J(g.a), P(g.b), g.w, style.gear);
    else if (g.k === 'bar') line(P([g.x1, g.y]), P([g.x2, g.y]), 0.022, style.gear);
    else if (g.k === 'board') {
      const c = M(g.m); const top = [c[0], c[1] + 0.035 * side];
      capsule(top, 0.26, 0.025, style.gear);
      disc([top[0], top[1] + 0.03 * side], 0.035, style.gear);
    }
  }

  if (pose.shin) drawFoot(ctx, J, side, style);
  else {
  chain(['shoulderBack', 'elbowBack', 'handBack'], LIMB, style.back);
  chain(['hipBack', 'kneeBack', 'footBack', 'toeBack'], LIMB, style.back);
  if (pose.spine) { // runder Rücken
    const n = J('neck'), c = J('spine'), p = J('pelvis');
    ctx.beginPath(); ctx.moveTo(n[0], n[1]); ctx.quadraticCurveTo(c[0], c[1], p[0], p[1]);
    ctx.strokeStyle = style.front; ctx.lineWidth = TORSO * side; ctx.stroke();
  } else chain(['neck', 'pelvis'], TORSO, style.front);
  chain(['shoulderBack', 'shoulderFront'], LIMB * 1.2, style.front);
  chain(['hipBack', 'pelvis', 'hipFront'], LIMB * 1.35, style.front);
  chain(['hipFront', 'kneeFront', 'footFront', 'toeFront'], LIMB, style.front);
  chain(['shoulderFront', 'elbowFront', 'handFront'], LIMB, style.front);
  disc(J('head'), 0.06, style.front);
  }

  for (const g of anim.gear) {
    if (g.k === 'plate') { const c = M(g.m); disc(c, g.m.r, style.gear); disc(c, g.m.r * 0.25, style.front); }
    else if (g.k === 'dumbbell') {
      const c = M(g.m);
      capsule(c, 0.11, 0.03, style.gear);
      capsule([c[0] - 0.045 * side, c[1]], 0.03, 0.07, style.gear);
      capsule([c[0] + 0.045 * side, c[1]], 0.03, 0.07, style.gear);
    } else if (g.k === 'kettlebell') {
      const c = M(g.m);
      disc([c[0], c[1] + 0.055 * side], 0.05, style.gear);
      line([c[0] - 0.025 * side, c[1]], [c[0] + 0.025 * side, c[1]], 0.02, style.gear);
    } else if (g.k === 'cuff') capsule(M(g.m), 0.085, 0.055, style.accent);
    else if (g.k === 'band') line(M(g.a), M(g.b), 0.02, style.accent);
    else if (g.k === 'pad') disc(M(g.m), g.m.r, style.gear);
    else if (g.k === 'handle') line(M(g.a), M(g.b), 0.022, style.gear);
  }

  if (style.highlight && anim.highlight) {
    const c = M(anim.highlight), r = anim.highlight.r * side;
    const grad = ctx.createRadialGradient(c[0], c[1], 0, c[0], c[1], r);
    grad.addColorStop(0, 'rgba(255,149,0,0.9)');
    grad.addColorStop(1, 'rgba(255,149,0,0)');
    ctx.beginPath(); ctx.arc(c[0], c[1], r, 0, Math.PI * 2); ctx.fillStyle = grad; ctx.fill();
  }
}

/// Zeichnet in ein Canvas, passend zur Pixeldichte.
export function paint(canvas, anim, progress, styleName) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  drawFigure(ctx, anim, poseAt(anim, progress), STYLES[styleName](), w, h);
}

const thumbCache = new Map();
/// Standbild als Bild-URL (für Listen), zwischengespeichert.
export function thumbnailURL(anim, key, px = 96) {
  const id = key + ':' + px;
  if (thumbCache.has(id)) return thumbCache.get(id);
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const ctx = c.getContext('2d');
  drawFigure(ctx, anim, poseAt(anim, anim.thumb), STYLES.thumbnail(), px, px);
  const url = c.toDataURL('image/png');
  thumbCache.set(id, url);
  return url;
}
