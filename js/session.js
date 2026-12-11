// session.js - the weekly programme, the daily session, warm-up, swaps, rest day, timer, progression.
/* ---------- exercise progression: what the last set says about next time ---------- */
function renderProgression(){
  const box = $('progList'); if (!box) return;
  box.innerHTML = '';
  const rows = [], seen = new Set();
  // sessions are newest first: the first hit per exercise is his latest set.
  sessions.forEach(s => Object.keys(s.items || {}).forEach(k => {
    const it = s.items[k], meta = EXINFO[k];
    if (seen.has(k) || !it || typeof it !== 'object') return;
    if (typeof it.kg !== 'number' && typeof it.reps !== 'number') return;
    seen.add(k);
    // an exercise of his own keeps its name and its rep target with the set
    rows.push({ name: meta ? L(meta.name) : (it.name || k), target: Number(repTarget(meta ? meta.reps : it.t)) || 12, date:s.date, kg:it.kg, reps:it.reps });
  }));
  if (!rows.length){ box.append(el('p','muted small', L('Ba9i ma kayn 7ta wazn f l-exercices.'))); return; }
  rows.forEach(r => {
    let hint, cls = '';
    if (r.reps == null){ hint = L('Kteb reps l-merra jaya'); }
    else if (r.reps >= r.target){ hint = L('Zid 2.5 kg'); cls = ' good'; }
    else if (r.reps >= r.target - 4){ hint = L('Bqa f nefs l-wazn, zid reps'); }
    else { hint = L('N9es chwiya'); cls = ' warn'; }
    const row = el('div','prow'), nm = el('div','nm', r.name);
    nm.append(el('span','num', (r.kg != null ? r.kg + ' kg' : '—') + (r.reps != null ? ' × ' + r.reps : '') + ' · ' + dShort(r.date)));
    row.append(nm, el('span','pill' + cls, hint)); box.append(row);
  });
}

/* ---------- weekly form ---------- */
function fillForm(c){
  $('ciDate').value = c.date; $('ciWeight').value = c.weightKg == null ? '' : c.weightKg; $('ciWaist').value = c.waistCm == null ? '' : c.waistCm;
  $('ciLift').value = c.lifts == null ? '' : c.lifts; $('ciWalk').value = c.walkDays == null ? '' : c.walkDays; $('ciSleep').value = c.sleepH == null ? '' : c.sleepH;
  $('ciDiet').value = c.dietDays == null ? '' : c.dietDays; $('ciNote').value = c.note || '';
  setRadio('ciCheat', c.cheat); setRadio('ciEnergy', c.energy);
  $('ciMsg').textContent = L('Kat3eddel simana dyal {0}', c.date);
}
$('ciForm').addEventListener('submit', ev => {
  ev.preventDefault();
  const msg = $('ciMsg'), date = $('ciDate').value, w = numOrNull('ciWeight');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)){ msg.textContent = L('Khtar date.'); $('ciDate').focus(); return; }
  if (w == null || w < 40 || w > 250){ msg.textContent = L('Kteb l-wazn b kg (matalan 114.2).'); $('ciWeight').focus(); return; }
  const doc = { date, weightKg: Math.round(w*10)/10, savedAt: new Date().toISOString() };
  const opt = { waistCm:numOrNull('ciWaist'), lifts:numOrNull('ciLift'), walkDays:numOrNull('ciWalk'), sleepH:numOrNull('ciSleep'), dietDays:numOrNull('ciDiet') };
  for (const k in opt) if (opt[k] != null) doc[k] = opt[k];
  const e = radioVal('ciEnergy'); if (e) doc.energy = Number(e);
  const ch = radioVal('ciCheat'); if (ch) doc.cheat = ch;
  const note = $('ciNote').value.trim(); if (note) doc.note = note;
  S.checkins[date] = doc;
  if (!persist()){ msg.textContent = L('Ma tsejjlatch: l-mtsaffe7 ma khellanich n7fed.'); return; }
  msg.textContent = L('Tsejjlat simana dyal {0}.', date);
  ['ciWaist','ciLift','ciWalk','ciSleep','ciDiet','ciNote','ciWeight'].forEach(i => $(i).value = '');
  setRadio('ciCheat', null); setRadio('ciEnergy', null); renderAll();
});

/* ---------- the programme ---------- */
// The base programme of the app, used for a day until he makes that day his own: [id, name, sets, reps, takes a weight].
const PROGRAM = {
  A: { am:[['leg-press','Leg press',3,'10-12',1],['plank','Plank',3,'20-40 tanya',0],['mchi','Mchi 3la tapis',1,'20-30 d9i9a',0]],
       pm:[['chest-press','Chest press',3,'10-12',1],['lat-pulldown','Lat pulldown',3,'10-12',1],['lateral-raises','Lateral raises',2,'12-15',1]] },
  B: { am:[['romanian-deadlift','Romanian deadlift b haltères',3,'10',1],['leg-curl','Leg curl',2,'12',1],['mchi','Mchi 3la tapis',1,'20-30 d9i9a',0]],
       pm:[['seated-row','Seated row',3,'10-12',1],['shoulder-press','Shoulder press b haltères',3,'10-12',1],['biceps-curl','Biceps curl',2,'12',1]] },
  C: { am:[['goblet-squat','Goblet squat (wla squat 3la banc)',3,'10',1],['calf-raises','Calf raises',3,'15',1],['mchi','Mchi 3la tapis',1,'20-30 d9i9a',0]],
       pm:[['incline-press','Développé incliné b haltères',3,'10-12',1],['cable-row','Tirage horizontal',3,'10-12',1],['triceps-pushdown','Triceps pushdown',2,'12',1]] }
};
// The light day: nothing to type, only boxes to tick.
const LIGHT = [['cardio','Vélo wla tapis, khfif',1,'30 d9i9a',0],['stretch','Étirements',1,'10 d9ay9',0],['plank','Plank',3,'20-40 tanya',0]];
// Warm-up before every weights session: 5 minutes, no weight.
const WARM = [['w-walk','Mchi khfif 5 d9ay9'],['w-arm','Dawran dyal l-katif'],['w-hip','Dawran dyal l-7awd o r-rokba'],['w-squat','Squat bla wazn']];
// Substitutes, for a machine that is taken or a joint that hurts.
const ALTS = {
  'leg-press':[['goblet-squat','Goblet squat (wla squat 3la banc)',3,'10',1],['leg-ext','Leg extension',3,'12-15',1]],
  'chest-press':[['incline-press','Développé incliné b haltères',3,'10-12',1],['pushup','Pompes 3la l-banc',3,'8-12',0]],
  'lat-pulldown':[['seated-row','Seated row',3,'10-12',1],['pulldown-machine','Tirage 3la l-machine',3,'10-12',1]],
  'romanian-deadlift':[['leg-curl','Leg curl',2,'12',1]],
  'leg-curl':[['romanian-deadlift','Romanian deadlift b haltères',3,'10',1]],
  'biceps-curl':[['hammer-curl','Hammer curl',2,'12',1]],
  'cable-row':[['seated-row','Seated row',3,'10-12',1]],
  'triceps-pushdown':[['triceps-over','Extension triceps b l-7bla',2,'12',1]],
  'mchi':[['cardio','Vélo wla tapis, khfif',1,'30 d9i9a',0]]
};
// Belly (core) work for the base programme, whatever the goal: none in weeks 1-2 (plank only), one exercise at the end of days B and C
// from week 3, 3 sets and a side plank from week 5. A heavy body (BMI 30+) gets moves that spare the lower back: no crunches.
const CORE = {
  heavy: { B:[['dead-bug','Dead bug',2,'10',0]], C:[['knee-raise','Knee raises (rf3 r-rkabi)',2,'10',0]] },
  normal: { B:[['cable-crunch','Cable crunch',2,'12',1]], C:[['leg-raise','Leg raises',2,'10',0]] }
};
const SIDE_PLANK = ['side-plank','Side plank',2,'20-30 tanya',0];
const CORE_KEYS = new Set(['dead-bug','knee-raise','cable-crunch','leg-raise','side-plank','plank']);
function coreFor(day, week){
  if (week < 3 || !CORE.heavy[day]) return [];
  const last = checkins[checkins.length - 1], bmi = last && plan.heightCm ? last.weightKg / Math.pow(plan.heightCm / 100, 2) : 25;
  const list = CORE[bmi >= 30 ? 'heavy' : 'normal'][day].map(x => week >= 5 ? [x[0], x[1], 3, x[3], x[4]] : x.slice());
  if (week >= 5 && day === 'C') list.push(SIDE_PLANK.slice());
  return list;
}
// Every base exercise name and rep target in one place (progression list, report).
const EXINFO = (() => {
  const m = {};
  const add = x => { if (!m[x[0]]) m[x[0]] = { name: x[1], reps: x[3] }; };
  Object.values(PROGRAM).forEach(d => ['am','pm'].forEach(p => d[p].forEach(add)));
  LIGHT.forEach(add);
  Object.values(ALTS).forEach(l => l.forEach(add));
  [...CORE.heavy.B, ...CORE.heavy.C, ...CORE.normal.B, ...CORE.normal.C, SIDE_PLANK].forEach(add);
  WARM.forEach(add);
  return m;
})();
// The names of the base programme are the only ones with an English translation; a name he typed is shown as he typed it.
const BASE_NAMES = new Set(Object.values(EXINFO).map(m => m.name));
const exName = x => BASE_NAMES.has(x[1]) ? L(x[1]) : x[1];
// The substitute he picked for a slot, if any.
function exActual(x){ const list = ALTS[x[0]], sw = S.swaps[x[0]]; if (list && sw){ const hit = list.find(a => a[0] === sw); if (hit) return hit; } return x; }
const repTarget = s => { const m = String(s).match(/\d+/g); return m ? m[m.length - 1] : ''; };
let sessDirty = false, sessShown = '', saveT = null;

/* ---------- his week ---------- */
// One entry per weekday, Monday first: { type: 'train' | 'light' | 'rest', name, base, items }.
// base: the letter of the app's base programme, used until he edits the day. items: his own exercises once he has,
// each { id, name, sets, reps, w } (w = 1 when it takes a weight). Stored in S.plan.week.
const WEEK_DAYS = ['Tnin','Tlat','Rba3','Khmis','Jom3a','Sbt','L-7edd'];
const WEEK_EN = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
// One 7-day cycle per number of training days: 1 = weights day, 'L' = light day, 0 = rest day.
const WEEK_PATTERN = { 7:[1,1,1,1,1,1,'L'], 6:[1,1,1,1,1,1,0], 5:[1,1,0,1,1,1,0], 4:[1,1,0,1,1,0,0], 3:[1,0,1,0,1,0,0] };
const sessPerDay = () => Number(plan.sessionsPerDay) === 2 ? 2 : 1;
const daysPerWeek = () => { const n = Number(plan.daysPerWeek); return n >= 3 && n <= 7 ? n : 7; };
// The week of someone who trains n days a week, Monday first.
function weekFromPattern(n){
  const pat = WEEK_PATTERN[n] || WEEK_PATTERN[7], out = []; let k = 0;
  pat.forEach(slot => out.push(slot === 1 ? { type:'train', name:'', base:'ABC'[k++ % 3], items:[] }
    : slot === 'L' ? { type:'light', name:'', base:'', items:[] } : { type:'rest', name:'', base:'', items:[] }));
  return out;
}
const DEF_WEEK = weekFromPattern(7);
// An older save has no week: build it from the rotation it was on, so the days do not jump.
function migrateWeek(){
  if (S.plan.week && !weekMissing) return;
  if (!hasPlan(S.plan)){ S.plan = { ...S.plan, week: weekFromPattern(7) }; return; }
  const out = [], t = new Date(), w0 = dowMon(iso(t));
  for (let i = 0; i < 7; i++){
    const d = new Date(t); d.setDate(d.getDate() + ((i - w0 + 7) % 7));
    const c = oldDay(iso(d)).day;
    out.push(c === 'L' ? { type:'light', name:'', base:'', items:[] } : c === 'R' ? { type:'rest', name:'', base:'', items:[] } : { type:'train', name:'', base:c, items:[] });
  }
  S.plan = { ...S.plan, week: out }; persist();
}
const weekEntry = i => (S.plan.week || DEF_WEEK)[i] || { type:'rest', name:'', base:'', items:[] };
// Real dates one by one: adding 24h to a timestamp breaks on daylight-saving days.
function eachDate(from, to, fn){ const d = new Date(from + 'T00:00:00'), end = new Date(to + 'T00:00:00'); while (d <= end){ fn(iso(d)); d.setDate(d.getDate() + 1); } }
function isRest(d){ return !!S.rests[d]; }
// The light day he picked in the old rotation (0 = Monday ... 6 = Sunday), or -1: none.
const lightDay = () => { if (plan.lightDay === null || plan.lightDay === undefined || plan.lightDay === '') return -1; const n = Number(plan.lightDay); return n >= 0 && n <= 6 ? n : -1; };
const dowMon = d => (new Date(d + 'T00:00:00').getDay() + 6) % 7;
// The old rotation (A/B/C counted from the start date). Kept only so an older save can be turned into a week.
function oldDay(date){
  const raw = Math.round((dnum(date) - dnum(plan.startDate)) / 864e5), pre = raw < 0;
  let rest = 0;
  if (!pre) eachDate(plan.startDate, date, d => { if (isRest(d)) rest++; });
  const ld = lightDay();
  if (ld >= 0 && daysPerWeek() === 7){
    let before = 0;
    if (!pre){
      const mon = new Date(date + 'T00:00:00'); mon.setDate(mon.getDate() - dowMon(date));
      const from = iso(mon) > plan.startDate ? iso(mon) : plan.startDate;
      eachDate(from, date, d => { if (d !== date && !isRest(d) && dowMon(d) !== ld) before++; });
    }
    const letter = ['A','B','C'][before % 3], isLight = !pre && dowMon(date) === ld;
    return { day: isRest(date) && !pre ? 'R' : isLight ? 'L' : letter };
  }
  const idx = Math.max(0, raw - rest), pat = WEEK_PATTERN[daysPerWeek()], pos = idx % 7;
  const perWeek = pat.filter(x => x === 1).length;
  const before = Math.floor(idx / 7) * perWeek + pat.slice(0, pos).filter(x => x === 1).length;
  const letter = ['A','B','C'][before % 3], slot = pre ? 1 : pat[pos];
  const planned = slot === 1 ? letter : slot === 'L' ? 'L' : 'R';
  return { day: !pre && isRest(date) ? 'R' : planned };
}
// What the plan says for a date: the entry of that weekday. A day he marks as rest changes nothing else.
function planDay(date){
  const wd = dowMon(date), raw = Math.round((dnum(date) - dnum(plan.startDate)) / 864e5), pre = raw < 0;
  const week = pre ? 1 : Math.floor((raw + dowMon(plan.startDate)) / 7) + 1;
  const entry = weekEntry(pre ? 0 : wd), restToday = !pre && isRest(date);
  return { wd, entry, type: restToday ? 'rest' : entry.type, planType: entry.type, base: entry.type === 'train' ? entry.base || '' : '',
           day: dayTag(entry, wd), name: entry.name || '', week, pre, restToday, planRest: !pre && entry.type === 'rest' };
}
// How a day is named in a saved session: the base letter, L, R, his own name, or D0..D6 for a weekday.
function dayTag(e, wd){ return e.type === 'light' ? 'L' : e.type === 'rest' ? 'R' : e.name || e.base || 'D' + wd; }
function dayInfo(){ return planDay(today()); }
// What he reads for a day: "Day B", "Light day", "Rest", or the name he gave it.
function dayLabel(info){
  if (info.type === 'rest') return L('Rya7a');
  if (info.type === 'light') return L('Nhar khfif');
  return info.name || (info.base ? L('Nhar {0}', info.base) : L(WEEK_DAYS[info.wd]));
}
function tomorrowLabel(){ const d = new Date(); d.setDate(d.getDate() + 1); return dayLabel(planDay(iso(d))); }
// The title of a saved day, for today's report: "Day B", "Light day", "Rest", his own name, or the weekday.
function savedDayTitle(d){
  if (/^[ABC]$/.test(d)) return L('Nhar {0}', d);
  if (d === 'L') return L('Nhar khfif');
  if (d === 'R') return L('Rya7a');
  return /^D[0-6]$/.test(d) ? L(WEEK_DAYS[+d.slice(1)]) : d;
}
// Days in a row he did what the plan says. A weights day counts when it is ticked or marked as rest; a light day
// counts when it is ticked and is skipped otherwise; free days are skipped. A today that is still empty does not break the chain.
function trainStreak(){
  if (!plan.startDate) return 0;
  const d = new Date(); let n = 0;
  for (let i = 0; i < 730 && dnum(iso(d)) >= dnum(plan.startDate); i++, d.setDate(d.getDate() - 1)){
    const ds = iso(d), info = planDay(ds);
    if (info.planType === 'rest') continue;
    const kept = isRest(ds) || !!(S.sessions[ds] && Object.values(S.sessions[ds].items || {}).some(x => x && x.done));
    if (kept) n++;
    else if (info.planType === 'light' || i === 0) continue;
    else break;
  }
  return n;
}
function lastEntry(key){
  const t = today();
  for (const s of sessions) if (s.date < t && s.items && s.items[key] && (typeof s.items[key].kg === 'number' || typeof s.items[key].reps === 'number')) return s.items[key];
  return null;
}
// The exercise as it is shown and saved: a base item with the changes of his goal and his substitute, or his own item as it is.
const actual = item => { const b = item[5]; return b ? forGoal(exActual(b)) : item; };
// What he does on a day: [id, name, sets, reps, takes a weight, the base item it comes from or null].
function dayList(info){
  const e = info.entry;
  if (e.type === 'light') return LIGHT.map(x => x.slice().concat([x]));
  if (e.type !== 'train') return [];
  if (e.base){ const p = PROGRAM[e.base]; return p.am.concat(p.pm, coreFor(e.base, info.week)).map(x => x.slice().concat([x])); }
  return e.items.map(it => [it.id, it.name, it.sets, it.reps, it.w, null]);
}
// One visit: walk first, then all the weights, the core work last. Two sessions: morning and evening, as in PROGRAM.
function sessionParts(list, info){
  if (!info.base) return [['L-7adid', list]];
  const nAm = PROGRAM[info.base].am.length, am = list.slice(0, nAm), pm = list.slice(nAm);
  if (sessPerDay() === 2) return [['Sba7', am], ['3chiya', pm]];
  const all = am.concat(pm), core = all.filter(x => CORE_KEYS.has(x[0]));
  return [['Mchi (bda bih)', all.filter(x => x[0] === 'mchi' || x[0] === 'cardio')], ['L-7adid', all.filter(x => x[0] !== 'mchi' && x[0] !== 'cardio' && !CORE_KEYS.has(x[0])).concat(core)]];
}
// The goal decides sets, reps and how much walking in the base programme. Losing: more reps and more walking. Gaining: heavier
// compound lifts, fewer reps, little cardio (ACSM 2026: at least ~10 hard sets per muscle a week for size).
const COMPOUND = new Set(['leg-press','chest-press','lat-pulldown','romanian-deadlift','seated-row','shoulder-press','goblet-squat','incline-press','cable-row','pulldown-machine','leg-ext']);
function goalType(){
  if (plan.goalType === 'lose' || plan.goalType === 'gain' || plan.goalType === 'keep') return plan.goalType;
  const first = checkins[0], w = first ? first.weightKg : plan.goalKg;
  return plan.goalKg < w - 1 ? 'lose' : plan.goalKg > w + 1 ? 'gain' : 'keep';
}
function forGoal(x){
  const g = goalType(), y = x.slice();
  if (y[0] === 'mchi'){ y[3] = g === 'gain' ? '10 d9ay9' : g === 'keep' ? '15-20 d9i9a' : '20-30 d9i9a'; return y; }
  if (y[0] === 'cardio'){ y[3] = g === 'gain' ? '15 d9i9a' : '30 d9i9a'; return y; }
  if (!y[4]) return y; // plank, stretching: same for everyone
  if (g === 'gain'){ if (COMPOUND.has(y[0])){ y[2] = 4; y[3] = '6-10'; } else { y[2] = 3; y[3] = '10-12'; } }
  else if (g === 'keep'){ if (COMPOUND.has(y[0])){ y[2] = 3; y[3] = '8-12'; } }
  return y;
}
/* ---------- today's session ---------- */
function renderSession(force){
  if (sessDirty) saveSession(true); // what he typed is kept before the rows are drawn again
  const info = dayInfo(), mine = S.sessions[today()];
  const stamp = today() + info.day + info.week + lang + (mine ? mine.savedAt : '');
  if (!force && stamp === sessShown) return;
  sessShown = stamp;
  const body = $('sxBody'); body.innerHTML = '';
  $('sxDay').textContent = dayLabel(info);
  $('sxRest').textContent = L('Lyoum rya7a');
  $('sxForm').hidden = info.type === 'rest';
  $('restBox').hidden = info.type === 'rest';
  $('sxRest').hidden = info.planRest;
  if (info.planRest){
    $('sxSub').textContent = L('Lyoum rya7a f l-plan dyalek. Ghedda: {0}.', tomorrowLabel());
    body.append(el('div','empty', L('Nhar rya7a. Mchi chwiya ila bghiti, o rje3 ghedda.')));
    return;
  }
  if (info.restToday){
    $('sxSub').textContent = L('Lyoum rya7a. Ghedda: {0}.', tomorrowLabel());
    body.append(el('div','empty', L('Nhar rya7a. Ma kayn 7ta seance lyoum.')));
    return;
  }
  $('sxSub').textContent = info.pre ? L('Katbda nhar {0}. Hada howa awal nhar.', dShort(plan.startDate)) : (info.week <= 2 && info.base ? L('Simana {0}: 2 sets ghir, wazn khfif, khelli 3-4 reps f l-jib.', info.week) : L('Simana {0}: khelli 2-3 reps f l-jib. Zid l-wazn mnin tdir 12 n9iyin.', info.week));
  $('sxSub').textContent += ' ' + L(goalType() === 'gain' ? 'Hadaf: tzid. Khdem t9il o zid l-wazn kol merra.' : goalType() === 'keep' ? 'Hadaf: tb9a f l-wazn o tbni l-3adala.' : 'Hadaf: tn9es. Bzaf d l-mchi o l-7adid bach t7fed l-3adala.');
  const list = dayList(info);
  if (!list.length){
    // a weights day with nothing in it yet
    const box = el('div','empty', L('Had nhar khawi f l-program. Zid l-exercices mn "Jadwal dyal simana" f Kter.'));
    const go = el('button','link', L('Beddel l-program')); go.type = 'button';
    go.onclick = () => { location.hash = 'kter'; setTimeout(() => { const t = $('weekProg'); if (t) t.scrollIntoView({ block:'start', behavior:'smooth' }); }, 120); };
    box.append(document.createTextNode(' '), go); body.append(box);
  }
  // The warm-up matters on a weights day; a light day is already easy.
  if (list.some(item => !!actual(item)[4])){ const head = el('div','ex-head'); head.append(el('span'), el('span','','kg'), el('span','','reps')); body.append(head); }
  if (info.type === 'train'){
    body.append(el('div','part', L('Warm-up 5 min')));
    WARM.forEach(w => {
      const key = w[0], name = L(w[1]), saved = (mine && mine.items && mine.items[key]) || {};
      const row = el('div','ex'), cb = el('input'); cb.type = 'checkbox'; cb.id = 'sx-' + key + '-done'; cb.checked = !!saved.done;
      cb.setAttribute('aria-label', L('{0}: derta', name));
      const nm = el('div','nm', name); nm.style.gridColumn = '2 / -1';
      row.append(cb, nm);
      if (saved.done) row.classList.add('done');
      cb.addEventListener('change', () => { row.classList.toggle('done', cb.checked); saveSession(); });
      body.append(row);
    });
  }
  sessionParts(list, info).forEach(part => {
    if (!part[1].length) return;
    body.append(el('div','part', L(part[0])));
    part[1].forEach(item => {
      const x = actual(item), key = x[0], name = exName(x), sets = x[2], reps = L(x[3]), hasKg = !!x[4];
      const saved = (mine && mine.items && mine.items[key]) || {};
      // the first two weeks stay at two sets in the base programme
      const n = info.base && info.week <= 2 ? Math.min(sets, 2) : sets;
      const row = el('div','ex'), cb = el('input'); cb.type = 'checkbox'; cb.id = 'sx-' + key + '-done'; cb.checked = !!saved.done; cb.setAttribute('aria-label', L('{0}: derta', name));
      const nm = el('div','nm', name), prev = hasKg ? lastEntry(key) : null;
      nm.append(el('span','num', (sets > 1 || hasKg ? n + ' x ' : '') + reps + (prev && prev.kg != null ? L(' · akhir merra {0} kg', prev.kg) + (prev.reps != null ? ' × ' + prev.reps : '') : '')));
      if (item[5] && ALTS[item[5][0]]){
        const sw = el('button','link', L('Beddel l-exercice')); sw.type = 'button';
        sw.onclick = () => showSwaps(row, item[5]);
        nm.append(sw);
      }
      row.append(cb, nm);
      if (hasKg){
        const kg = el('div','kg'), inp = el('input'); inp.type = 'number'; inp.step = '0.5'; inp.min = '0'; inp.max = '500'; inp.inputMode = 'decimal'; inp.id = 'sx-' + key + '-kg';
        inp.setAttribute('aria-label', L('{0}: wazn b kg', name)); if (typeof saved.kg === 'number') inp.value = saved.kg; else if (prev && prev.kg != null) inp.placeholder = prev.kg;
        inp.addEventListener('input', queueSave); kg.append(inp);
        const rp = el('div','kg'), rin = el('input'); rin.type = 'number'; rin.step = '1'; rin.min = '0'; rin.max = '100'; rin.inputMode = 'numeric'; rin.id = 'sx-' + key + '-reps';
        rin.setAttribute('aria-label', L('{0}: reps', name)); if (typeof saved.reps === 'number') rin.value = saved.reps; else rin.placeholder = repTarget(x[3]);
        rin.addEventListener('input', queueSave);
        rp.append(rin); row.append(kg, rp);
      } else nm.style.gridColumn = '2 / -1';
      if (saved.done) row.classList.add('done');
      cb.addEventListener('change', () => { row.classList.toggle('done', cb.checked); saveSession(); });
      body.append(row);
    });
  });
  setRadio('sxFeel', mine ? mine.feel : null); $('sxNote').value = mine && mine.note ? mine.note : ''; autoGrow($('sxNote'));
}
// The pills that let him swap an exercise, shown under the row.
function showSwaps(row, base){
  const old = row.nextElementSibling;
  if (old && old.classList.contains('swaps')){ old.remove(); return; }
  const box = el('div','swaps'), cur = S.swaps[base[0]] || '';
  const opts = [{ key:'', label:L('Rje3 l l-asl') + ' · ' + L(base[1]) }].concat((ALTS[base[0]] || []).map(a => ({ key:a[0], label:L(a[1]) })));
  opts.forEach(o => {
    const b = el('button','', o.label); b.type = 'button';
    b.setAttribute('aria-pressed', o.key === cur ? 'true' : 'false');
    b.onclick = () => {
      if (o.key) S.swaps[base[0]] = o.key; else delete S.swaps[base[0]];
      persist(); renderSession(true); $('sxMsg').textContent = L('Beddelna: {0}', o.label);
    };
    box.append(b);
  });
  row.after(box);
}
// What he types is saved a moment later, so nothing is lost if the app is closed or the phone stops it.
function queueSave(){ sessDirty = true; clearTimeout(saveT); saveT = setTimeout(() => saveSession(true), 400); }
function saveSession(quiet){
  clearTimeout(saveT); saveT = null;
  const info = dayInfo();
  if (info.type === 'rest'){ sessDirty = false; return; } // a rest day has no session to save
  const msg = $('sxMsg'), list = dayList(info), items = {};
  const val = id => { const e = $(id); return e ? e.value.trim() : ''; };
  const on = id => { const e = $(id); return !!(e && e.checked); };
  WARM.forEach(w => { if (on('sx-' + w[0] + '-done')) items[w[0]] = { done:true }; });
  list.forEach(item => {
    const x = actual(item), key = x[0], it = { done: on('sx-' + key + '-done') };
    if (x[4]){
      const v = val('sx-' + key + '-kg').replace(',', '.'), n = Number(v); if (v !== '' && !isNaN(n) && n >= 0) it.kg = n;
      const r = val('sx-' + key + '-reps'), m = Number(r); if (r !== '' && !isNaN(m) && m >= 0) it.reps = Math.round(m);
    }
    it.t = String(x[3]); // the rep target of that day
    if (!EXINFO[key]) it.name = String(x[1]).slice(0, 40); // an exercise of his own keeps its name
    if (it.done || it.kg != null || it.reps != null) items[key] = it;
  });
  const feel = radioVal('sxFeel'), note = $('sxNote').value.trim();
  if (!Object.keys(items).length && !feel && !note){
    sessDirty = false;
    const mine = S.sessions[today()], keys = new Set(list.map(item => actual(item)[0]));
    // everything is empty: the session of today goes, unless it holds exercises that are no longer on the screen
    if (mine && !Object.keys(mine.items || {}).some(k => !k.startsWith('w-') && !keys.has(k))){
      delete S.sessions[today()]; sessShown = ''; persist(); renderProgression(); renderRecap(); renderStats();
    }
    if (!quiet) msg.textContent = L('3ellem 3la l-exercices li derti wla kteb l-awzan.');
    return;
  }
  const doc = { date: today(), day: info.day, week: info.week, items, savedAt: new Date().toISOString() };
  if (feel) doc.feel = feel; if (note) doc.note = note;
  S.sessions[doc.date] = doc;
  if (!persist()){ msg.textContent = L('Ma tsejjlatch: l-mtsaffe7 ma khellanich n7fed.'); return; }
  sessDirty = false; sessShown = today() + info.day + info.week + lang + doc.savedAt;
  if (!quiet){
    const done = Object.values(items).filter(i => i.done).length, total = document.querySelectorAll('#sxBody input[type="checkbox"]').length;
    msg.textContent = L('Tsejjlat ({0}/{1}).', done, total) + (done === total ? L(' Bsa7a o ra7a.') : '');
  }
  renderProgression(); renderRecap(); renderDayReport();
}
$('sxSave').onclick = () => saveSession();
$('sxNote').addEventListener('input', queueSave);
document.querySelectorAll('input[name="sxFeel"]').forEach(r => r.addEventListener('change', () => saveSession()));

/* ---------- rest day ---------- */
$('sxRest').onclick = () => {
  const t = today(), msg = $('sxRestMsg');
  saveSession(true); // what was typed is kept before the screen changes
  if (S.rests[t]) delete S.rests[t]; else S.rests[t] = true;
  if (!persist()){ msg.textContent = L('Ma tsejjlatch: l-mtsaffe7 ma khellanich n7fed.'); return; }
  msg.textContent = S.rests[t] ? L('Rya7a tsejjlat.') : L('Rya7a tms7at.');
  renderSession(true); renderStats(); renderBackupBanner();
};

/* ---------- rest timer ---------- */
let restSec = 60, restTick = null, restEnd = 0, audioCtx = null;
function restShow(){ const left = Math.max(0, Math.ceil((restEnd - Date.now()) / 1000)); $('restTxt').textContent = Math.floor(left/60) + ':' + String(left % 60).padStart(2,'0'); }
function restStop(text){ clearInterval(restTick); restTick = null; restEnd = 0; $('restBox').classList.remove('on'); $('restGo').textContent = L('Bda'); if (text != null) $('restTxt').textContent = text; }
function restBeep(){
  try { if (navigator.vibrate) navigator.vibrate([220,120,220,120,220]); } catch (e) {}
  try {
    if (!audioCtx) return;
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = 'sine'; o.frequency.value = 880; g.gain.value = 0.14;
    o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + 0.45);
  } catch (e) {}
}
$('restLen').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  restSec = Number(b.dataset.s) || 60;
  $('restLen').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
  if (!restTick) $('restTxt').textContent = '0:00';
});
$('restGo').onclick = () => {
  if (restTick){ restStop('0:00'); return; }
  // The tap is the gesture that lets the phone play the beep later.
  try { const C = window.AudioContext || window.webkitAudioContext; if (C && !audioCtx) audioCtx = new C(); if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume(); } catch (e) {}
  restEnd = Date.now() + restSec * 1000;
  $('restBox').classList.add('on'); $('restGo').textContent = L('7bes'); restShow();
  clearInterval(restTick);
  restTick = setInterval(() => {
    if (Date.now() >= restEnd){ restStop(L('Sali. Rje3 l l-7adid.')); restBeep(); }
    else restShow();
  }, 250);
};

/* ---------- the weekly programme: the editor in Kter ---------- */
// The draft is what is on the screen; it becomes his week only when he saves it.
let wkDraft = null;
function wkLoad(){ wkDraft = JSON.parse(JSON.stringify(S.plan.week || DEF_WEEK)); wkRender(); }
function wkRender(){
  const box = $('weekProg'); if (!box) return;
  box.innerHTML = '';
  wkDraft.forEach((d, i) => {
    const card = el('section','wday'), head = el('div','whead');
    head.append(el('h3','', L(WEEK_DAYS[i])));
    const seg = el('div','seg'); seg.setAttribute('role','radiogroup'); seg.setAttribute('aria-label', L(WEEK_DAYS[i]));
    [['train','L-7adid'],['light','Nhar khfif'],['rest','Rya7a']].forEach(([ty, lab]) => {
      const id = 'wt' + i + ty, r = el('input'), lb = el('label','', L(lab));
      r.type = 'radio'; r.name = 'wt' + i; r.id = id; r.value = ty; r.checked = d.type === ty; lb.htmlFor = id;
      r.addEventListener('change', () => { d.type = ty; $('wkMsg').textContent = ''; wkRender(); });
      seg.append(r, lb);
    });
    head.append(seg); card.append(head);
    if (d.type === 'train'){
      const nmI = el('input'); nmI.type = 'text'; nmI.maxLength = 24; nmI.placeholder = L('Smiya dyal n-nhar (matalan: Dhar)');
      nmI.value = d.name || ''; nmI.setAttribute('aria-label', L('Smiya dyal n-nhar'));
      nmI.addEventListener('input', () => { d.name = nmI.value.slice(0, 24); });
      card.append(nmI);
      const list = el('div','wlist');
      if (d.base && !d.items.length){
        // the base programme of the app, read only, until he makes the day his own
        PROGRAM[d.base].am.concat(PROGRAM[d.base].pm).forEach(x => list.append(el('div','wbase', L(x[1]) + ' · ' + x[2] + ' × ' + L(x[3]))));
        list.append(el('p','muted small', L('Had nhar fih l-program l-asasi dyal l-app. Zid exercise wla ms7 l-lista bach yweli dyalek.')));
      } else {
        d.items.forEach((it, j) => list.append(wkRow(d, it, i, j)));
        if (!d.items.length) list.append(el('p','muted small', L('L-lista dyal had nhar khawya. Zid exercise wla khtar nhar khfif wla rya7a.')));
      }
      card.append(list);
      const row = el('div','row');
      const add = el('button','', L('Zid exercise')); add.type = 'button';
      add.onclick = () => {
        $('wkMsg').textContent = '';
        if (d.base && !d.items.length) wkMaterialise(d);
        if (d.items.length >= 20){ $('wkMsg').textContent = L('Bzaf men 20 exercise f nhar.'); return; }
        d.items.push({ id: 'u' + Date.now().toString(36) + d.items.length, name: '', sets: 3, reps: '10-12', w: 1 });
        wkRender();
        const last = $('wnm-' + i + '-' + (d.items.length - 1)); if (last) last.focus();
      };
      const clr = el('button','link', L('Ms7 l-lista')); clr.type = 'button';
      twoStep(clr, 'Ms7 l-lista', () => { d.base = ''; d.items = []; $('wkMsg').textContent = ''; wkRender(); });
      row.append(add, clr); card.append(row);
    }
    box.append(card);
  });
}
// The base list of a day becomes his own copy of it, which he can then change.
function wkMaterialise(d){
  if (!d.base) return;
  d.items = PROGRAM[d.base].am.concat(PROGRAM[d.base].pm).map(x => ({ id: x[0], name: x[1], sets: x[2], reps: x[3], w: x[4] }));
  d.base = '';
}
function wkRow(d, it, i, j){
  const row = el('div','wrow');
  const nm = el('input'); nm.type = 'text'; nm.maxLength = 40; nm.id = 'wnm-' + i + '-' + j; nm.value = it.name || ''; nm.placeholder = L('Smiya dyal l-exercise'); nm.setAttribute('aria-label', L('Smiya dyal l-exercise'));
  nm.addEventListener('input', () => { it.name = nm.value.slice(0, 40); });
  const st = el('input'); st.type = 'number'; st.min = '1'; st.max = '10'; st.inputMode = 'numeric'; st.value = it.sets; st.setAttribute('aria-label', 'sets');
  st.addEventListener('input', () => { const n = Number(st.value); it.sets = n >= 1 && n <= 10 ? Math.round(n) : 1; });
  const rp = el('input'); rp.type = 'text'; rp.maxLength = 12; rp.value = it.reps || ''; rp.placeholder = 'reps'; rp.setAttribute('aria-label', 'reps');
  rp.addEventListener('input', () => { it.reps = rp.value.slice(0, 12); });
  const foot = el('div','wrow wfoot'), kg = el('label','wkg'), kc = el('input'), del = el('button','link', L('7iyed'));
  kc.type = 'checkbox'; kc.checked = it.w !== 0; kc.id = 'wkg-' + i + '-' + j; kg.htmlFor = kc.id;
  kc.addEventListener('change', () => { it.w = kc.checked ? 1 : 0; });
  kg.append(kc, document.createTextNode(L('Kayakhod wazn')));
  del.type = 'button';
  twoStep(del, '7iyed', () => { d.items = d.items.filter(x => x !== it); wkRender(); });
  foot.append(kg, del); row.append(nm, st, rp, foot);
  return row;
}
$('wkSave').onclick = () => {
  for (const d of wkDraft) if (d.type === 'train'){
    d.items = d.items.filter(it => it.name.trim()); // a row left without a name is dropped
    if (!d.base && !d.items.length){ $('wkMsg').textContent = L('Nhar {0} khawi: zid fih exercise, wla khtar nhar khfif wla rya7a.', L(WEEK_DAYS[wkDraft.indexOf(d)])); wkRender(); return; }
  }
  S.plan = { ...S.plan, week: JSON.parse(JSON.stringify(wkDraft)), planAt: today() };
  $('wkMsg').textContent = persist() ? L('L-program tsejjel.') : L('Ma tsejjelch.');
  sessDirty = false; renderAll(true);
};
