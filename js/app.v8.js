import { EX, CATS, getEx } from './exercises.js';
import { Anim, FrontAnim } from './rig.js';
import * as PL from './plan.js';

const KEY = 'gymverse.v1';
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const N = n => PL.arNum(n);
const num = s => String(s);
const todayISO = () => new Date().toISOString().slice(0, 10);

let S = { profile: null, plan: null, sessions: [], weights: [], measures: [], active: null, seen: 0 };
try { const raw = localStorage.getItem(KEY); if (raw) S = Object.assign(S, JSON.parse(raw)); } catch (e) {}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

let anim = null, cur = 'onb', draft = {}, navStack = [];
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 1900); }
function show(id) {
  document.querySelector('.screen.on .motion-pilot video')?.pause();
  if (anim) { anim.stop(); anim = null; }
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === 's-' + id));
  cur = id;
  const tabs = { home: 1, lib: 1, body: 1, prog: 1 };
  $('#nav').classList.toggle('hide', !tabs[id]);
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === id));
  $('#top').classList.toggle('hide', id === 'onb' || id === 'wk' || id === 'det');
  window.scrollTo(0, 0);
}
function mountRig(host, ex, opts = {}) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'rig');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  g.setAttribute('class', 'world');
  g.setAttribute('transform', 'scale(1,-1)');
  svg.appendChild(g);
  host.appendChild(svg);
  const A = ex.view === 'front' ? FrontAnim : Anim;
  const a = new A(svg, ex);
  if (opts.animate) a.start(); else { a.paused = true; a.still(); }
  return a;
}

/* ================= onboarding ================= */
const STEPS = ['welcome', 'age', 'body', 'goal', 'days', 'equip', 'result'];
function renderOnb() {
  show('onb');
  const step = draft.step || 0;
  const dots = STEPS.map((_, i) => `<i class="dot ${i <= step ? 'on' : ''}"></i>`).join('');
  const b = $('#onb-body');
  const nav = (ok = true, label = 'التالي') => `<div class="btn-row" style="margin-top:18px">
      ${step > 0 ? '<button class="btn ghost" data-onb="back">رجوع</button>' : ''}
      <button class="btn primary" data-onb="next">${label}</button></div>`;

  if (STEPS[step] === 'welcome') {
    b.innerHTML = `<div class="step-dots">${dots}</div>
      <div style="text-align:center;padding:26px 0 8px"><img src="./assets/logo.png" alt="GYMVERSE" style="width:70%;max-width:250px"></div>
      <h2 style="text-align:center;margin-top:18px">أهلاً بيك في GYMVERSE</h2>
      <p class="lead" style="text-align:center">تطبيق تمرين عربي كامل: خطة على مقاسك، ٥١ تمرين بأنيميشن، ومتابعة للتمرين والوزن. كله شغال من غير نت.</p>
      <div class="card"><div class="row"><span class="pill gym">بدون حساب</span><span class="pill">بدون نت</span><span class="pill">عربي</span></div>
      <p class="small muted" style="margin:10px 0 0">هنحتاج منك ٥ أسئلة بس عشان نبني الخطة.</p></div>
      <div class="btn-row" style="margin-top:18px"><button class="btn primary" data-onb="next">يلا نبدأ</button></div>`;
  } else if (STEPS[step] === 'age') {
    b.innerHTML = `<div class="step-dots">${dots}</div><h2>عندك كام سنة؟</h2>
      <p class="lead">السن لوحده بيغيّر عدد المجموعات والراحة واختيار التمارين، وده اللي بنعمله تلقائي.</p>
      <div class="field"><label>السن</label><input class="input" id="f-age" type="number" inputmode="numeric" min="12" max="80" value="${draft.age || ''}" placeholder="مثال: 18"></div>
      <div class="seg" id="age-quick">${[16, 18, 20, 25, 30, 40].map(a => `<button data-age="${a}" class="${draft.age == a ? 'on' : ''}">${N(a)}</button>`).join('')}</div>
      ${nav(!!draft.age)}`;
  } else if (STEPS[step] === 'body') {
    b.innerHTML = `<div class="step-dots">${dots}</div><h2>وزنك وطولك</h2>
      <p class="lead">بنستخدمهم في حساب BMI والسعرات والبروتين، وكمان في متابعة الوزن.</p>
      <div class="field"><label>الوزن (كجم)</label><input class="input" id="f-weight" type="number" inputmode="decimal" value="${draft.weight || ''}" placeholder="مثال: 70"></div>
      <div class="field"><label>الطول (سم)</label><input class="input" id="f-height" type="number" inputmode="numeric" value="${draft.height || ''}" placeholder="مثال: 175"></div>
      ${nav(!!draft.weight && !!draft.height)}`;
  } else if (STEPS[step] === 'goal') {
    b.innerHTML = `<div class="step-dots">${dots}</div><h2>هدفك إيه؟</h2>
      <p class="lead">الهدف بيحدد عدد التكرارات والراحة والسعرات.</p>
      <div class="choices">${PL.GOALS.map(g => `<button class="choice ${draft.goal === g.id ? 'on' : ''}" data-goal="${g.id}">
        <span class="ic">${g.ic}</span><span><span class="t">${g.ar}</span><span class="d">${g.d}</span></span></button>`).join('')}</div>
      ${nav(!!draft.goal)}`;
  } else if (STEPS[step] === 'days') {
    b.innerHTML = `<div class="step-dots">${dots}</div><h2>تقدر تتمرن كام يوم في الأسبوع؟</h2>
      <p class="lead">من الأيام اللي عندك بنختار النظام المناسب.</p>
      <div class="seg" id="days-seg">${[2, 3, 4, 5, 6].map(d => `<button data-days="${d}" class="${draft.days == d ? 'on' : ''}">${N(d)} أيام</button>`).join('')}</div>
      ${nav(!!draft.days)}`;
  } else if (STEPS[step] === 'equip') {
    b.innerHTML = `<div class="step-dots">${dots}</div><h2>بتتمرن فين؟</h2>
      <p class="lead">لو في البيت بنختار تمارين من غير أجهزة.</p>
      <div class="choices">
        <button class="choice ${draft.equip === 'gym' ? 'on' : ''}" data-equip="gym"><span class="ic">🏋️</span><span><span class="t">جيم</span><span class="d">بار وأجهزة ودامبلز</span></span></button>
        <button class="choice ${draft.equip === 'home' ? 'on' : ''}" data-equip="home"><span class="ic">🏠</span><span><span class="t">البيت</span><span class="d">بوزن الجسم وحركات من غير معدات</span></span></button>
      </div>
      ${nav(!!draft.equip)}`;
  } else {
    const band = PL.bandFor(draft.age);
    const sys = PL.sysById(PL.recommend(draft.days));
    const cal = PL.calories(draft.weight, draft.height, draft.age, draft.days, draft.goal);
    b.innerHTML = `<div class="step-dots">${dots}</div>
      <p class="small lime b">خطتك جاهزة</p>
      <h2 style="margin-bottom:6px">${sys.ar}</h2>
      <p class="lead" style="margin-bottom:14px">${sys.line}</p>
      <div class="card">
        <div class="row between"><span class="muted small">النظام اللي اخترناه ليك</span><span class="badge">${N(sys.days)} أيام / أسبوع</span></div>
        <p class="small" style="margin:10px 0 0">اخترناه لأنك قلت إنك تقدر تتمرن <b>${N(draft.days)} أيام</b> في الأسبوع${draft.days <= 2 ? '، فأقل نظام مناسب هو يومين جسم كامل.' : draft.days === 3 ? '، و٣ أيام جسم كامل بتدّي كل عضلة شغل مرتين في الأسبوع.' : draft.days === 4 ? '، والأبر/لوور بيقسّم الشغل على ٤ أيام بتوازن.' : '، فالنظام بيوزّع الشغل على ٦ أيام بمجموعة عضلية كل يوم.'}</p>
      </div>
      <div class="card">
        <div class="row between"><span class="muted small">السن: ${N(draft.age)} سنة</span><span class="badge">نطاق ${band.label}</span></div>
        <p class="small" style="margin:10px 0 0">${band.why}</p>
        <p class="tiny muted" style="margin:8px 0 0">التأثير: ${band.setDelta === 0 ? 'نفس عدد المجموعات' : (band.setDelta > 0 ? '+' : '') + N(band.setDelta) + ' مجموعة'} · الراحة ${band.restDelta === 0 ? 'زي ما هي' : '+' + N(band.restDelta) + ' ثانية'} · ${draft.equip === 'home' ? 'تمارين من غير أجهزة' : 'تمارين بالبار والأجهزة'}.</p>
      </div>
      <div class="card">
        <div class="row between"><span class="muted small">سعراتك اليومية (تقدير)</span><span class="b lime">${N(cal.target)}</span></div>
        <p class="tiny muted" style="margin:6px 0 0">بروتين ${N(cal.protein)} جم في اليوم. التفاصيل والحسابات في تبويب «جسمي».</p>
      </div>
      <div class="btn-row" style="margin-top:18px"><button class="btn ghost" data-onb="back">تعديل</button><button class="btn primary" data-onb="finish">شوف الخطة</button></div>`;
  }
}

document.addEventListener('click', e => {
  const t = e.target.closest('[data-onb],[data-age],[data-goal],[data-days],[data-equip],[data-tab],[data-day],[data-ex],[data-start],[data-sets],[data-tick],[data-ext],[data-libcat],[data-act],[data-addw],[data-addm],[data-reset],[data-back]');
  if (!t) return;
  const d = t.dataset;
  if (d.tab) { go(d.tab); return; }
  if (d.back !== undefined) { const p = navStack.pop(); go(p || 'home', { back: true }); return; }
  if (d.age) { draft.age = +d.age; renderOnb(); }
  if (d.goal) { draft.goal = d.goal; renderOnb(); }
  if (d.days) { draft.days = +d.days; renderOnb(); }
  if (d.equip) { draft.equip = d.equip; renderOnb(); }
  if (d.onb === 'back') { draft.step = Math.max(0, (draft.step || 0) - 1); renderOnb(); }
  if (d.onb === 'next') {
    if (STEPS[(draft.step || 0)] === 'age') { const v = +$('#f-age').value; if (v >= 12 && v <= 80) draft.age = v; }
    if (STEPS[(draft.step || 0)] === 'body') { const w = +$('#f-weight').value, h = +$('#f-height').value; if (w > 25 && h > 120) { draft.weight = w; draft.height = h; } }
    if (!canNext()) { toast('كمّل البيانات الأول'); return; }
    draft.step = (draft.step || 0) + 1; renderOnb();
  }
  if (d.onb === 'finish') finishOnb();
  if (d.libcat !== undefined) { lib.cat = d.libcat; renderLib(); }
  if (d.day !== undefined) { startSession(+d.day); }
  if (d.start) { startSession(nextDayIndex()); }
  if (d.ex) { openDetail(d.ex); }
  if (d.tick) { tickSet(+d.tick); }
  if (d.sets) { wkGo(+d.sets); }
  if (d.ext) { extendTimer(+d.ext); }
  if (d.act === 'finish') { finishSession(); }
  if (d.act === 'quit') { S.active = null; save(); stopTimerUI(); go('home'); }
  if (d.act === 'addweight') { addWeight(); }
  if (d.act === 'addmeasure') { addMeasure(); }
  if (d.act === 'reset') { if (confirm('هتمسح بياناتك وترجع من الأول؟')) { localStorage.removeItem(KEY); location.reload(); } }
});
function canNext() {
  const s = STEPS[draft.step || 0];
  if (s === 'age') return !!draft.age;
  if (s === 'body') return !!draft.weight && !!draft.height;
  if (s === 'goal') return !!draft.goal;
  if (s === 'days') return !!draft.days;
  if (s === 'equip') return !!draft.equip;
  return true;
}
function finishOnb() {
  S.profile = { age: +draft.age, weight: +draft.weight, height: +draft.height, goal: draft.goal, days: +draft.days, equip: draft.equip, at: Date.now() };
  S.plan = PL.buildPlan(S.profile);
  S.weights = S.weights || [];
  if (!S.weights.length) S.weights.push({ date: todayISO(), kg: +draft.weight });
  save(); go('home'); toast('خطتك جاهزة 💪');
}

function go(tab, opts = {}) {
  if (!S.profile && tab !== 'onb') { draft = { step: 0 }; renderOnb(); return; }
  if (!opts.back && cur && cur !== tab) { navStack.push(cur); if (navStack.length > 12) navStack.shift(); }
  if (tab === 'home') renderHome();
  else if (tab === 'lib') renderLib();
  else if (tab === 'body') renderBody();
  else if (tab === 'prog') renderProg();
}

/* ================= home ================= */
function weekStart(d = new Date()) {
  const x = new Date(d); const day = x.getDay();
  const diff = (day + 1) % 7; x.setDate(x.getDate() - diff); x.setHours(0, 0, 0, 0); return x;
}
function sessionsThisWeek() {
  const ws = weekStart().getTime();
  return S.sessions.filter(s => new Date(s.date).getTime() >= ws);
}
function nextDayIndex() {
  const n = S.plan.days.length;
  const counts = S.plan.days.map(d => S.sessions.filter(s => s.dayKey === d.key).length);
  let best = 0; for (let i = 1; i < n; i++) if (counts[i] < counts[best]) best = i;
  return best;
}
function renderHome() {
  show('home');
  const p = S.profile, plan = S.plan, band = PL.bandFor(p.age), sys = PL.sysById(plan.systemId);
  const idx = nextDayIndex(), day = plan.days[idx];
  const wk = sessionsThisWeek().length;
  const ws = weekStart();
  const dots = ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'].map((lbl, i) => {
    const dt = new Date(ws); dt.setDate(ws.getDate() + i);
    const done = S.sessions.some(s => s.date.slice(0, 10) === dt.toISOString().slice(0, 10));
    return `<div style="text-align:center;flex:1"><div class="tiny muted">${lbl}</div>
      <div style="width:26px;height:26px;border-radius:9px;margin:4px auto 0;background:${done ? 'var(--lime)' : 'var(--surface2)'};border:1px solid ${done ? 'var(--lime)' : 'var(--line)'}"></div></div>`;
  }).join('');
  $('#home-body').innerHTML = `
    <div class="row between" style="margin:4px 0 12px">
      <div><div class="h-title">${sys.ar}</div><div class="sub">${sys.tag} · ${p.equip === 'home' ? 'في البيت' : 'في الجيم'} · ${PL.GOALS.find(g => g.id === p.goal).ar}</div></div>
      <div class="badge">${N(wk)} من ${N(sys.days)}</div>
    </div>
    <div class="card" style="background:linear-gradient(160deg,rgba(203,248,0,.10),transparent 65%)">
      <div class="row between"><span class="small muted">تمرين النهاردة</span><span class="pill gym">${N(day.items.length)} تمارين</span></div>
      <h3 style="font-size:20px;margin:6px 0 2px">${esc(day.label)}</h3>
      <p class="small muted" style="margin:0 0 12px">${esc(day.focus)}</p>
      <button class="btn primary" data-start="1">ابدأ التمرين</button>
    </div>
    <div class="section-title">أسبوعك</div>
    <div class="card"><div class="row" style="gap:4px">${dots}</div></div>
    <div class="section-title">خطة الأسبوع</div>
    ${plan.days.map((d, i) => `<button class="day ${i === idx ? 'today' : ''}" data-day="${i}">
      <span class="num">${N(i + 1)}</span>
      <span class="grow"><span class="nm">${esc(d.label)}</span><span class="ex">${d.items.map(it => esc((getEx(it.exId) || {}).ar || '')).slice(0, 2).join(' · ')}${d.items.length > 2 ? ' …' : ''}</span></span>
      <span class="chev">‹</span></button>`).join('')}
    <div class="section-title">السن والحجم</div>
    <div class="card"><div class="row between"><span class="small">نطاق عمرك: <b>${band.label}</b></span><span class="pill">${band.setDelta === 0 ? 'حجم قياسي' : (band.setDelta > 0 ? '+' : '') + N(band.setDelta) + ' مجموعة'}</span></div>
      <p class="small muted" style="margin:8px 0 0">${band.why}</p></div>
    <div class="btn-row" style="margin-top:14px">
      <button class="btn sm ghost" data-tab="body">جسمي وحساباتي</button>
      <button class="btn sm ghost" data-tab="prog">تقدّمي</button>
    </div>`;
}

/* ================= library ================= */
const lib = { cat: 'all', q: '' };
function libRow(e) {
  return `<button class="ex-row" data-ex="${e.id}">
      <span class="thumb" data-thumb="${e.id}"></span>
      <span class="grow"><span class="nm">${esc(e.ar)}</span><span class="en">${esc(e.en)}</span>
      <span class="mu">${e.muscles.slice(0, 2).join(' · ')}</span></span>
      <span class="chev">‹</span></button>`;
}
function libFilter() {
  const q = lib.q.trim().toLowerCase();
  return EX.filter(e => (lib.cat === 'all' || e.cat === lib.cat) &&
    (!q || e.ar.includes(q) || e.en.toLowerCase().includes(q) || e.muscles.join(' ').includes(q)));
}
function renderLib() {
  show('lib');
  $('#lib-body').innerHTML = `
    <div class="searchbar"><input id="lib-q" placeholder="دوّر على تمرين…" value="${esc(lib.q)}"></div>
    <div class="chips">
      <button class="pill ${lib.cat === 'all' ? 'on' : ''}" data-libcat="all">الكل ${N(EX.length)}</button>
      ${CATS.map(c => `<button class="pill ${lib.cat === c.id ? 'on' : ''}" data-libcat="${c.id}">${c.ar}</button>`).join('')}
    </div>
    <div id="lib-list">${libFilter().map(libRow).join('') || '<p class="muted small">مفيش نتايج — جرّب كلمة تانية.</p>'}</div>`;
  paintThumbs();
  const inp = $('#lib-q');
  inp.addEventListener('input', () => { lib.q = inp.value; const l = $('#lib-list'); l.innerHTML = libFilter().map(libRow).join('') || '<p class="muted small">مفيش نتايج.</p>'; paintThumbs(); });
}
function paintThumbs() {
  document.querySelectorAll('[data-thumb]').forEach(host => {
    if (host.dataset.done) return;
    host.dataset.done = '1';
    const e = getEx(host.dataset.thumb); if (!e) return;
    if (!PILOT_CLIPS.has(e.id)) { mountRig(host, e, {}); return; }
    const img = document.createElement('img');
    img.className = 'thumb-still';
    img.alt = e.ar;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.addEventListener('error', () => { host.innerHTML = ''; mountRig(host, e, {}); });
    img.src = `./media/exercises/${e.id}.webp`;
    host.innerHTML = '';
    host.appendChild(img);
  });
}

/* ================= exercise detail ================= */
const PILOT_CLIPS = new Set(['air_squat', 'back_squat', 'barbell_curl', 'barbell_row', 'bench_dips', 'bench_press', 'bulgarian', 'cable_kickback', 'calf_raise', 'chest_press_machine', 'concentration_curl', 'crunch', 'db_bench', 'db_fly', 'db_shoulder_press', 'dead_bug', 'deadlift', 'diamond_pushup', 'face_pull', 'front_raise', 'glute_bridge', 'good_morning', 'hammer_curl', 'hanging_leg_raise', 'hip_thrust', 'incline_press', 'inverted_row', 'jumping_jack', 'lat_pulldown', 'lateral_raise', 'leg_curl', 'leg_extension', 'leg_press', 'lunges', 'mountain_climbers', 'ohp', 'one_arm_row', 'overhead_ext', 'pike_pushup', 'plank', 'pull_up', 'push_up', 'pushdown', 'rdl', 'rear_delt_fly', 'russian_twist', 'seated_row', 'skull_crusher', 'sl_rdl', 'superman', 'upright_row']);
function motionHtml(slot, e) {
  const rig = `<div class="rig-wrap"><div id="${slot}-rig"></div></div>`;
  if (!PILOT_CLIPS.has(e.id)) return rig;
  return `<div id="${slot}-motion" class="motion-pilot"><img class="motion-still" alt="${esc(e.ar)}" loading="lazy" decoding="async"></div>
    <details class="motion-diagram"><summary>رسم العضلات</summary>${rig}</details>`;
}
function activateMotion(slot, e) {
  const host = $(`#${slot}-rig`), still = $(`#${slot}-motion img`);
  if (!still) { anim = mountRig(host, e, {animate:true}); return; }
  const reveal = host.closest('details');
  const renderStill = () => { if (!host.firstChild) mountRig(host, e); };
  reveal.addEventListener('toggle', () => { if (reveal.open) renderStill(); });
  still.addEventListener('error', () => {
    const box = still.parentElement;
    if (box) box.style.display = 'none';
    renderStill();
    reveal.open = true;
  });
  still.src = `./media/exercises/${e.id}.webp`;
}
function openDetail(id) {
  const e = getEx(id); if (!e) return;
  const band = PL.bandFor(S.profile ? S.profile.age : 25);
  const pr = PL.prescribe(e, S.profile ? S.profile.goal : 'fit', band);
  if (cur !== 'det') navStack.push(cur);
  show('det');
  $('#det-body').innerHTML = `
    <button class="btn sm ghost" data-back style="margin:8px 0 12px">‹ رجوع</button>
    <div class="det-head"><h1>${esc(e.ar)}</h1><div class="en">${esc(e.en)}</div></div>
    ${motionHtml('det', e)}
    <div class="row" style="gap:6px;flex-wrap:wrap;margin:12px 0">
      ${e.muscles.map(m => `<span class="pill">${esc(m)}</span>`).join('')}
      <span class="pill gym">${e.equip === 'home' ? 'بدون معدات' : e.equip === 'both' ? 'أي مكان' : 'جيم'}</span>
    </div>
    <div class="kv">
      <div class="k"><div class="l">مجموعات</div><div class="v">${N(pr.sets)}</div></div>
      <div class="k"><div class="l">تكرارات</div><div class="v">${num(pr.reps)}</div></div>
      <div class="k"><div class="l">راحة</div><div class="v">${N(pr.rest)}ث</div></div>
    </div>
    <div class="card"><div class="section-title" style="margin:0 0 8px">الطريقة</div><p class="small" style="margin:0">${esc(e.how)}</p></div>
    <div class="section-title">نصايح التقنية</div>
    <div class="card">${e.cues.map(c => `<div class="cue"><span class="dot"></span><span>${esc(c)}</span></div>`).join('')}</div>
    <div class="section-title">أشهر غلطة</div>
    <div class="warn">${esc(e.mistake)}</div>
    <div class="section-title">خطوات في الجيم</div>
    <div class="card"><ol class="steps">${e.steps.map(s => `<li><span>${esc(s)}</span></li>`).join('')}</ol></div>
    ${PILOT_CLIPS.has(e.id) ? '' : '<p class="tiny muted" style="margin-top:14px">الأنيميشن رسم توضيحي مبني على الحركة نفسها، مش فيديو لفرد حقيقي.</p>'}`;
  activateMotion('det', e);
}

/* ================= workout ================= */
function startSession(dayIdx) {
  const day = S.plan.days[dayIdx]; if (!day) return;
  S.active = { dayKey: day.key, dayIdx, idx: 0, ticked: {}, startedAt: Date.now(), timer: null };
  save(); show('wk'); renderWk();
}
function activeDay() { return S.plan.days.find(d => d.key === S.active.dayKey); }
function renderWk() {
  if (anim) { anim.stop(); anim = null; }
  document.querySelector('#wk-motion video')?.pause();
  if (!S.active) { go('home'); return; }
  const day = activeDay(), items = day.items, i = S.active.idx, it = items[i], e = getEx(it.exId);
  const totalSets = items.reduce((a, x) => a + x.sets, 0);
  const doneSets = items.reduce((a, x) => a + (S.active.ticked[x.exId] || []).filter(Boolean).length, 0);
  const ticked = S.active.ticked[it.exId] || [];
  $('#wk-body').innerHTML = `
    <div class="wk-top">
      <button class="btn sm ghost" data-act="quit">✕</button>
      <div class="grow"><div class="tiny muted">${esc(day.label)}</div><div class="wk-bar"><i style="width:${Math.round(doneSets / totalSets * 100)}%"></i></div></div>
      <div class="tiny muted">${N(doneSets)} من ${N(totalSets)}</div>
    </div>
    <div class="row between" style="margin:6px 0 4px">
      <div><div class="h-title" style="font-size:20px">${esc(e.ar)}</div><div class="tiny muted" style="direction:ltr;text-align:right">${esc(e.en)}</div></div>
      <div class="tiny muted">${N(i + 1)} من ${N(items.length)}</div>
    </div>
    ${motionHtml('wk', e)}
    <div class="row" style="gap:6px;margin:10px 0;flex-wrap:wrap">
      <span class="pill gym">${N(it.sets)} مجموعات</span><span class="pill">${num(it.reps)}</span><span class="pill">راحة ${N(it.rest)}ث</span>
    </div>
    <div class="sets">${Array.from({ length: it.sets }).map((_, k) => `
      <button class="set ${ticked[k] ? 'done' : ''}" data-tick="${k}">
        <span class="n">${ticked[k] ? '✓' : N(k + 1)}</span>
        <span class="grow"><span class="rr">${num(it.reps)}</span> <span class="tiny muted">${k === 0 ? '· أول مجموعة تسخين خفيف' : ''}</span></span>
        <span class="chk"></span>
      </button>`).join('')}</div>
    <div class="btn-row" style="margin-top:14px">
      <button class="btn ghost" data-sets="-1" ${i === 0 ? 'disabled' : ''}>السابق</button>
      ${i < items.length - 1 ? `<button class="btn primary" data-sets="1">التمرين اللي بعده</button>`
        : `<button class="btn primary" data-act="finish">خلّصت التمرين</button>`}
    </div>
    <div style="height:200px"></div>`;
  activateMotion('wk', e);
  paintTimer();
}
function wkGo(delta) {
  const items = activeDay().items;
  S.active.idx = Math.min(items.length - 1, Math.max(0, S.active.idx + delta));
  save(); renderWk();
}
function tickSet(k) {
  const it = activeDay().items[S.active.idx];
  const arr = S.active.ticked[it.exId] || (S.active.ticked[it.exId] = Array(it.sets).fill(false));
  arr[k] = !arr[k];
  const doneCount = arr.filter(Boolean).length;
  if (arr[k] && doneCount < it.sets) startRest(it.rest);
  save(); renderWk();
}
function finishSession() {
  const day = activeDay();
  const totalSets = day.items.reduce((a, x) => a + (S.active.ticked[x.exId] || []).filter(Boolean).length, 0);
  const minutes = Math.max(1, Math.round((Date.now() - S.active.startedAt) / 60000));
  S.sessions.push({
    id: 's' + Date.now(), date: new Date().toISOString(), dayKey: day.key, dayLabel: day.label,
    sets: totalSets, exercises: day.items.length, minutes
  });
  S.active = null; save(); stopTimerUI();
  const wk = sessionsThisWeek().length;
  if (anim) { anim.stop(); anim = null; }
  show('wk');
  $('#wk-body').innerHTML = `<div class="done-box"><div class="big">💪</div>
    <h2 style="margin:10px 0 4px">تمام، التمرين اتسجل</h2>
    <p class="muted small">${N(totalSets)} مجموعة · ${N(day.items.length)} تمارين · ${N(minutes)} دقيقة</p>
    <p class="small">تمريناتك هذا الأسبوع: <b class="lime">${N(wk)}</b></p>
    <div class="btn-row" style="margin-top:18px"><button class="btn ghost" data-tab="prog">شوف تقدّمي</button><button class="btn primary" data-tab="home">تمام</button></div></div>`;
  if (navigator.vibrate) navigator.vibrate(120);
}

/* ---------- rest timer ---------- */
function startRest(sec) { S.active.timer = { endsAt: Date.now() + sec * 1000, total: sec }; save(); paintTimer(); }
function extendTimer(sec) { if (!S.active || !S.active.timer) return; S.active.timer.endsAt += sec * 1000; S.active.timer.total += sec; save(); paintTimer(); }
function stopTimerUI() { $('#timer').classList.remove('on'); }
function paintTimer() {
  const box = $('#timer');
  const t = S.active && S.active.timer;
  if (!t) { box.classList.remove('on'); return; }
  const left = Math.max(0, Math.ceil((t.endsAt - Date.now()) / 1000));
  if (left <= 0) { box.classList.remove('on'); return; }
  box.classList.add('on');
  $('#t-num').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  $('#t-bar').style.width = Math.max(0, Math.min(100, (left / t.total) * 100)) + '%';
}
setInterval(() => {
  if (!S.active || !S.active.timer) return;
  const left = S.active.timer.endsAt - Date.now();
  paintTimer();
  if (left <= 0) {
    if (navigator.vibrate) navigator.vibrate([80, 60, 80]);
    S.active.timer = null; save(); paintTimer();
  }
}, 250);

/* ================= body: composition + measurements ================= */
const M_FIELDS = [
  { k: 'neck', ar: 'الرقبة', req: 1 }, { k: 'waist', ar: 'الوسط', req: 1 },
  { k: 'chest', ar: 'الصدر' }, { k: 'arm', ar: 'الذراع' }, { k: 'forearm', ar: 'الساعد' },
  { k: 'thigh', ar: 'الفخذ' }, { k: 'calf', ar: 'السمانة' }, { k: 'wrist', ar: 'الرسغ' }
];
let measDraft = {};
function renderBody() {
  show('body');
  const p = S.profile;
  const b = PL.bmi(p.weight, p.height);
  const l = PL.lbm(p.weight, p.height);
  const c = PL.calories(p.weight, p.height, p.age, p.days, p.goal);
  const goalAr = PL.GOALS.find(g => g.id === p.goal).ar;
  const last = S.measures[0];
  const bf = last ? PL.navyBF(last) : null;
  const wt = last ? PL.whtr(last.waist, last.height) : null;
  $('#body-body').innerHTML = `
    <div class="h-title" style="margin:6px 0 2px">جسمي وحساباتي</div>
    <p class="sub">كل الأرقام دي <b>تقديرات</b> مبنية على معادلات مشهورة، مش قياس دقيق.</p>
    <div class="section-title">تكوين الجسم</div>
    <div class="stats">
      <div class="stat"><div class="v">${PL.fmt(b.v, 1)}</div><div class="l">BMI</div></div>
      <div class="stat"><div class="v">${PL.fmt(l.v, 1)}</div><div class="l">كتلة بلا دهون (كجم)</div></div>
      <div class="stat"><div class="v">${N(c.target)}</div><div class="l">سعرات / يوم</div></div>
    </div>
    <div class="card" style="margin-top:10px">
      <div class="row between"><span class="b">مؤشر كتلة الجسم</span><span class="badge">${b.cat}</span></div>
      <div class="calc"><span class="f">${b.f}</span>المعادلة: الوزن ÷ مربع الطول بالمتر. النطاق الصحي ١٨.٥ – ٢٤.٩.</div>
    </div>
    <div class="card">
      <div class="row between"><span class="b">الكتلة بدون دهون (LBM)</span><span class="badge">${PL.fmt(l.v, 1)} كجم</span></div>
      <div class="calc"><span class="f">${l.f}</span>معادلة Boer للرجالة — بتقدّر العضل والعضم والمياه من غير الدهون.</div>
    </div>
    <div class="card">
      <div class="row between"><span class="b">السعرات اليومية</span><span class="badge">${N(c.target)} كالوري</span></div>
      <div class="calc">
        <span class="f">${c.bmr.f}</span>
        <span class="f">${c.fTdee}</span>
        <span class="f">${c.fTarget}</span>
        <span class="f">${c.fProtein}</span>
        BMR بمعادلة Mifflin-St Jeor، ومضروب في معامل النشاط <b>${c.act.m}</b> (${c.act.ar}). الهدف <b>${goalAr}</b>، والبروتين ${PL.fmt(c.pPerKg, 1)} جم لكل كجم.
      </div>
    </div>
    <div class="section-title">قياسات الجسم</div>
    <div class="card">
      <p class="small muted" style="margin:0 0 12px">اكتب محيطات جسمك بالسنتيمتر. الرقبة والوسط إجباريين لحساب نسبة الدهون.</p>
      <div class="field"><label>الطول (سم)</label><input class="input" id="m-height" type="number" inputmode="numeric" value="${measDraft.height || p.height}"></div>
      ${M_FIELDS.map(f => `<div class="field"><label>${f.ar}${f.req ? ' *' : ' (اختياري)'}</label>
        <input class="input" id="m-${f.k}" type="number" inputmode="decimal" value="${measDraft[f.k] || (last ? last[f.k] || '' : '')}"></div>`).join('')}
      <button class="btn primary" data-act="addmeasure" style="margin-top:6px">احسب وسجّل القياس</button>
    </div>
    ${bf && !bf.error ? `<div class="card">
      <div class="row between"><span class="b">نسبة الدهون (طريقة البحرية)</span><span class="badge">${PL.fmt(bf.v, 1)}٪</span></div>
      <div class="calc"><span class="f">${bf.f}</span>معادلة US Navy للمحيطات — تقدير، وبيبقى أدق لو القياس على نفس المكان كل مرة.</div>
      ${wt ? `<div class="row between" style="margin-top:10px"><span class="small">الوسط ÷ الطول</span><span class="badge">${PL.fmt(wt.v, 2)} · ${wt.band}</span></div>
      <div class="calc"><span class="f">${wt.f}</span>النطاق الصحي أقل من <b>٠.٥٠</b>. من ٠.٥ لـ ٠.٦ أعلى من الصحي، وفوق ٠.٦ مخاطر أعلى.</div>` : ''}
    </div>` : (last ? `<div class="warn">${(PL.navyBF(last) || {}).error || ''}</div>` : '')}
    <div class="section-title">تاريخ القياسات</div>
    <div class="card">${S.measures.length ? S.measures.map((m, i) => {
      const prev = S.measures[i + 1];
      const d = prev ? (m.bf - prev.bf) : null;
      return `<div class="log-row"><span class="num">${m.date}</span>
        <span class="muted">وسط ${N(m.waist)} · رقبة ${N(m.neck)}</span>
        <span><b class="lime">${PL.fmt(m.bf, 1)}٪</b>${d != null ? ` <span class="tiny muted">(${d > 0 ? '+' : ''}${PL.fmt(d, 1)})</span>` : ''}</span></div>`;
    }).join('') : '<p class="small muted" style="margin:0">لسه مفيش قياسات مسجلة.</p>'}</div>
    <button class="btn ghost sm" data-act="reset" style="margin-top:20px">مسح البيانات والبدء من جديد</button>
    <div style="height:8px"></div>`;
}
function addMeasure() {
  const g = id => { const el = document.getElementById(id); return el ? parseFloat(el.value) : NaN; };
  const m = { date: todayISO(), height: g('m-height') };
  M_FIELDS.forEach(f => { const v = g('m-' + f.k); if (v > 0) m[f.k] = v; });
  if (!m.neck || !m.waist) { toast('اكتب الرقبة والوسط'); return; }
  const r = PL.navyBF(m);
  if (r.error) { toast(r.error); return; }
  m.bf = +r.v.toFixed(1);
  S.measures.unshift(m);
  S.measures = S.measures.slice(0, 40);
  measDraft = {};
  save(); renderBody(); toast('اتسجل القياس');
}

/* ================= progress ================= */
function renderProg() {
  show('prog');
  const wk = sessionsThisWeek().length;
  const total = S.sessions.length;
  const w = S.weights.slice().sort((a, b) => a.date.localeCompare(b.date));
  const cur = w.length ? w[w.length - 1].kg : (S.profile ? S.profile.weight : 0);
  const first = w.length ? w[0].kg : cur;
  const diff = +(cur - first).toFixed(1);
  const pts = w.slice(-12);
  let spark = '';
  if (pts.length > 1) {
    const vals = pts.map(p => p.kg);
    const mn = Math.min(...vals), mx = Math.max(...vals);
    const span = mx - mn || 1;
    const coords = vals.map((v, i) => `${(i / (vals.length - 1)) * 280 + 10},${70 - ((v - mn) / span) * 56}`).join(' ');
    spark = `<svg viewBox="0 0 300 80" style="width:100%;height:80px"><polyline points="${coords}" fill="none" stroke="#cbf800" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
      ${vals.map((v, i) => `<circle cx="${(i / (vals.length - 1)) * 280 + 10}" cy="${70 - ((v - mn) / span) * 56}" r="3" fill="#cbf800"/>`).join('')}</svg>`;
  }
  $('#prog-body').innerHTML = `
    <div class="h-title" style="margin:6px 0 12px">تقدّمي</div>
    <div class="stats">
      <div class="stat"><div class="v">${N(wk)}</div><div class="l">تمرين هذا الأسبوع</div></div>
      <div class="stat"><div class="v">${N(total)}</div><div class="l">إجمالي التمرينات</div></div>
      <div class="stat"><div class="v">${PL.fmt(cur, 1)}</div><div class="l">الوزن الحالي</div></div>
    </div>
    <div class="section-title">سجل الوزن</div>
    <div class="card">
      <div class="row" style="gap:8px">
        <input class="input" id="w-kg" type="number" inputmode="decimal" placeholder="وزنك النهاردة (كجم)" style="flex:1">
        <button class="btn primary sm" data-act="addweight">أضف</button>
      </div>
      ${spark}
      ${w.length ? w.slice().reverse().slice(0, 8).map((x, i, arr) => {
        const prev = arr[i + 1];
        const d = prev ? +(x.kg - prev.kg).toFixed(1) : null;
        return `<div class="log-row"><span class="num">${x.date}</span><span class="b">${PL.fmt(x.kg, 1)} كجم</span>
          <span class="tiny muted">${d == null ? 'أول تسجيل' : (d > 0 ? '+' : '') + PL.fmt(d, 1)}</span></div>`;
      }).join('') : '<p class="small muted">لسه مفيش تسجيلات.</p>'}
      ${diff !== 0 ? `<p class="tiny muted" style="margin:8px 0 0">الفرق من أول تسجيل: ${diff > 0 ? '+' : ''}${PL.fmt(diff, 1)} كجم</p>` : ''}
    </div>
    <div class="section-title">آخر التمرينات</div>
    <div class="card">${S.sessions.length ? S.sessions.slice(-6).reverse().map(s => `<div class="log-row">
        <span>${esc(s.dayLabel)}</span><span class="muted tiny">${new Date(s.date).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' })}</span>
        <span class="b">${N(s.sets)} مجموعة</span></div>`).join('') : '<p class="small muted" style="margin:0">لسه متمرنتش — ابدأ أول تمرين من تبويب «التمرين».</p>'}</div>
    <div style="height:8px"></div>`;
}
function addWeight() {
  const el = $('#w-kg'); const v = parseFloat(el.value);
  if (!(v > 25 && v < 300)) { toast('اكتب وزن منطقي'); return; }
  const d = todayISO();
  const ex = S.weights.find(x => x.date === d);
  if (ex) ex.kg = v; else S.weights.push({ date: d, kg: v });
  save(); renderProg(); toast('اتسجل الوزن');
}

/* ================= boot ================= */
function boot() {
  const sp = $('#splash');
  const done = () => { sp.classList.add('gone'); setTimeout(() => sp.remove(), 600); };
  setTimeout(done, 2500);
  sp.addEventListener('click', done);
  document.getElementById('t-skip').addEventListener('click', () => { if (S.active) { S.active.timer = null; save(); paintTimer(); } });
  if (S.profile && S.plan) {
    if (S.active) { show('wk'); renderWk(); } else { go('home'); }
  } else { draft = { step: 0 }; renderOnb(); }
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
  }
}
boot();
