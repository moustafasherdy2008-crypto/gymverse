/* rig.js — reusable 2D skeletal rig.
   Model space: metres, y up, figure faces +x. Rendered inside a group flipped to SVG space. */

const L = {
  spine: 0.48, neck: 0.10, headR: 0.105,
  upper: 0.29, fore: 0.26,
  thigh: 0.45, shin: 0.44, foot: 0.20, heel: 0.055
};

const rad = d => (d * Math.PI) / 180;

function ik(s, t, l1, l2, sign) {
  let dx = t[0] - s[0], dy = t[1] - s[1];
  let d = Math.hypot(dx, dy) || 1e-6;
  const maxd = l1 + l2 - 0.004;
  const mind = Math.abs(l1 - l2) + 0.004;
  const dcl = Math.min(Math.max(d, mind), maxd);
  const ux = dx / d, uy = dy / d;
  const a = (l1 * l1 - l2 * l2 + dcl * dcl) / (2 * dcl);
  const h = Math.sqrt(Math.max(l1 * l1 - a * a, 0));
  const px = -uy, py = ux;
  return [s[0] + ux * a + sign * px * h, s[1] + uy * a + sign * py * h];
}

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k];

export function resolve(p) {
  const hips = p.hips;
  const t = rad(p.torso || 0);
  const up = [Math.sin(t), Math.cos(t)];
  const fwd = [Math.cos(t), -Math.sin(t)];
  const chest = add(hips, up, L.spine);
  const ht = rad((p.torso || 0) + (p.head || 0));
  const hup = [Math.sin(ht), Math.cos(ht)];
  const head = add(add(chest, hup, L.neck), hup, L.headR * 0.92);

  const sh = add(add(chest, up, -0.035), fwd, 0.02);
  const handTarget = (abs, rel, depth) => {
    let base;
    if (abs) base = abs;
    else if (rel) base = add(add(chest, fwd, rel[0]), up, rel[1]);
    else base = add(sh, up, -(L.upper + L.fore));
    return [base[0] + depth, base[1]];
  };
  const handN = handTarget(p.handN, p.armN, 0.012);
  const handF = handTarget(p.handF, p.armF, -0.05);
  const shF = [sh[0] - 0.05, sh[1]];
  const eN = ik(sh, handN, L.upper, L.fore, p.elbowN == null ? -1 : p.elbowN);
  const eF = ik(shF, handF, L.upper, L.fore, p.elbowF == null ? -1 : p.elbowF);
  const tail = (el, t) => {
    const dx = t[0] - el[0], dy = t[1] - el[1], d = Math.hypot(dx, dy) || 1;
    return [el[0] + (dx / d) * L.fore, el[1] + (dy / d) * L.fore];
  };
  const elbowN = eN, elbowF = eF;
  const handNa = tail(eN, handN), handFa = tail(eF, handF);

  const hipN = add(hips, fwd, 0.012);
  const hipF = add(hips, fwd, -0.05);
  const ankleT = (abs, depth) => abs
    ? [abs[0] + depth, abs[1]]
    : [hips[0] + depth, hips[1] - (L.thigh + L.shin)];
  const ankleN = ankleT(p.ankleN, 0.012);
  const ankleF = ankleT(p.ankleF, -0.05);
  const kneeN = ik(hipN, ankleN, L.thigh, L.shin, p.kneeN == null ? 1 : p.kneeN);
  const kneeF = ik(hipF, ankleF, L.thigh, L.shin, p.kneeF == null ? 1 : p.kneeF);
  const foot = (ankle, ang) => {
    const a = rad(ang || 0);
    const toe = [ankle[0] + Math.cos(a) * L.foot, ankle[1] + Math.sin(a) * L.foot];
    const heel = [ankle[0] - L.heel, ankle[1]];
    return [toe, heel];
  };
  const [toeN, heelN] = foot(ankleN, p.footN);
  const [toeF, heelF] = foot(ankleF, p.footF);

  return { hips, chest, head, headR: L.headR, sh, shF, elbowN, elbowF, handN: handNa, handF: handFa,
           hipN, hipF, kneeN, kneeF, ankleN, ankleF, toeN, toeF, heelN, heelF };
}

export function bbox(poses) {
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const p of poses) {
    const r = resolve(p);
    for (const k of ['hips','chest','head','elbowN','elbowF','handN','handF','kneeN','kneeF','ankleN','ankleF','toeN','toeF','heelN','heelF']) {
      const q = r[k];
      minX = Math.min(minX, q[0]); maxX = Math.max(maxX, q[0]);
      minY = Math.min(minY, q[1]); maxY = Math.max(maxY, q[1]);
    }
  }
  return { minX, maxX, minY, maxY };
}

const lerp = (a, b, t) => a + (b - a) * t;
const lerpP = (a, b, t) => (a && b ? [lerp(a[0], b[0], t), lerp(a[1], b[1], t)] : (t < 0.5 ? a : b));

export function mix(a, b, t) {
  const out = {};
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    if (k === 'eq' || k === 'label') { out[k] = t < 0.5 ? a[k] : b[k]; continue; }
    const va = a[k], vb = b[k];
    if (Array.isArray(va) && Array.isArray(vb)) out[k] = lerpP(va, vb, t);
    else if (typeof va === 'number' && typeof vb === 'number') out[k] = lerp(va, vb, t);
    else out[k] = t < 0.5 ? (va ?? vb) : (vb ?? va);
  }
  return out;
}

/* ---------------- easing ---------------- */
const smooth = t => t * t * (3 - 2 * t);
const smooth2 = t => t * t * t * (t * (6 * t - 15) + 10);

/* ---------------- shape helpers ----------------
   Shapes are authored in a limb-local frame: the bone runs along +x from 0 to len,
   +y is one side of the bone (mirrored per limb by the caller). */
const P2 = (n, f) => { const a = []; for (let i = 0; i <= n; i++) a.push(f(i / n)); return a; };
const pathOf = pts => 'M' + pts.map(p => (Math.round(p[0] * 1000) / 1000) + ',' + (Math.round(p[1] * 1000) / 1000)).join('L') + 'Z';

// tapered capsule: half-width w0 at the start, w1 at the end, bulge in the middle
function capsule(len, w0, w1, bulge, bias) {
  const b = bias || 0;
  const top = P2(10, t => [len * t, (w0 + (w1 - w0) * t) * (1 + (bulge || 0) * Math.sin(Math.PI * t)) + b * Math.sin(Math.PI * t)]);
  const bot = P2(10, t => [len * t, -(w0 + (w1 - w0) * t) * (1 + (bulge || 0) * Math.sin(Math.PI * t) * 0.8) + b * Math.sin(Math.PI * t)]);
  return pathOf(top.concat(bot.reverse()));
}

// muscle belly: lens shape between x0..x1, offset to +y by off, thickness th
function belly(x0, x1, off, th, k) {
  const n = 8, top = [], bot = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = x0 + (x1 - x0) * t;
    const s = Math.pow(Math.sin(Math.PI * t), k || 0.75);
    top.push([x, off + th * s]);
    bot.push([x, off - th * 0.42 * s]);
  }
  return pathOf(top.concat(bot.reverse()));
}

/* ---------------- anatomy vocabulary ----------------
   Muscle groups used for highlighting. Each exercise names its muscles in Arabic;
   muscles[0] is the prime mover. */
const MUS = {
  'الصدر': 'pec', 'الصدر العلوي': 'pec', 'الصدر السفلي': 'pec', 'الصدر الداخلي': 'pec',
  'الترايسبس': 'tri', 'البايسبس': 'bic', 'العضلة العضدية': 'bic', 'القابضة': 'fore', 'الساعد': 'fore', 'الكف': 'fore',
  'الكتف': 'delt', 'الكتف الأمامي': 'deltA', 'الكتف الجانبي': 'deltL', 'الكتف الخلفي': 'deltP',
  'الظهر': 'lat', 'الظهر العريض': 'lat', 'الظهر العلوي': 'trap', 'الظهر السفلي': 'erector',
  'بين الكتفين': 'trap', 'الترابيس': 'trap',
  'البطن': 'abs', 'البطن الجانبي': 'obl', 'الوسط': 'obl',
  'المؤخرة': 'glute', 'الرجل الأمامية': 'quad', 'الرجل الخلفية': 'ham', 'الرجل': 'quad',
  'السمانة': 'calf', 'الجسم كله': 'all', 'الكارديو': 'all'
};
const GROUPS = ['pec', 'deltA', 'deltL', 'deltP', 'delt', 'bic', 'tri', 'fore', 'abs', 'obl', 'lat', 'trap', 'erector', 'glute', 'quad', 'ham', 'calf'];

function actMap(ex) {
  const out = {};
  (ex.muscles || []).forEach((m, i) => {
    const g = MUS[m]; if (!g) return;
    const v = i === 0 ? 1 : i === 1 ? 0.62 : 0.35;
    if (g === 'all') { GROUPS.forEach(k => { out[k] = Math.max(out[k] || 0, v * 0.5); }); return; }
    out[g] = Math.max(out[g] || 0, v);
  });
  if (out.deltA || out.deltL || out.deltP) out.delt = Math.max(out.delt || 0, 0.5);
  if (out.delt) { out.deltA = Math.max(out.deltA || 0, out.delt * 0.8); out.deltL = Math.max(out.deltL || 0, out.delt * 0.7); out.deltP = Math.max(out.deltP || 0, out.delt * 0.6); }
  return out;
}

/* which direction of the two-keyframe cycle is the lift (concentric) */
function workDir(ex) {
  const f = ex.frames, a = resolve(f[0]), b = resolve(f[f.length > 1 ? 1 : 0]);
  const dist = (r, k) => Math.hypot(r[k][0] - r.sh[0], r[k][1] - r.sh[1]);
  const sc = r => {
    switch (ex.pat) {
      case 'hpush': case 'vpush': case 'triceps': return (dist(r, 'handN') + dist(r, 'handF')) / 2;
      case 'hpull': case 'vpull': case 'biceps': return -(dist(r, 'handN') + dist(r, 'handF')) / 2;
      case 'iso_shoulder': return (r.handN[1] + r.handF[1]) / 2;
      case 'squat': case 'lunge': case 'glute': return r.hips[1];
      case 'hinge': return Math.cos(rad(r.hips[1] * 0 + 0)) + Math.sin(rad(r.chest[1] * 0 + 0)) - Math.abs(0);
      case 'calf': return r.hips[1];
      case 'core': return r.chest[1] * 0.5 + r.head[1] * 0.5;
      case 'quad_iso': return r.ankleN[0];
      case 'ham_iso': return -r.ankleN[0];
      case 'plyo': return r.handN[1];
      default: return (r.handN[1] + r.handF[1]) / 2;
    }
  };
  if (ex.pat === 'hinge') {
    // torso angle: upright is the finished position
    const ang = r => Math.abs((r.chest[1] - r.hips[1]) / (Math.hypot(r.chest[0] - r.hips[0], r.chest[1] - r.hips[1]) || 1));
    return ang(b) > ang(a) ? 0 : 1;
  }
  return sc(b) > sc(a) ? 0 : 1;
}

/* ================= anatomical renderer ================= */
const NS = 'http://www.w3.org/2000/svg';
const PAINT = {
  skin: '#dde5ec', skinFar: '#93a0ab', line: '#aeb9c3',
  mus: '#c39a94', musFar: '#8d7a78', bone: '#f2f7fb',
  glow: '#cbf800', equip: '#4d565f', metal: '#6a747e'
};
const ang = (a, b) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const nrm = a => { const d = Math.hypot(a[0], a[1]) || 1; return [a[0] / d, a[1] / d]; };

export class Anat {
  constructor(svg) {
    this.svg = svg;
    this.g = svg.querySelector('g.world');
    this.g.innerHTML = '';
    this.mus = {};       // group -> [paths] (near side)
    this._col = {};
    this.musFar = {};
    this.t = 0;
    const mk = cls => { const e = document.createElementNS(NS, 'g'); e.setAttribute('class', cls); this.g.appendChild(e); return e; };
    this.static = mk('static');
    this.far = mk('far');
    this.near = mk('near');
    this.prop = mk('props');
    this.buildFar();
    this.buildNear();
    this.buildProps();
  }
  el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    (parent || this.g).appendChild(e);
    return e;
  }
  /* --- one articulated limb: skin + anterior + posterior muscle bellies --- */
  limb(parent, defs, far) {
    const g = this.el('g', { class: 'limb' }, parent);
    const skin = this.el('path', { class: 'skin', d: defs.skin }, g);
    const ant = this.el('g', { class: 'ant' }, g);
    const post = this.el('g', { class: 'post' }, g);
    if (far) skin.setAttribute('opacity', '0.55');
    for (const m of defs.mus || []) {
      const p = this.el('path', { class: 'mus' }, m.side === 'p' ? post : ant);
      p.setAttribute('d', m.d);
      if (far) { p.setAttribute('opacity', '0.5'); p.setAttribute('fill', PAINT.musFar); }
      else {
        p.setAttribute('fill', PAINT.mus);
        const bucket = far ? this.musFar : this.mus;
        (bucket[m.g] = bucket[m.g] || []).push(p);
      }
    }
    for (const b of defs.bone || []) {
      const e = this.el(b.tag || 'circle', Object.assign({ class: 'bone' }, b.a), g);
      if (far) e.setAttribute('opacity', '0.4');
    }
    return { g, ant, post, skin };
  }
  buildNear() {
    const N = this.near;
    // torso
    const tg = this.el('g', { class: 'limb torso' }, N);
    this.tSkin = this.el('path', { class: 'skin', d: '' }, tg);
    this.tAnt = this.el('g', { class: 'ant' }, tg);
    this.tPost = this.el('g', { class: 'post' }, tg);
    this.tSeams = this.el('g', { class: 'seams' }, tg);
    this.torsoG = tg;
    this.tmus = [];
    const tm = (g, d, side) => {
      const p = this.el('path', { class: 'mus', fill: PAINT.mus }, side === 'p' ? this.tPost : this.tAnt);
      p.setAttribute('d', d); this.tmus.push({ g, p }); (this.mus[g] = this.mus[g] || []).push(p); return p;
    };
    this.tm = tm;
    // head
    this.headG = this.el('g', { class: 'head' }, N);
    this.neck = this.el('path', { class: 'skin' }, this.headG);
    this.skull = this.el('path', { class: 'skin' }, this.headG);
    this.jaw = this.el('path', { class: 'skin' }, this.headG);
    this.ear = this.el('circle', { class: 'skin', r: 0.016 }, this.headG);
    this.face = this.el('path', { class: 'seam' }, this.headG);
    // limbs
    const ua = { skin: capsule(0.29, 0.050, 0.040, 0.14), mus: [
      { g: 'deltA', side: 'a', d: belly(-0.005, 0.115, 0.004, 0.075, 0.85) },
      { g: 'deltP', side: 'p', d: belly(0.0, 0.10, -0.02, 0.055, 0.85) },
      { g: 'bic', side: 'a', d: belly(0.055, 0.245, 0.038, 0.030, 0.9) },
      { g: 'tri', side: 'p', d: belly(0.045, 0.265, -0.040, 0.034, 0.85) }] };
    const fa = { skin: capsule(0.26, 0.042, 0.024, 0.22), mus: [
      { g: 'fore', side: 'a', d: belly(0.02, 0.195, 0.028, 0.026, 0.85) },
      { g: 'fore', side: 'p', d: belly(0.02, 0.175, -0.024, 0.020, 0.85) }] };
    const hd = { skin: capsule(0.105, 0.032, 0.030, 0.25) };
    const th = { skin: capsule(0.45, 0.072, 0.052, 0.10), mus: [
      { g: 'quad', side: 'a', d: belly(0.03, 0.40, 0.052, 0.050, 0.62) },
      { g: 'ham', side: 'p', d: belly(0.02, 0.40, -0.058, 0.045, 0.62) },
      { g: 'quad', side: 'a', d: belly(0.05, 0.30, 0.028, 0.028, 0.7) }] };
    const sn = { skin: capsule(0.44, 0.050, 0.026, 0.10), mus: [
      { g: 'calf', side: 'p', d: belly(0.012, 0.215, -0.045, 0.040, 0.62) },
      { g: 'calf', side: 'a', d: belly(0.02, 0.215, 0.030, 0.020, 0.7) }] };
    const ft = { skin: 'M-0.055,0.028 L0.145,0.036 L0.185,0.012 L0.18,-0.030 L0.02,-0.036 L-0.05,-0.020 Z' };
    this.L = {
      ua: this.limb(N, ua), fa: this.limb(N, fa), hd: this.limb(N, hd),
      th: this.limb(N, th), sn: this.limb(N, sn), ft: this.limb(N, ft)
    };
    // joints: light bone discs read the skeleton at the elbow, knee, ankle
    this.jN = {
      sh: this.el('circle', { class: 'joint', r: 0.030 }, N),
      el: this.el('circle', { class: 'joint', r: 0.024 }, N),
      wr: this.el('circle', { class: 'joint', r: 0.019 }, N),
      hip: this.el('circle', { class: 'joint', r: 0.036 }, N),
      kn: this.el('circle', { class: 'joint', r: 0.030 }, N),
      an: this.el('circle', { class: 'joint', r: 0.022 }, N)
    };
  }
  buildFar() {
    const F = this.far;
    this.fua = this.limb(F, { skin: capsule(0.29, 0.046, 0.038, 0.12) }, 1);
    this.ffa = this.limb(F, { skin: capsule(0.26, 0.040, 0.024, 0.2) }, 1);
    this.fhd = this.limb(F, { skin: capsule(0.10, 0.030, 0.028, 0.2) }, 1);
    this.fth = this.limb(F, { skin: capsule(0.45, 0.068, 0.050, 0.10) }, 1);
    this.fsn = this.limb(F, { skin: capsule(0.44, 0.048, 0.026, 0.10) }, 1);
    this.fft = this.limb(F, { skin: 'M-0.055,0.028 L0.145,0.036 L0.185,0.012 L0.18,-0.030 L0.02,-0.036 L-0.05,-0.020 Z' }, 1);
    this.ftor = this.el('g', { class: 'limb' }, F);
    this.ftSkin = this.el('path', { class: 'skin', opacity: '0.5', d: '' }, this.ftor);
    this.fhead = this.el('path', { class: 'skin', opacity: '0.5', d: '' }, F);
  }
  buildProps() {
    const P = this.prop;
    this.barG = this.el('g', { class: 'bar' }, P);
    this.plate = this.el('circle', { class: 'plate', r: 0.140 }, this.barG);
    this.plateIn = this.el('circle', { class: 'hub', r: 0.040 }, this.barG);
    this.plateRing = this.el('circle', { class: 'pring', r: 0.098 }, this.barG);
    this.plate2 = this.el('circle', { class: 'plate dim', r: 0.140 }, this.barG);
    this.plate2In = this.el('circle', { class: 'hub dim', r: 0.042 }, this.barG);
    this.dbG = this.el('g', { class: 'db' }, P);
    this.db1 = this.el('g', {}, this.dbG);
    this.db1h = this.el('line', { class: 'bar' }, this.db1);
    this.db1a = this.el('rect', { class: 'weight', x: -0.028, y: -0.05, width: 0.056, height: 0.10, rx: 0.018 }, this.db1);
    this.db1b = this.el('rect', { class: 'weight', x: -0.028, y: -0.05, width: 0.056, height: 0.10, rx: 0.018 }, this.db1);
    this.db2 = this.el('g', {}, this.dbG);
    this.db2h = this.el('line', { class: 'bar dim' }, this.db2);
    this.db2a = this.el('rect', { class: 'weight dim', x: -0.024, y: -0.042, width: 0.048, height: 0.084, rx: 0.015 }, this.db2);
    this.db2b = this.el('rect', { class: 'weight dim', x: -0.024, y: -0.042, width: 0.048, height: 0.084, rx: 0.015 }, this.db2);
    this.cable = this.el('line', { class: 'cable' }, P);
    this.grip = this.el('g', { class: 'grip' }, P);
  }
  setScene(scene, box) {
    const s = scene || {};
    this.static.innerHTML = '';
    const E = (t, a) => this.el(t, a, this.static);
    const x0 = box.minX, x1 = box.maxX;
    if (s.floor !== false) {
      E('ellipse', { cx: (x0 + x1) / 2, cy: 0.005, rx: (x1 - x0) * 0.36, ry: 0.028, class: 'shadow' });
      E('line', { class: 'floor', x1: x0 - 0.2, y1: 0, x2: x1 + 0.2, y2: 0 });
    }
    if (s.bench) {
      const b = s.bench, bx = b.x || [-0.5, 0.4], by = b.y == null ? 0.44 : b.y;
      const tl = rad(b.tilt || 0), len = Math.hypot(bx[1] - bx[0], Math.tan(tl) * (bx[1] - bx[0]));
      const cx = (bx[0] + bx[1]) / 2, cy = by + (Math.tan(tl) * (bx[1] - bx[0])) / 2;
      const g = E('g', { class: 'bench' });
      this.el('rect', { class: 'pad', x: -len / 2, y: -0.032, width: len, height: 0.064, rx: 0.03,
        transform: `translate(${cx},${cy}) rotate(${b.tilt || 0})` }, g);
      const foot = (x, y) => {
        this.el('line', { class: 'equip', x1: x, y1: y - 0.03, x2: x, y2: 0 }, g);
        this.el('line', { class: 'equip thin', x1: x - 0.09, y1: 0.006, x2: x + 0.09, y2: 0.006 }, g);
      };
      foot(bx[0] + 0.10, by); foot(bx[1] - 0.10, by + Math.tan(tl) * (bx[1] - bx[0]));
      this.el('line', { class: 'equip thin', x1: bx[0] + 0.10, y1: by - 0.06, x2: bx[1] - 0.10, y2: by + Math.tan(tl) * (bx[1] - bx[0]) - 0.06 }, g);
    }
    if (s.rack) {
      const r = s.rack, g = E('g', { class: 'rack' });
      this.el('line', { class: 'equip', x1: r.x, y1: 0, x2: r.x, y2: r.h }, g);
      this.el('line', { class: 'equip', x1: r.x - 0.05, y1: r.h, x2: r.x + 0.10, y2: r.h }, g);
      this.el('line', { class: 'equip', x1: r.x + 0.10, y1: r.h, x2: r.x + 0.10, y2: r.h - 0.05 }, g);
      this.el('line', { class: 'equip thin', x1: r.x - 0.10, y1: r.h - 0.16, x2: r.x + 0.04, y2: r.h - 0.16 }, g);
      this.el('line', { class: 'equip thin', x1: r.x - 0.14, y1: 0.005, x2: r.x + 0.14, y2: 0.005 }, g);
    }
    if (s.pullbar) {
      const y = s.pullbar.y, a = s.pullbar.x || [x0 + 0.1, x1 - 0.1], g = E('g', { class: 'pullbar' });
      this.el('line', { class: 'equip', x1: a[0], y1: y, x2: a[1], y2: y, 'stroke-width': 0.045 }, g);
      this.el('line', { class: 'equip thin', x1: a[0] + 0.10, y1: y, x2: a[0] + 0.10, y2: y + 0.42 }, g);
      this.el('line', { class: 'equip thin', x1: a[1] - 0.10, y1: y, x2: a[1] - 0.10, y2: y + 0.42 }, g);
      this.el('line', { class: 'equip', x1: a[0] + 0.10, y1: y + 0.42, x2: a[1] - 0.10, y2: y + 0.42 }, g);
    }
    if (s.cable) {
      const c = s.cable, gy = c.y == null ? 1.5 : c.y, g = E('g', { class: 'cable' });
      this.el('rect', { class: 'equip fill', x: c.x - 0.085, y: gy - 0.5, width: 0.17, height: 1.4, rx: 0.04 }, g);
      this.el('circle', { class: 'equip', cx: c.x, cy: gy, r: 0.05 }, g);
      this.el('circle', { class: 'equip thin', cx: c.x, cy: gy, r: 0.018 }, g);
      this.cableAnchor = [c.x - 0.055, gy];
    } else this.cableAnchor = null;
    if (s.seat) {
      const st = s.seat, y = st.y == null ? 0.44 : st.y, g = E('g', { class: 'seat' });
      this.el('rect', { class: 'pad', x: st.x[0], y: y - 0.03, width: st.x[1] - st.x[0], height: 0.06, rx: 0.028 }, g);
      const back = st.back == null ? 0.44 : st.back;
      this.el('rect', { class: 'pad', x: st.x[0] - 0.06, y: y, width: 0.06, height: back, rx: 0.026 }, g);
      this.el('line', { class: 'equip', x1: (st.x[0] + st.x[1]) / 2, y1: y - 0.03, x2: (st.x[0] + st.x[1]) / 2, y2: 0 }, g);
      this.el('line', { class: 'equip thin', x1: (st.x[0] + st.x[1]) / 2 - 0.12, y1: 0.005, x2: (st.x[0] + st.x[1]) / 2 + 0.12, y2: 0.005 }, g);
    }
    if (s.foot) {
      const f = s.foot;
      this.el('line', { class: 'padline', x1: f.a[0], y1: f.a[1], x2: f.b[0], y2: f.b[1] }, this.static);
      this.el('line', { class: 'equip thin', x1: f.a[0] - 0.06, y1: f.a[1] - 0.06, x2: f.b[0] - 0.06, y2: f.b[1] - 0.06 }, this.static);
    }
    if (s.pad) {
      const p = s.pad;
      this.el('rect', { class: 'pad', x: p.x[0], y: p.y - 0.032, width: p.x[1] - p.x[0], height: 0.064, rx: 0.028 }, this.static);
    }
    if (s.post) {
      const p = s.post;
      this.el('line', { class: 'equip', x1: p.x, y1: 0, x2: p.x, y2: p.h }, this.static);
    }
  }
  initTorso() {
    this.tSkin.setAttribute('d', TORSO_D);
    const tm = this.tm;
    tm('pec', belly(0.275, 0.455, -0.072, 0.052, 0.66), 'a');
    tm('abs', belly(0.055, 0.265, -0.052, 0.040, 0.45), 'a');
    tm('obl', belly(0.060, 0.250, -0.018, 0.075, 0.40), 'a');
    tm('lat', belly(0.195, 0.445, 0.058, 0.042, 0.8), 'p');
    tm('trap', belly(0.355, 0.520, 0.046, 0.038, 0.8), 'p');
    tm('erector', belly(0.045, 0.330, 0.048, 0.030, 0.7), 'p');
    tm('glute', belly(-0.055, 0.115, 0.088, 0.056, 0.7), 'p');
    if (!this.small) {
      for (let i = 0; i < 3; i++) {
        const x = 0.098 + i * 0.052;
        this.el('path', { class: 'seam', d: `M${x},-0.092 L${x},-0.022` }, this.tSeams);
      }
      this.el('path', { class: 'seam', d: 'M0.070,-0.058 L0.240,-0.058' }, this.tSeams);
      this.el('path', { class: 'seam', d: 'M0.265,-0.062 L0.265,-0.018' }, this.tSeams);
    }
    this.nose = this.el('path', { class: 'skin' }, this.headG);
    this.nose.setAttribute('d', smoothClosed([[0.048, -0.030], [0.062, -0.046], [0.040, -0.052], [0.032, -0.034]]));
    this.hair = this.el('path', { class: 'hair' }, this.headG);
    this.hair.setAttribute('d', smoothClosed([[-0.058, 0.030], [-0.030, 0.062], [0.020, 0.070], [0.048, 0.052], [0.030, 0.040], [-0.010, 0.030], [-0.040, 0.006]]));
    this.neck.setAttribute('d', capsule(0.17, 0.052, 0.042, 0.06));
    this.neck.setAttribute('transform', 'translate(-0.165,0)');
    this.skull.setAttribute('d', HEAD_D);
    this.jaw.setAttribute('d', smoothClosed([[0.045, -0.020], [0.030, -0.062], [-0.005, -0.055], [-0.020, -0.015]]));
    this.ear.setAttribute('cx', 0.004); this.ear.setAttribute('cy', 0.048);
    this.face.setAttribute('d', 'M0.052,-0.012 Q0.036,-0.026 0.018,-0.018');
    this.ftSkin.setAttribute('d', TORSO_D);
    this.fhead.setAttribute('d', HEAD_D);
  }
  draw(pose, act) {
    const r = resolve(pose);
    const A = act == null ? 0.55 : act;
    if (!this.tmus.length) this.initTorso();
    const t = rad(pose.torso || 0);
    const fwd = [Math.cos(t), -Math.sin(t)];
    const up = [Math.sin(t), Math.cos(t)];
    const T = `translate(${r.hips[0]},${r.hips[1]}) rotate(${ang([0, 0], up)})`;
    this.torsoG.setAttribute('transform', T);
    this.ftor.setAttribute('transform', T);
    const H = `translate(${r.head[0]},${r.head[1]}) rotate(${ang(r.chest, r.head)})`;
    this.headG.setAttribute('transform', H);
    this.fhead.setAttribute('transform', H);
    const put = (o, a, b) => {
      o.g.setAttribute('transform', `translate(${a[0]},${a[1]}) rotate(${ang(a, b)})`);
      const d = nrm(sub(b, a));
      const s = (-d[1] * fwd[0] + d[0] * fwd[1]) > 0 ? 1 : -1;
      o.ant.setAttribute('transform', `scale(1,${s})`);
      o.post.setAttribute('transform', `scale(1,${s})`);
    };
    const ext = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    put(this.L.ua, r.sh, r.elbowN); put(this.L.fa, r.elbowN, r.handN); put(this.L.hd, r.handN, ext(r.elbowN, r.handN, 1.4));
    put(this.L.th, r.hipN, r.kneeN); put(this.L.sn, r.kneeN, r.ankleN); put(this.L.ft, r.ankleN, r.toeN);
    put(this.fua, r.shF, r.elbowF); put(this.ffa, r.elbowF, r.handF); put(this.fhd, r.handF, ext(r.elbowF, r.handF, 1.4));
    put(this.fth, r.hipF, r.kneeF); put(this.fsn, r.kneeF, r.ankleF); put(this.fft, r.ankleF, r.toeF);
    const jp = (e, p, rr) => { e.setAttribute('cx', p[0]); e.setAttribute('cy', p[1]); if (rr) e.setAttribute('r', rr); };
    jp(this.jN.sh, r.sh); jp(this.jN.el, r.elbowN); jp(this.jN.wr, ext(r.elbowN, r.handN, 0.78));
    jp(this.jN.hip, r.hipN); jp(this.jN.kn, r.kneeN); jp(this.jN.an, r.ankleN);
    // muscle activation
    const acts = this.acts || {};
    for (const g in this.mus) {
      const v = (acts[g] || 0) * A;
      const col = v > 0.03 ? mixc(PAINT.mus, PAINT.glow, Math.min(1, v * 0.92)) : PAINT.mus;
      if (this._col[g] === col) continue;
      this._col[g] = col;
      for (const p of this.mus[g]) p.style.fill = col;
    }
    // props
    const eq = pose.eq || this.sceneEq || 'none';
    const bar = eq === 'bar' || eq === 'bar-plate';
    this.barG.style.display = bar ? '' : 'none';
    this.dbG.style.display = eq === 'db' ? '' : 'none';
    if (bar) {
      const show2 = Math.hypot(r.handN[0] - r.handF[0], r.handN[1] - r.handF[1]) > 0.13;
      [this.plate, this.plateIn].forEach(e => e.style.display = '');
      [this.plate2, this.plate2In].forEach(e => e.style.display = show2 ? '' : 'none');
      this.plateRing.setAttribute('cx', r.handN[0]); this.plateRing.setAttribute('cy', r.handN[1]);
      this.plate.setAttribute('cx', r.handN[0]); this.plate.setAttribute('cy', r.handN[1]);
      this.plateIn.setAttribute('cx', r.handN[0]); this.plateIn.setAttribute('cy', r.handN[1]);
      this.plate2.setAttribute('cx', r.handF[0]); this.plate2.setAttribute('cy', r.handF[1]);
      this.plate2In.setAttribute('cx', r.handF[0]); this.plate2In.setAttribute('cy', r.handF[1]);
    }
    if (eq === 'db') {
      const set1 = (g, h, e, sc) => {
        const th = ang(e, h) + 90;
        g.setAttribute('transform', `translate(${h[0]},${h[1]}) rotate(${th})`);
        g.querySelectorAll('.weight').forEach((w, i) => w.setAttribute('transform', `translate(${(i ? 1 : -1) * 0.070},0)`));
        const ln = g.querySelector('line');
        ln.setAttribute('x1', -0.075); ln.setAttribute('x2', 0.075); ln.setAttribute('y1', 0); ln.setAttribute('y2', 0);
      };
      set1(this.db1, r.handN, r.elbowN);
      set1(this.db2, r.handF, r.elbowF);
    }
    if (this.cableAnchor) {
      this.cable.style.display = '';
      const h = mid(r.handN, r.handF);
      this.cable.setAttribute('x1', this.cableAnchor[0]); this.cable.setAttribute('y1', this.cableAnchor[1]);
      this.cable.setAttribute('x2', h[0]); this.cable.setAttribute('y2', h[1]);
    } else this.cable.style.display = 'none';
  }
}

/* ---------------- outline helpers ---------------- */
function smoothClosed(p) {
  const n = p.length, f = v => Math.round(v * 1000) / 1000;
  let d = `M${f(p[0][0])},${f(p[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = p[(i - 1 + n) % n], p1 = p[i], p2 = p[(i + 1) % n], p3 = p[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${f(c1[0])},${f(c1[1])} ${f(c2[0])},${f(c2[1])} ${f(p2[0])},${f(p2[1])}`;
  }
  return d + 'Z';
}
// torso in its own frame: x = up from hips, y = +back
const TORSO_D = smoothClosed([
  [-0.030, -0.105], [0.070, -0.118], [0.170, -0.100], [0.270, -0.118], [0.360, -0.140],
  [0.440, -0.115], [0.500, -0.060], [0.535, 0.010], [0.495, 0.070], [0.420, 0.105],
  [0.300, 0.100], [0.180, 0.092], [0.080, 0.108], [0.000, 0.125], [-0.045, 0.060]
]);
// head in its own frame: x = up, y = +back (face at -y)
const HEAD_D = smoothClosed([
  [-0.070, 0.020], [-0.052, 0.055], [0.000, 0.070], [0.048, 0.056], [0.072, 0.018],
  [0.078, -0.018], [0.060, -0.048], [0.020, -0.062], [-0.020, -0.052], [-0.055, -0.020]
]);
function mixc(a, b, t) {
  const pa = [1, 3, 5].map(i => parseInt(a.substr(i, 2), 16));
  const pb = [1, 3, 5].map(i => parseInt(b.substr(i, 2), 16));
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

/* ---------------- animated rig ---------------- */
export class Anim {
  constructor(svg, ex, front) {
    this.ex = ex; this.frames = ex.frames; this.n = ex.frames.length; this.front = !!front;
    this.dur = ex.dur || 1300;
    this.rig = front ? new FrontAnat(svg) : new Anat(svg);
    this.rig.sceneEq = ex.eq || 'none';
    this.rig.acts = actMap(ex);
    this.wk = front ? frontWork(ex) : workDir(ex);
    this.segs = [];
    for (let i = 0; i < this.n; i++) {
      const w = i === this.wk;
      this.segs.push({ a: i, b: (i + 1) % this.n, ms: this.dur * (w ? 0.82 : 1.18), work: w });
      this.segs.push({ a: (i + 1) % this.n, b: (i + 1) % this.n, ms: this.dur * (w ? 0.14 : 0.07), hold: w ? 'top' : 'bottom' });
    }
    this.total = this.segs.reduce((s, g) => s + g.ms, 0);
    let box = (front ? bboxFront : bbox)(this.frames);
    const sc = ex.scene || {};
    if (sc.floor !== false) box.minY = Math.min(box.minY, 0);
    if (sc.bench || sc.seat || sc.pad) box.minY = Math.min(box.minY, 0);
    if (sc.pullbar) { box.maxY = Math.max(box.maxY, sc.pullbar.y + 0.05); box.minY = Math.min(box.minY, 0); }
    if (sc.rack) box.maxY = Math.max(box.maxY, sc.rack.h);
    const cw = svg.clientWidth || svg.getBoundingClientRect().width || 400;
    this.small = cw < 90;
    this.rig.small = this.small;
    const pad = this.small ? 0.04 : 0.13;
    let w = box.maxX - box.minX + pad * 2, h = box.maxY - box.minY + pad * 2;
    const aspect = 1.12;
    if (w / h < aspect) { const nw = h * aspect; box.minX -= (nw - w) / 2; w = nw; }
    else { const nh = w / aspect; box.minY -= (nh - h) / 2; h = nh; }
    this.box = box;
    svg.setAttribute('viewBox', `${box.minX} ${-box.maxY - (h - (box.maxY - box.minY)) / 2} ${w} ${h}`);
    svg.style.aspectRatio = `${w} / ${h}`;
    this.rig.setScene(ex.scene, box);
    this.renderAt(0);
    this.t0 = performance.now();
    this.raf = null; this.paused = false;
  }
  at(u) {
    let t = ((u % 1) + 1) % 1 * this.total;
    let g = this.segs[0];
    for (const s of this.segs) { if (t < s.ms) { g = s; break; } t -= s.ms; g = s; }
    const p = g.ms > 0 ? Math.min(1, Math.max(0, t / g.ms)) : 1;
    let e, act;
    if (g.hold) { e = 0; act = g.hold === 'top' ? 1 : 0.26; }
    else if (g.work) { e = smooth(p); act = 0.30 + 0.70 * smooth(Math.min(1, p * 1.55)); }
    else { e = smooth2(p); act = 1 - 0.74 * smooth(p); }
    return { pose: mix(this.frames[g.a], this.frames[g.b], e), act };
  }
  renderAt(u) { const s = this.at(u); this.rig.draw(s.pose, s.act); this.u = u; }
  pos(now) { return this.at(((now - this.t0) % this.total) / this.total).pose; }
  start() {
    if (this.raf) return;
    const loop = () => {
      this.raf = requestAnimationFrame(loop);
      if (this.paused) return;
      const s = this.at(((performance.now() - this.t0) % this.total) / this.total);
      this.rig.draw(s.pose, s.act);
    };
    this.raf = requestAnimationFrame(loop);
  }
  stop() { if (this.raf) cancelAnimationFrame(this.raf); this.raf = null; }
  play() { this.paused = false; }
  pause() { this.paused = true; this.still(); }
  seek(i) { this.paused = true; this.renderAt(i / this.n); }
  still() { this.renderAt(this.stillU()); }
  stillU() { let t = 0; for (const s of this.segs) { t += s.ms; if (s.hold === 'top') return t / this.total - 0.001; } return 0; }
}

/* ---------------- front view ---------------- */
export class FrontAnat extends Anat {
  buildFar() { this.fg = this.el('g', { class: 'far' }, this.g); }
  buildNear() {
    const N = this.near;
    this.torsoG = this.el('g', { class: 'limb torso' }, N);
    this.tSkin = this.el('path', { class: 'skin', d: '' }, this.torsoG);
    this.tAnt = this.el('g', { class: 'ant' }, this.torsoG);
    this.tSeams = this.el('g', { class: 'seams' }, this.torsoG);
    this.tmus = []; this.tm = (g, d) => {
      const p = this.el('path', { class: 'mus', fill: PAINT.mus }, this.tAnt);
      p.setAttribute('d', d); this.tmus.push({ g, p }); (this.mus[g] = this.mus[g] || []).push(p); return p;
    };
    this.headG = this.el('g', { class: 'head' }, N);
    this.neck = this.el('path', { class: 'skin' }, this.headG);
    this.skull = this.el('path', { class: 'skin' }, this.headG);
    this.jaw = this.el('path', { class: 'skin' }, this.headG);
    this.ear = this.el('circle', { class: 'skin', r: 0.014 }, this.headG);
    this.face = this.el('path', { class: 'seam' }, this.headG);
    const arm = { skin: capsule(0.29, 0.048, 0.038, 0.12), mus: [
      { g: 'delt', side: 'a', d: belly(-0.01, 0.10, 0, 0.062, 0.85) },
      { g: 'bic', side: 'a', d: belly(0.05, 0.25, 0.004, 0.028, 0.9) }] };
    const fore = { skin: capsule(0.26, 0.040, 0.023, 0.2), mus: [{ g: 'fore', side: 'a', d: belly(0.02, 0.20, 0, 0.026, 0.85) }] };
    const hand = { skin: capsule(0.10, 0.030, 0.028, 0.2) };
    const thigh = { skin: capsule(0.45, 0.078, 0.056, 0.08), mus: [
      { g: 'quad', side: 'a', d: belly(0.03, 0.40, 0.004, 0.050, 0.6) }] };
    const shin = { skin: capsule(0.44, 0.052, 0.028, 0.09), mus: [{ g: 'calf', side: 'a', d: belly(0.015, 0.22, 0.004, 0.034, 0.6) }] };
    const foot = { skin: capsule(0.075, 0.034, 0.028, 0.2) };
    this.L = { ua: this.limb(N, arm), fa: this.limb(N, fore), hd: this.limb(N, hand), th: this.limb(N, thigh), sn: this.limb(N, shin), ft: this.limb(N, foot) };
    this.R = { ua: this.limb(N, arm), fa: this.limb(N, fore), hd: this.limb(N, hand), th: this.limb(N, thigh), sn: this.limb(N, shin), ft: this.limb(N, foot) };
    this.jN = { l: this.el('circle', { class: 'joint', r: 0.024 }, N), r: this.el('circle', { class: 'joint', r: 0.024 }, N),
      ll: this.el('circle', { class: 'joint', r: 0.030 }, N), rl: this.el('circle', { class: 'joint', r: 0.030 }, N) };
  }
  initTorso() {
    const tm = this.tm;
    tm('pec', belly(-0.155, -0.012, 0.325, 0.058, 0.7));
    tm('pec', belly(0.012, 0.155, 0.325, 0.058, 0.7));
    tm('abs', smoothClosed([[-0.070, 0.130], [-0.062, 0.290], [0.062, 0.290], [0.070, 0.130], [0.0, 0.085]]));
    tm('obl', smoothClosed([[-0.115, 0.120], [-0.078, 0.255], [-0.060, 0.255], [-0.070, 0.120]]));
    tm('obl', smoothClosed([[0.115, 0.120], [0.078, 0.255], [0.060, 0.255], [0.070, 0.120]]));
    tm('deltA', belly(-0.255, -0.135, 0.395, 0.055, 0.8));
    tm('deltA', belly(0.135, 0.255, 0.395, 0.055, 0.8));
    for (let i = 0; i < 3; i++) this.el('path', { class: 'seam', d: `M-0.066,${0.135 + i * 0.052} L0.066,${0.135 + i * 0.052}` }, this.tSeams);
    this.el('path', { class: 'seam', d: 'M0,0.085 L0,0.285' }, this.tSeams);
    this.neck.setAttribute('d', capsule(0.13, 0.048, 0.052, 0.04));
    this.neck.setAttribute('transform', 'translate(0,-0.055) rotate(-90)');
    this.skull.setAttribute('d', smoothClosed([[0.0, 0.088], [0.055, 0.062], [0.072, 0.005], [0.055, -0.055], [0.0, -0.078], [-0.055, -0.055], [-0.072, 0.005], [-0.055, 0.062]]));
    this.jaw.setAttribute('d', smoothClosed([[0.040, -0.045], [0.0, -0.070], [-0.040, -0.045], [0.0, -0.030]]));
    this.ear.setAttribute('cx', -0.070); this.ear.setAttribute('cy', 0.006);
    this.face.setAttribute('d', 'M-0.030,0.020 L-0.012,0.020 M0.012,0.020 L0.030,0.020');
  }
  draw(p, act) {
    const r = resolveFront(p);
    const A = act == null ? 0.55 : act;
    if (!this.tmus.length) this.initTorso();
    const sl = Math.hypot(r.chest[0] - r.hips[0], r.chest[1] - r.hips[1]);
    this.torsoG.setAttribute('transform', `translate(${r.hips[0]},${r.hips[1]}) scale(1,${sl / 0.48})`);
    const hx = r.hips[0], hy = r.hips[1], sy = r.shL[1] - hy, sx = r.chest[0] - hx;
    this.tSkin.setAttribute('d', smoothClosed([
      [0.215, sy + 0.012], [sx + 0.135, sy - 0.10], [0.105, -0.015], [0.082, -0.072], [-0.082, -0.072],
      [-0.105, -0.015], [-sx - 0.135 + 2 * sx, sy - 0.10], [-0.215, sy + 0.012], [0, sy + 0.035]
    ]));
    const H = `translate(${r.head[0]},${r.head[1]})`;
    this.headG.setAttribute('transform', H);
    const put = (o, a, b) => { o.g.setAttribute('transform', `translate(${a[0]},${a[1]}) rotate(${ang(a, b)})`); };
    const ext = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    for (const [k, side] of [['L', 'L'], ['R', 'R']]) {
      const o = this[k === 'L' ? 'L' : 'R'];
      const sh = k === 'L' ? r.shL : r.shR, ar = k === 'L' ? r.aL : r.aR;
      put(o.ua, sh, ar.elbow); put(o.fa, ar.elbow, ar.hand); put(o.hd, ar.hand, ext(ar.elbow, ar.hand, 1.4));
      const lg = k === 'L' ? r.lL : r.lR;
      put(o.th, lg.hip, lg.knee); put(o.sn, lg.knee, lg.ankle);
      const sgn = k === 'L' ? -1 : 1;
      put(o.ft, lg.ankle, [lg.ankle[0] + sgn * 0.035, lg.ankle[1] - 0.062]);
    }
    const jp = (e, q) => { e.setAttribute('cx', q[0]); e.setAttribute('cy', q[1]); };
    jp(this.jN.l, r.aL.elbow); jp(this.jN.r, r.aR.elbow); jp(this.jN.ll, r.lL.knee); jp(this.jN.rl, r.lR.knee);
    const acts = this.acts || {};
    for (const g in this.mus) {
      const v = (acts[g] || 0) * A;
      const col = v > 0.03 ? mixc(PAINT.mus, PAINT.glow, Math.min(1, v * 0.92)) : PAINT.mus;
      if (this._col[g] === col) continue;
      this._col[g] = col;
      for (const q of this.mus[g]) q.style.fill = col;
    }
    const eq = p.eq || this.sceneEq || 'none';
    this.barG.style.display = eq === 'bar' ? '' : 'none';
    this.dbG.style.display = eq === 'db' ? '' : 'none';
    if (eq === 'bar') {
      this.plate.style.display = ''; this.plateIn.style.display = '';
      this.plate2.style.display = 'none'; this.plate2In.style.display = 'none';
      this.plate.setAttribute('cx', r.aL.hand[0]); this.plate.setAttribute('cy', r.aL.hand[1]);
      this.plateIn.setAttribute('cx', r.aL.hand[0]); this.plateIn.setAttribute('cy', r.aL.hand[1]);
    }
    if (eq === 'db') {
      const set1 = (g, h, e) => {
        g.setAttribute('transform', `translate(${h[0]},${h[1]}) rotate(${ang(e, h) + 90})`);
        g.querySelectorAll('.weight').forEach((w, i) => w.setAttribute('transform', `translate(${(i ? 1 : -1) * 0.062},0)`));
        const ln = g.querySelector('line'); ln.setAttribute('x1', -0.068); ln.setAttribute('x2', 0.068); ln.setAttribute('y1', 0); ln.setAttribute('y2', 0);
      };
      set1(this.db1, r.aL.hand, r.aL.elbow); set1(this.db2, r.aR.hand, r.aR.elbow);
    }
  }
}

export class FrontAnim extends Anim {
  constructor(svg, ex) { super(svg, ex, true); }
}
export function resolveFront(p) {
  const bend = p.bend || 0;
  const hips = p.hips || [0, 0.90];
  const spineLen = 0.48 * (1 - 0.62 * bend);
  const chest = [hips[0], hips[1] + spineLen];
  const head = [chest[0] + 0.05 * bend, chest[1] + 0.10 + 0.09 * (1 - 0.55 * bend)];
  const shY = chest[1] - 0.04;
  const shL = [chest[0] - 0.19, shY], shR = [chest[0] + 0.19, shY];
  const arm = (sh, spread, bendAmt, sign, target, esign) => {
    const reach = (L.upper + L.fore) - (bendAmt || 0);
    const a = rad(spread);
    const t = target || [sh[0] + Math.sin(a) * reach * sign, sh[1] - Math.cos(a) * reach];
    const elbow = ik(sh, t, L.upper, L.fore, esign == null ? sign : esign);
    const dx = t[0] - elbow[0], dy = t[1] - elbow[1], d = Math.hypot(dx, dy) || 1;
    const hand = [elbow[0] + (dx / d) * L.fore, elbow[1] + (dy / d) * L.fore];
    return { hand, elbow };
  };
  const aL = arm(shL, p.spreadL == null ? 12 : p.spreadL, p.bendL, -1, p.handL, p.elbowL);
  const aR = arm(shR, p.spreadR == null ? 12 : p.spreadR, p.bendR, 1, p.handR, p.elbowR);
  const leg = (hx, spread, kneeBend) => {
    const hip = [hips[0] + hx, hips[1]];
    const reach = (L.thigh + L.shin) - (kneeBend || 0);
    const ankle = [hip[0] + Math.sin(rad(spread)) * reach, hip[1] - Math.cos(rad(spread)) * reach];
    const knee = ik(hip, ankle, L.thigh, L.shin, hx < 0 ? -1 : 1);
    return { hip, knee, ankle };
  };
  const lL = leg(-0.10, p.legL == null ? 4 : p.legL, p.kneeL);
  const lR = leg(0.10, p.legR == null ? 4 : p.legR, p.kneeR);
  return { hips, chest, head, shL, shR, aL, aR, lL, lR, headR: L.headR, bend };
}

export function bboxFront(poses) {
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const p of poses) {
    const r = resolveFront(p);
    const pts = [r.hips, r.chest, r.head, r.aL.hand, r.aR.hand, r.aL.elbow, r.aR.elbow,
      r.lL.ankle, r.lR.ankle, r.lL.knee, r.lR.knee];
    for (const q of pts) {
      minX = Math.min(minX, q[0]); maxX = Math.max(maxX, q[0]);
      minY = Math.min(minY, q[1]); maxY = Math.max(maxY, q[1]);
    }
  }
  return { minX, maxX, minY, maxY };
}


function frontWork(ex) {
  const f = ex.frames;
  const h = p => { const r = resolveFront(p); return (r.aL.hand[1] + r.aR.hand[1]) / 2; };
  return h(f[1]) > h(f[0]) ? 0 : 1;
}
