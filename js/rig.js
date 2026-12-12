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

const ease = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

export class Rig {
  constructor(svg) {
    this.svg = svg;
    this.g = svg.querySelector('g.world');
    this.ns = 'http://www.w3.org/2000/svg';
    this.mk();
    this.t = 0;
    this.playing = true;
  }
  el(tag, attrs, parent) {
    const e = document.createElementNS(this.ns, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    (parent || this.g).appendChild(e);
    return e;
  }
  mk() {
    const g = this.g;
    g.innerHTML = '';
    this.staticLayer = this.el('g', { class: 'static' });
    this.propLayer = this.el('g', { class: 'props' });
    this.far = this.el('g', { class: 'far' });
    this.near = this.el('g', { class: 'near' });

    // far limbs
    this.farParts = {
      thigh: this.el('line', { class: 'bone far' }, this.far),
      shin: this.el('line', { class: 'bone far' }, this.far),
      foot: this.el('polyline', { class: 'bone far thin', fill: 'none' }, this.far),
      upper: this.el('line', { class: 'bone far' }, this.far),
      fore: this.el('line', { class: 'bone far' }, this.far),
      knee: this.el('circle', { class: 'joint far', r: 0.028 }, this.far),
      elbow: this.el('circle', { class: 'joint far', r: 0.026 }, this.far),
      hand: this.el('circle', { class: 'joint far', r: 0.03 }, this.far)
    };
    // torso
    this.torso = this.el('line', { class: 'bone spine' }, this.near);
    this.hipsMark = this.el('circle', { class: 'joint hip', r: 0.045 }, this.near);
    this.head = this.el('circle', { class: 'head', r: L.headR }, this.near);
    this.neckLine = this.el('line', { class: 'bone thin' }, this.near);
    // near limbs
    this.nearParts = {
      thigh: this.el('line', { class: 'bone' }, this.near),
      shin: this.el('line', { class: 'bone' }, this.near),
      foot: this.el('polyline', { class: 'bone thin', fill: 'none' }, this.near),
      upper: this.el('line', { class: 'bone' }, this.near),
      fore: this.el('line', { class: 'bone' }, this.near),
      knee: this.el('circle', { class: 'joint', r: 0.03 }, this.near),
      elbow: this.el('circle', { class: 'joint', r: 0.028 }, this.near),
      hand: this.el('circle', { class: 'joint hand', r: 0.032 }, this.near)
    };
    // dynamic equipment
    this.barLine = this.el('line', { class: 'bar', stroke: 'currentColor' }, this.propLayer);
    this.plateN = this.el('circle', { class: 'plate' }, this.propLayer);
    this.plateF = this.el('circle', { class: 'plate dim' }, this.propLayer);
    this.dbN = this.el('g', { class: 'db' }, this.propLayer);
    this.dbNbar = this.el('line', { class: 'bar', stroke: 'currentColor' }, this.dbN);
    this.dbN1 = this.el('circle', { class: 'dball' }, this.dbN);
    this.dbN2 = this.el('circle', { class: 'dball' }, this.dbN);
    this.cableLine = this.el('line', { class: 'cable', stroke: 'currentColor' }, this.propLayer);
  }
  setScene(scene, box) {
    const s = scene || {};
    this.staticLayer.innerHTML = '';
    const el = (t, a) => this.el(t, a, this.staticLayer);
    const x0 = box.minX, x1 = box.maxX, y0 = box.minY, y1 = box.maxY;
    const W = x1 - x0;
    if (s.floor !== false) {
      el('line', { class: 'floor', x1: x0 - 0.2, y1: 0, x2: x1 + 0.2, y2: 0 });
      el('line', { class: 'floor fade', x1: x0 - 0.2, y1: -0.03, x2: x1 + 0.2, y2: -0.03 });
    }
    if (s.bench) {
      const b = s.bench, bx = b.x || [-0.5, 0.4], by = b.y == null ? 0.44 : b.y;
      const g = el('g', { class: 'bench' });
      const tl = (b.tilt || 0) * Math.PI / 180;
      const by2 = by + Math.tan(tl) * (bx[1] - bx[0]);
      this.el('line', { x1: bx[0], y1: by, x2: bx[1], y2: by2, class: 'equip', 'stroke-width': 0.075, 'stroke-linecap': 'round' }, g);
      this.el('line', { x1: bx[0] + 0.06, y1: by, x2: bx[0] + 0.06, y2: 0, class: 'equip thin' }, g);
      this.el('line', { x1: bx[1] - 0.06, y1: by2, x2: bx[1] - 0.06, y2: 0, class: 'equip thin' }, g);
    }
    if (s.rack) {
      const r = s.rack;
      this.el('line', { x1: r.x, y1: 0, x2: r.x, y2: r.h, class: 'equip' }, this.staticLayer);
      this.el('line', { x1: r.x - 0.07, y1: r.h, x2: r.x + 0.09, y2: r.h, class: 'equip' }, this.staticLayer);
      this.el('line', { x1: r.x - 0.06, y1: r.h - 0.14, x2: r.x, y2: r.h - 0.14, class: 'equip thin' }, this.staticLayer);
    }
    if (s.pullbar) {
      const y = s.pullbar.y, a = s.pullbar.x || [x0 + 0.1, x1 - 0.1];
      this.el('line', { x1: a[0], y1: y, x2: a[1], y2: y, class: 'equip', 'stroke-width': 0.05 }, this.staticLayer);
      this.el('line', { x1: a[0] + 0.12, y1: y, x2: a[0] + 0.12, y2: y + 0.45, class: 'equip thin' }, this.staticLayer);
      this.el('line', { x1: a[1] - 0.12, y1: y, x2: a[1] - 0.12, y2: y + 0.45, class: 'equip thin' }, this.staticLayer);
    }
    if (s.cable) {
      const c = s.cable;
      const gy = c.y == null ? 1.5 : c.y;
      this.el('rect', { x: c.x - 0.09, y: gy - 0.55, width: 0.18, height: 1.35, rx: 0.05, class: 'equip fill' }, this.staticLayer);
      this.el('circle', { cx: c.x, cy: gy, r: 0.055, class: 'equip' }, this.staticLayer);
      this.el('line', { x1: c.x, y1: gy, x2: c.x - 0.10, y2: gy, class: 'equip thin' }, this.staticLayer);
      this.cableAnchor = [c.x - 0.12, gy];
    } else this.cableAnchor = null;
    if (s.seat) {
      const st = s.seat, y = st.y == null ? 0.44 : st.y;
      this.el('line', { x1: st.x[0], y1: y, x2: st.x[1], y2: y, class: 'equip', 'stroke-width': 0.07, 'stroke-linecap': 'round' }, this.staticLayer);
      const back = st.back == null ? -0.34 : st.back;
      this.el('line', { x1: st.x[0], y1: y, x2: st.x[0], y2: y + (back > 0 ? back : 0.42), class: 'equip', 'stroke-width': 0.06 }, this.staticLayer);
      this.el('line', { x1: (st.x[0] + st.x[1]) / 2, y1: y, x2: (st.x[0] + st.x[1]) / 2, y2: 0, class: 'equip thin' }, this.staticLayer);
    }
    if (s.pad) {
      const p = s.pad;
      this.el('line', { x1: p.x[0], y1: p.y, x2: p.x[1], y2: p.y, class: 'equip', 'stroke-width': 0.07, 'stroke-linecap': 'round' }, this.staticLayer);
    }
    if (s.post) {
      const p = s.post;
      this.el('line', { x1: p.x, y1: 0, x2: p.x, y2: p.h, class: 'equip' }, this.staticLayer);
    }
  }
  draw(pose) {
    const r = resolve(pose);
    const set = (e, attrs) => { for (const k in attrs) e.setAttribute(k, attrs[k]); };
    const line = (e, a, b) => set(e, { x1: a[0], y1: a[1], x2: b[0], y2: b[1] });
    const circ = (e, p) => set(e, { cx: p[0], cy: p[1] });

    line(this.torso, r.hips, r.chest);
    circ(this.hipsMark, r.hips);
    circ(this.head, r.head);
    set(this.head, { r: r.headR });
    line(this.neckLine, r.chest, [r.head[0] - (r.head[0] - r.chest[0]) * 0.28, r.head[1] - (r.head[1] - r.chest[1]) * 0.28]);

    const F = this.farParts, N = this.nearParts;
    line(F.thigh, r.hipF, r.kneeF); line(F.shin, r.kneeF, r.ankleF);
    set(F.foot, { points: `${r.heelF[0]},${r.heelF[1]} ${r.ankleF[0]},${r.ankleF[1]} ${r.toeF[0]},${r.toeF[1]}` });
    line(F.upper, r.shF, r.elbowF); line(F.fore, r.elbowF, r.handF);
    circ(F.knee, r.kneeF); circ(F.elbow, r.elbowF); circ(F.hand, r.handF);

    line(N.thigh, r.hipN, r.kneeN); line(N.shin, r.kneeN, r.ankleN);
    set(N.foot, { points: `${r.heelN[0]},${r.heelN[1]} ${r.ankleN[0]},${r.ankleN[1]} ${r.toeN[0]},${r.toeN[1]}` });
    line(N.upper, r.sh, r.elbowN); line(N.fore, r.elbowN, r.handN);
    circ(N.knee, r.kneeN); circ(N.elbow, r.elbowN); circ(N.hand, r.handN);

    // equipment that follows the hands
    const eq = pose.eq || this.sceneEq || 'none';
    const showBar = eq === 'bar' || eq === 'bar-plate';
    this.barLine.style.display = showBar ? '' : 'none';
    this.plateN.style.display = showBar ? '' : 'none';
    this.plateF.style.display = showBar ? '' : 'none';
    this.dbN.style.display = eq === 'db' ? '' : 'none';
    if (showBar) {
      line(this.barLine, r.handF, r.handN);
      circ(this.plateN, r.handN);
      circ(this.plateF, r.handF);
      set(this.plateN, { r: 0.155 }); set(this.plateF, { r: 0.155 });
    }
    if (eq === 'db') {
      const mid = [(r.handN[0] + r.handF[0]) / 2, (r.handN[1] + r.handF[1]) / 2];
      const dir = [r.handN[0] - r.elbowN[0], r.handN[1] - r.elbowN[1]];
      const len = Math.hypot(dir[0], dir[1]) || 1;
      const perp = [(-dir[1] / len) * 0.085, (dir[0] / len) * 0.085];
      line(this.dbNbar, [mid[0] - perp[0], mid[1] - perp[1]], [mid[0] + perp[0], mid[1] + perp[1]]);
      circ(this.dbN1, [mid[0] + perp[0], mid[1] + perp[1]]);
      circ(this.dbN2, [mid[0] - perp[0], mid[1] - perp[1]]);
      set(this.dbN1, { r: 0.055 }); set(this.dbN2, { r: 0.055 });
    }
    if (this.cableAnchor) {
      this.cableLine.style.display = '';
      const h = [(r.handN[0] + r.handF[0]) / 2, (r.handN[1] + r.handF[1]) / 2];
      line(this.cableLine, this.cableAnchor, h);
    } else this.cableLine.style.display = 'none';
  }
}

/* Drives a Rig through keyframes with ping-pong looping. */
export class Anim {
  constructor(svg, ex) {
    this.rig = new Rig(svg);
    this.ex = ex;
    this.frames = ex.frames;
    this.dur = ex.dur || 1300;
    this.rig.sceneEq = ex.eq || 'none';
    const all = this.frames;
    let box = bbox(all);
    if (ex.scene && ex.scene.floor !== false) box = { ...box, minY: Math.min(box.minY, 0) };
    // square-ish frame with padding, aspect 1.12
    const pad = 0.16;
    let w = box.maxX - box.minX + pad * 2, h = box.maxY - box.minY + pad * 2;
    const aspect = 1.12;
    if (w / h < aspect) { const nw = h * aspect; box.minX -= (nw - w) / 2; w = nw; }
    else { const nh = w / aspect; box.minY -= (nh - h) / 2; h = nh; }
    this.box = box;
    svg.setAttribute('viewBox', `${box.minX} ${-box.maxY - (h - (box.maxY - box.minY)) / 2} ${w} ${h}`);
    this.rig.setScene(ex.scene, box);
    this.rig.draw(this.frames[0]);
    this.t0 = performance.now();
    this.raf = null;
    this.paused = false;
  }
  pos(now) {
    const n = this.frames.length;
    const seg = this.dur;
    const cycle = n * 2 * seg;
    let t = ((now - this.t0) % cycle) / seg;
    if (t > n) t = 2 * n - t;
    const i = Math.min(Math.floor(t), n - 1);
    const f = ease(Math.min(1, t - i));
    const a = this.frames[i], b = this.frames[(i + 1) % n];
    return mix(a, b, f);
  }
  start() {
    if (this.raf) return;
    const loop = () => {
      this.raf = requestAnimationFrame(loop);
      if (this.paused) return;
      this.rig.draw(this.pos(performance.now()));
    };
    this.raf = requestAnimationFrame(loop);
  }
  stop() { if (this.raf) cancelAnimationFrame(this.raf); this.raf = null; }
  play() { this.paused = false; }
  pause() { this.paused = true; this.rig.draw(this.frames[0]); }
  seek(i) { this.paused = true; this.rig.draw(this.frames[i % this.frames.length]); }
}

/* ---------- front-view rig (for abduction-type movements) ---------- */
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

export class FrontRig {
  constructor(svg) {
    this.svg = svg;
    this.g = svg.querySelector('g.world');
    this.ns = 'http://www.w3.org/2000/svg';
    this.g.innerHTML = '';
    const mk = (tag, cls) => { const e = document.createElementNS(this.ns, tag); e.setAttribute('class', cls); this.g.appendChild(e); return e; };
    this.static = mk('g', 'static');
    this.torso = mk('line', 'bone spine');
    this.shBar = mk('line', 'bone thin');
    this.hipBar = mk('line', 'bone thin');
    this.head = mk('circle', 'head');
    this.armL1 = mk('line', 'bone'); this.armL2 = mk('line', 'bone');
    this.armR1 = mk('line', 'bone'); this.armR2 = mk('line', 'bone');
    this.elL = mk('circle', 'joint'); this.elR = mk('circle', 'joint');
    this.hdL = mk('circle', 'joint hand'); this.hdR = mk('circle', 'joint hand');
    this.legL1 = mk('line', 'bone'); this.legL2 = mk('line', 'bone');
    this.legR1 = mk('line', 'bone'); this.legR2 = mk('line', 'bone');
    this.knL = mk('circle', 'joint'); this.knR = mk('circle', 'joint');
    this.ftL = mk('circle', 'joint'); this.ftR = mk('circle', 'joint');
    this.bar = mk('line', 'bar'); this.bar.style.stroke = 'currentColor';
  }
  draw(p) {
    const r = resolveFront(p);
    const set = (e, a) => { for (const k in a) e.setAttribute(k, a[k]); };
    const ln = (e, a, b) => set(e, { x1: a[0], y1: a[1], x2: b[0], y2: b[1] });
    const ct = (e, a, rr) => set(e, { cx: a[0], cy: a[1], r: rr });
    ln(this.torso, r.hips, r.chest);
    ln(this.shBar, r.shL, r.shR);
    ln(this.hipBar, r.lL.hip, r.lR.hip);
    ct(this.head, r.head, r.headR);
    ln(this.armL1, r.shL, r.aL.elbow); ln(this.armL2, r.aL.elbow, r.aL.hand);
    ln(this.armR1, r.shR, r.aR.elbow); ln(this.armR2, r.aR.elbow, r.aR.hand);
    ct(this.elL, r.aL.elbow, 0.026); ct(this.elR, r.aR.elbow, 0.026);
    ct(this.hdL, r.aL.hand, 0.03); ct(this.hdR, r.aR.hand, 0.03);
    ln(this.legL1, r.lL.hip, r.lL.knee); ln(this.legL2, r.lL.knee, r.lL.ankle);
    ln(this.legR1, r.lR.hip, r.lR.knee); ln(this.legR2, r.lR.knee, r.lR.ankle);
    ct(this.knL, r.lL.knee, 0.03); ct(this.knR, r.lR.knee, 0.03);
    ct(this.ftL, r.lL.ankle, 0.035); ct(this.ftR, r.lR.ankle, 0.035);
    if (p.eq === 'bar') {
      this.bar.style.display = '';
      ln(this.bar, [r.aL.hand[0] - 0.10, r.aL.hand[1]], [r.aR.hand[0] + 0.10, r.aR.hand[1]]);
    } else this.bar.style.display = 'none';
  }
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

export class FrontAnim {
  constructor(svg, ex) {
    this.rig = new FrontRig(svg);
    this.frames = ex.frames;
    this.dur = ex.dur || 1300;
    const box = bboxFront(this.frames);
    const pad = 0.14;
    let w = box.maxX - box.minX + pad * 2, h = box.maxY - box.minY + pad * 2;
    const aspect = 1.12;
    if (w / h < aspect) { const nw = h * aspect; box.minX -= (nw - w) / 2; w = nw; }
    else { const nh = w / aspect; box.minY -= (nh - h) / 2; h = nh; }
    svg.setAttribute('viewBox', `${box.minX} ${-box.maxY - (h - (box.maxY - box.minY)) / 2} ${w} ${h}`);
    this.rig.static.innerHTML = '';
    const floor = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    floor.setAttribute('class', 'floor');
    floor.setAttribute('x1', box.minX - 0.2); floor.setAttribute('x2', box.minX + w + 0.2);
    floor.setAttribute('y1', 0); floor.setAttribute('y2', 0);
    this.rig.static.appendChild(floor);
    this.rig.draw(this.frames[0]);
    this.t0 = performance.now();
    this.raf = null; this.paused = false;
  }
  pos(now) {
    const n = this.frames.length, seg = this.dur, cycle = n * 2 * seg;
    let t = ((now - this.t0) % cycle) / seg;
    if (t > n) t = 2 * n - t;
    const i = Math.min(Math.floor(t), n - 1);
    const f = ease(Math.min(1, t - i));
    return mix(this.frames[i], this.frames[(i + 1) % n], f);
  }
  start() {
    if (this.raf) return;
    const loop = () => { this.raf = requestAnimationFrame(loop); if (!this.paused) this.rig.draw(this.pos(performance.now())); };
    this.raf = requestAnimationFrame(loop);
  }
  stop() { if (this.raf) cancelAnimationFrame(this.raf); this.raf = null; }
  pause() { this.paused = true; this.rig.draw(this.frames[0]); }
  seek(i) { this.paused = true; this.rig.draw(this.frames[i % this.frames.length]); }
}
