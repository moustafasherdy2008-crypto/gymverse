/* plan.js — age bands, goals, training systems, prescription and body maths. */
import { EX } from './exercises.js';

export const GOALS = [
  { id: 'cut', ar: 'تنشيف', d: 'تنزّل دهون وتحافظ على العضل', ic: '🔥' },
  { id: 'bulk', ar: 'تضخيم', d: 'تبني عضل وتزيد وزن', ic: '💪' },
  { id: 'fit', ar: 'لياقة عامة', d: 'تتحرك أحسن وتبقى أنشط', ic: '⚡' }
];

export const BANDS = [
  { id: 'teen', min: 13, max: 17, label: '١٣–١٧', setDelta: -1, restDelta: 30,
    why: 'جسمك لسه بيتبني، فبنقلل مجموعة ونزوّد الراحة عشان كل مجموعة تبقى مفيدة والحركة تفضل صح.' },
  { id: 'young', min: 18, max: 29, label: '١٨–٢٩', setDelta: 0, restDelta: 0,
    why: 'ده أحسن نطاق للتعافي وبناء العضل، فبنمشي على الحجم الكامل والراحة القياسية.' },
  { id: 'mid', min: 30, max: 39, label: '٣٠–٣٩', setDelta: -1, restDelta: 15,
    why: 'التعافي بيبقى أبطأ شوية، فبنشيل مجموعة ونزوّد الراحة ١٥ ثانية عشان تستفيد بنفس الشغل.' },
  { id: 'mature', min: 40, max: 49, label: '٤٠–٤٩', setDelta: -1, restDelta: 30,
    why: 'المفاصل بتاخد وقت أطول ترتاح، فبنقلل الحجم ونختار أجهزة أكتر بدل الأوزان الحرة التقيلة.' },
  { id: 'senior', min: 50, max: 120, label: '٥٠+', setDelta: -2, restDelta: 45,
    why: 'بنقلل الحجم أكتر ونمنع الحركات الانفجارية والضغط على الضهر عشان المفاصل تفضل سليمة.' }
];

export function bandFor(age) {
  const a = Number(age) || 0;
  return BANDS.find(b => a >= b.min && a <= b.max) || BANDS[1];
}

export const SYSTEMS = [
  { id: 'beginner2', ar: 'مبتدئ يومين', days: 2, tag: '٢ أيام',
    line: 'يومين في الأسبوع بس، كل يوم بتمرن الجسم كله بأجهزة وحركات بسيطة — مناسب لو أول مرة تتمرن أو وقتك ضيق جداً.',
    days_ar: ['جسم كامل أ', 'جسم كامل ب'] },
  { id: 'full3', ar: 'فُل بودي ٣ أيام', days: 3, tag: '٣ أيام',
    line: 'تلات أيام في الأسبوع وكل يوم بتمرن الجسم كله — أحسن اختيار لو عايز تبني أساس قوي في وقت معقول.',
    days_ar: ['جسم كامل أ', 'جسم كامل ب', 'جسم كامل ج'] },
  { id: 'ppl3', ar: 'بوش / بول / ليجز ٣ أيام', days: 3, tag: '٣ أيام',
    line: 'تلات أيام: دفع، سحب، رجل — كل عضلة بتاخد شغل مركز ويوم راحة بينهم، مناسب لو بتتمرن ٣ أيام وعايز تركيز أكبر على كل مجموعة.',
    days_ar: ['دفع (صدر وكتف وترايسبس)', 'سحب (ظهر وبايسبس)', 'رجل ومؤخرة'] },
  { id: 'ul4', ar: 'أبر / لوور ٤ أيام', days: 4, tag: '٤ أيام',
    line: 'أربع أيام: نص الجسم العلوي ونصه السفلي بالتبادل — توازن كويس بين الحجم والتعافي، مناسب لو بتتمرن ٤ أيام في الأسبوع.',
    days_ar: ['علوي أ', 'سفلي أ', 'علوي ب', 'سفلي ب'] },
  { id: 'ppl6', ar: 'بوش / بول / ليجز ٦ أيام', days: 6, tag: '٦ أيام',
    line: 'ست أيام في الأسبوع، كل مجموعة عضلية مرتين — أعلى حجم تدريب، مناسب لو بتتمرن ٦ أيام ونومك وأكلك منتظمين.',
    days_ar: ['دفع أ', 'سحب أ', 'رجل أ', 'دفع ب', 'سحب ب', 'رجل ب'] }
];

export function recommend(days) {
  const d = Number(days) || 3;
  if (d <= 2) return 'beginner2';
  if (d === 3) return 'full3';
  if (d === 4) return 'ul4';
  return 'ppl6';
}
export const sysById = id => SYSTEMS.find(s => s.id === id) || SYSTEMS[1];

/* ---- day templates: slots are movement patterns ---- */
const T = {
  beginner2: [
    [['squat', 2], ['hpush', 2], ['hpull', 2], ['glute', 2], ['core', 2]],
    [['hinge', 2], ['vpush', 2], ['vpull', 2], ['quad_iso', 3], ['core', 2]]
  ],
  full3: [
    [['squat', 1], ['hpush', 1], ['hpull', 1], ['iso_shoulder', 3], ['core', 2]],
    [['hinge', 1], ['vpush', 1], ['vpull', 1], ['quad_iso', 3], ['core', 2]],
    [['lunge', 2], ['hpush', 2], ['hpull', 2], ['calf', 3], ['core', 2]]
  ],
  ppl3: [
    [['hpush', 1], ['vpush', 1], ['iso_chest', 3], ['iso_shoulder', 3], ['triceps', 2]],
    [['vpull', 1], ['hpull', 1], ['hpull', 2], ['biceps', 2], ['iso_shoulder', 3]],
    [['squat', 1], ['hinge', 1], ['quad_iso', 3], ['ham_iso', 3], ['glute', 2], ['calf', 3]]
  ],
  ul4: [
    [['hpush', 1], ['vpull', 1], ['vpush', 1], ['hpull', 2], ['biceps', 2], ['triceps', 2]],
    [['squat', 1], ['hinge', 1], ['lunge', 2], ['quad_iso', 3], ['calf', 3]],
    [['vpush', 1], ['hpull', 1], ['iso_chest', 3], ['vpull', 2], ['triceps', 2], ['biceps', 2]],
    [['hinge', 1], ['glute', 1], ['ham_iso', 3], ['squat', 2], ['core', 2], ['calf', 3]]
  ],
  ppl6: [
    [['hpush', 1], ['vpush', 2], ['iso_chest', 3], ['triceps', 3], ['iso_shoulder', 3]],
    [['vpull', 1], ['hpull', 2], ['hpull', 1], ['biceps', 3], ['iso_shoulder', 3]],
    [['squat', 1], ['hinge', 1], ['quad_iso', 3], ['ham_iso', 3], ['calf', 3]],
    [['vpush', 1], ['hpush', 2], ['iso_chest', 3], ['triceps', 2], ['iso_shoulder', 3]],
    [['hpull', 1], ['vpull', 2], ['hpull', 2], ['biceps', 2], ['iso_shoulder', 3]],
    [['hinge', 2], ['squat', 2], ['glute', 1], ['ham_iso', 3], ['core', 2]]
  ]
};

const PAT_LABEL = {
  squat: 'سكوات', hinge: 'ديدليفت/هينج', lunge: 'لانجز', hpush: 'دفع أفقي', vpush: 'دفع فوق الراس',
  hpull: 'سحب أفقي', vpull: 'سحب من فوق', iso_chest: 'عزل صدر', iso_shoulder: 'عزل كتف',
  biceps: 'بايسبس', triceps: 'ترايسبس', quad_iso: 'عزل رجل أمامية', ham_iso: 'عزل رجل خلفية',
  calf: 'سمانة', glute: 'مؤخرة', core: 'بطن', plyo: 'كارديو'
};

export const ROLE_AR = { compound: 'مركب', second: 'ثانوي', iso: 'عزل', core: 'بطن' };
export function roleOf(ex) {
  if (ex.pat === 'core') return 'core';
  if (ex.tier === 1) return 'compound';
  if (ex.tier === 2) return 'second';
  return 'iso';
}

const REP = {
  cut: { compound: [3, '٨–١٢', 90], second: [3, '١٠–١٢', 75], iso: [3, '١٢–١٥', 60], core: [3, '١٥–٢٠', 45] },
  bulk: { compound: [4, '٦–١٠', 120], second: [4, '٨–١٢', 90], iso: [3, '١٢–١٥', 75], core: [3, '١٥', 45] },
  fit: { compound: [3, '١٠–١٢', 75], second: [3, '١٢', 60], iso: [2, '١٢–١٥', 60], core: [3, '١٢–١٥', 45] }
};

export function prescribe(ex, goal, band) {
  const role = roleOf(ex);
  const g = REP[goal] || REP.fit;
  const [sets0, reps, rest0] = g[role];
  const bw = /push_up|diamond|dips|pull_up|inverted|plank|superman|mountain|jumping|air_squat|hanging|dead_bug|crunch|glute_bridge/.test(ex.id);
  const sets = Math.max(2, sets0 + (band ? band.setDelta : 0));
  const rest = Math.max(30, rest0 + (band ? band.restDelta : 0));
  return {
    sets, reps: bw && (role === 'compound' || role === 'second') ? 'أقصى عدد' : reps,
    rest, role, bw: !!bw,
    note: role === 'compound' ? 'التمرين الأساسي في اليوم' : role === 'iso' ? 'عزل — وزن خفيف وتحكم كامل' : role === 'core' ? 'ثبّت بطنك ومتقطعش النفس' : ''
  };
}

function okFor(ex, equip, band) {
  if (ex.equip === 'gym' && equip === 'home') return false;
  if (ex.equip === 'home' && equip === 'gym') return true; // home moves work anywhere
  if (band.id === 'senior' && (ex.plyo || ex.heavy)) return false;
  if (band.id === 'mature' && ex.plyo) return false;
  return true;
}

export function buildPlan({ goal, days, equip, age }) {
  const band = bandFor(age);
  const sysId = recommend(days);
  const tpl = T[sysId];
  const used = {};
  const planDays = tpl.map((slots, i) => {
    const items = slots.map(([pat, tierWant]) => {
      const cands = EX.filter(e => e.pat === pat && okFor(e, equip, band));
      if (!cands.length) return null;
      const scored = cands.map(e => {
        let s = 0;
        if (e.tier === tierWant) s += 4; else s += 1;
        if (equip === 'gym' && e.equip === 'home') s -= 4;
        const u = used[e.id] || 0;
        s -= u * 6;
        if (band.id === 'mature' || band.id === 'senior') { if (e.friendly) s += 2; if (e.heavy) s -= 3; }
        if (band.id === 'teen') { if (e.friendly || e.equip === 'both') s += 1; if (e.heavy) s -= 2; }
        return { e, s };
      });
      scored.sort((a, b) => b.s - a.s || a.e.id.localeCompare(b.e.id));
      const pick = scored[0].e;
      used[pick.id] = (used[pick.id] || 0) + 1;
      return { exId: pick.id, ...prescribe(pick, goal, band) };
    }).filter(Boolean);
    // top up thin days with bodyweight-friendly work that is not already in the plan
    const pool = ['glute_bridge', 'bench_dips', 'mountain_climbers', 'russian_twist', 'jumping_jack', 'superman',
      'plank', 'crunch', 'dead_bug', 'lateral_raise', 'calf_raise', 'lunges', 'air_squat', 'push_up',
      'inverted_row', 'sl_rdl', 'pike_pushup', 'front_raise'];
    for (const id of pool) {
      if (items.length >= 5) break;
      const e = EX.find(x => x.id === id);
      if (!e || !okFor(e, equip, band) || items.some(it => it.exId === id) || used[id]) continue;
      used[id] = 1;
      items.push({ exId: id, ...prescribe(e, goal, band) });
    }
    return { key: sysId + '-' + i, label: sysById(sysId).days_ar[i] || ('يوم ' + (i + 1)), focus: focusOf(items), items };
  });
  return { systemId: sysId, band: band.id, goal, equip, age: Number(age), days: planDays, createdAt: Date.now() };
}

function focusOf(items) {
  const pats = [...new Set(items.map(i => (EX.find(e => e.id === i.exId) || {}).pat))];
  return pats.slice(0, 3).map(p => PAT_LABEL[p] || p).join(' · ');
}

/* ---------------- body maths ---------------- */
export const ACTIVITY = [
  { id: 'a', m: 1.375, ar: '٢–٣ أيام تمرين', d: 'حركة خفيفة في اليوم' },
  { id: 'b', m: 1.55, ar: '٤–٥ أيام تمرين', d: 'تمرين منتظم' },
  { id: 'c', m: 1.725, ar: '٦ أيام أو أكتر', d: 'تمرين يومي تقريباً' }
];
export function activityFor(days) { const d = Number(days) || 3; return d >= 6 ? ACTIVITY[2] : d >= 4 ? ACTIVITY[1] : ACTIVITY[0]; }

export function bmi(kg, cm) {
  const m = cm / 100;
  const v = kg / (m * m);
  const cat = v < 18.5 ? 'نقص وزن' : v < 25 ? 'وزن طبيعي' : v < 30 ? 'زيادة وزن' : 'سمنة';
  return { v, cat, f: `BMI = ${fmt(kg, 1)} ÷ (${fmt(m, 2)} × ${fmt(m, 2)}) = ${fmt(v, 1)}` };
}
export function lbm(kg, cm) {
  const v = 0.407 * kg + 0.267 * cm - 19.2;
  return { v, f: `LBM = (0.407 × ${fmt(kg, 1)}) + (0.267 × ${fmt(cm, 0)}) − 19.2 = ${fmt(v, 1)} كجم` };
}
export function bmr(kg, cm, age) {
  const v = 10 * kg + 6.25 * cm - 5 * age + 5;
  return { v, f: `BMR = (10 × ${fmt(kg, 1)}) + (6.25 × ${fmt(cm, 0)}) − (5 × ${fmt(age, 0)}) + 5 = ${fmt(v, 0)} كالوري` };
}
export function calories(kg, cm, age, days, goal) {
  const b = bmr(kg, cm, age);
  const act = activityFor(days);
  const tdee = b.v * act.m;
  const delta = goal === 'cut' ? -0.15 : goal === 'bulk' ? 0.12 : 0;
  const target = Math.round(tdee * (1 + delta) / 10) * 10;
  const pPerKg = goal === 'cut' ? 2.2 : goal === 'bulk' ? 1.8 : 1.7;
  const protein = Math.round(kg * pPerKg);
  return {
    bmr: b, act, tdee: Math.round(tdee), target, protein, pPerKg,
    fTdee: `TDEE = ${fmt(b.v, 0)} × ${act.m} = ${fmt(tdee, 0)} كالوري`,
    fTarget: goal === 'cut' ? `السعرات = ${fmt(tdee, 0)} − ١٥٪ = ${target} كالوري`
      : goal === 'bulk' ? `السعرات = ${fmt(tdee, 0)} + ١٢٪ = ${target} كالوري`
      : `السعرات = ${fmt(tdee, 0)} كالوري (ثبات)`,
    fProtein: `البروتين = ${fmt(kg, 1)} كجم × ${fmt(pPerKg, 1)} جم = ${protein} جم`
  };
}
export function navyBF(m) {
  const { neck, waist, height } = m;
  if (!neck || !waist || !height) return { error: 'محتاج الرقبة والوسط والطول' };
  if (waist <= neck) return { error: 'الوسط لازم يبقى أكبر من الرقبة عشان المعادلة تشتغل — راجع القياسات' };
  const v = 495 / (1.0324 - 0.19077 * Math.log10(waist - neck) + 0.15456 * Math.log10(height)) - 450;
  if (!isFinite(v) || v < 2 || v > 70) return { error: 'الأرقام مش منطقية — راجع القياسات (سم)' };
  return { v, f: `٤٩٥ ÷ (1.0324 − 0.19077×log(${waist}−${neck}) + 0.15456×log(${height})) − 450 = ${fmt(v, 1)}٪` };
}
export function whtr(waist, height) {
  if (!waist || !height) return null;
  const v = waist / height;
  return { v, f: `الوسط ÷ الطول = ${waist} ÷ ${height} = ${fmt(v, 2)}`, ok: v < 0.5, band: v < 0.4 ? 'نحيف' : v < 0.5 ? 'في النطاق الصحي' : v < 0.6 ? 'أعلى من الصحي' : 'مخاطر صحية' };
}
export function fmt(n, d) { return Number(n).toFixed(d).replace(/\.0+$/, ''); }
export const arNum = n => String(n).replace(/[0-9]/g, c => '٠١٢٣٤٥٦٧٨٩'[c]);
