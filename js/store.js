// store.js - the saved data: localStorage, clean, load, save.
/* ---------- storage: everything lives in this phone's localStorage ---------- */
const KEY = 'daftar-gym-v1';
// No built-in numbers: every phone starts empty and fills these in on the first-run screen.
// week: his programme, one entry per weekday (see js/session.js). sessionsPerDay (1 or 2) and daysPerWeek (3 to 7)
// only feed the calorie estimate. planAt: the day he last saved his programme (the monthly reminder counts from it).
const DEF = { heightCm:null, goalKg:null, kcal:null, proteinG:null, startDate:null, sex:null, age:null, kcalAt:null, sessionsPerDay:null, daysPerWeek:null, planAt:null, goalType:null, lightDay:null, week:null };
let weekMissing = false; // an older save had no week yet: its rotation is turned into one at start
let S = { plan:{}, settings:{}, checkins:{}, sessions:{}, meals:[], rests:{}, water:{}, foods:[], swaps:{}, dayfood:{}, menu:[] };
let plan = { ...DEF }, checkins = [], sessions = [], meals = [], view = 'week', storageOk = true, lang = 'en';
const $ = id => document.getElementById(id);
function clean(o){
  const out = { plan:{}, settings:{}, checkins:{}, sessions:{}, meals:[], rests:{}, water:{}, foods:[], swaps:{}, dayfood:{}, menu:[] };
  if (!o || typeof o !== 'object') return out;
  if (o.plan && typeof o.plan === 'object') for (const k in DEF) if (o.plan[k] != null) out.plan[k] = o.plan[k];
  out.plan.week = cleanWeek(out.plan.week);
  if (o.settings && typeof o.settings === 'object'){
    if (['auto','light','dark'].includes(o.settings.theme)) out.settings.theme = o.settings.theme;
    if (['khdar', 'majorelle', 'zafran', 'ward', 'zitoun', 'bnafsaji'].includes(o.settings.palette)) out.settings.palette = o.settings.palette;
    if (['dar','en'].includes(o.settings.lang)) out.settings.lang = o.settings.lang;
    if (typeof o.settings.backupAt === 'string' && !isNaN(Date.parse(o.settings.backupAt))) out.settings.backupAt = o.settings.backupAt;
    if (Number(o.settings.v) === 2) out.settings.v = 2;
    if (Number(o.settings.menuV) === 1) out.settings.menuV = 1;
  }
  const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s);
  if (o.checkins && typeof o.checkins === 'object') for (const k in o.checkins) { const c = o.checkins[k]; if (isDate(k) && c && typeof c.weightKg === 'number') out.checkins[k] = { ...c, date:k }; }
  if (o.sessions && typeof o.sessions === 'object') for (const k in o.sessions) { const s = o.sessions[k]; if (isDate(k) && s && typeof s === 'object') out.sessions[k] = { ...s, date:k }; }
  if (o.rests && typeof o.rests === 'object') for (const k in o.rests) if (isDate(k) && o.rests[k]) out.rests[k] = true;
  if (o.water && typeof o.water === 'object') for (const k in o.water) { const n = Number(o.water[k]); if (isDate(k) && n > 0) out.water[k] = Math.min(30, Math.round(n)); }
  if (Array.isArray(o.foods)) out.foods = o.foods.filter(f => f && f.name).slice(0, 60).map(f => ({
    name: String(f.name).slice(0, 60), kcal: Math.max(0, Math.min(3000, Math.round(Number(f.kcal) || 0))),
    proteinG: Math.max(0, Math.min(300, Math.round(Number(f.proteinG) || 0))), off: !!f.off }));
  if (o.swaps && typeof o.swaps === 'object') for (const k in o.swaps) if (typeof o.swaps[k] === 'string' && o.swaps[k]) out.swaps[k] = o.swaps[k];
  // dayfood[date] = { eaten: { ftour:true, ... }, note: '...' }: the plan meals he ticked that day.
  if (o.dayfood && typeof o.dayfood === 'object') for (const k in o.dayfood) {
    const d = o.dayfood[k]; if (!isDate(k) || !d || typeof d !== 'object') continue;
    const eaten = {}; if (d.eaten && typeof d.eaten === 'object') for (const m in d.eaten) if (d.eaten[m] && /^[a-z0-9-]{1,20}$/.test(m)) eaten[m] = true;
    const note = typeof d.note === 'string' ? d.note.slice(0, 600) : '';
    if (Object.keys(eaten).length || note) out.dayfood[k] = note ? { eaten, note } : { eaten };
  }
  // menu = his own meals: [{ id, name, desc, kcal, proteinG }]. Empty for a new user.
  if (Array.isArray(o.menu)) out.menu = o.menu.filter(m => m && m.name && /^[a-z0-9-]{1,20}$/.test(String(m.id || ''))).slice(0, 30).map(m => ({
    id: String(m.id), name: String(m.name).slice(0, 60), desc: typeof m.desc === 'string' ? m.desc.slice(0, 160) : '',
    kcal: Math.max(0, Math.min(3000, Math.round(Number(m.kcal) || 0))), proteinG: Math.max(0, Math.min(300, Math.round(Number(m.proteinG) || 0))) }));
  if (Array.isArray(o.meals)) out.meals = o.meals.filter(m => m && isDate(m.date || '')).map(m => ({ id:String(m.id || (m.ts + '-' + Math.random().toString(36).slice(2,7))), ts:Number(m.ts) || 0, date:m.date, text:String(m.text || ''), kcal:Number(m.kcal) || 0, proteinG:Number(m.proteinG) || 0, off:!!m.off }));
  return out;
}
// His week, checked piece by piece. Anything wrong falls back on the base programme.
function cleanWeek(w){
  if (!Array.isArray(w)) return JSON.parse(JSON.stringify(DEF_WEEK));
  const out = [];
  for (let i = 0; i < 7; i++){
    const d = w[i] && typeof w[i] === 'object' ? w[i] : {}, type = ['train','light','rest'].includes(d.type) ? d.type : 'train';
    const items = Array.isArray(d.items) ? d.items.filter(it => it && typeof it === 'object').slice(0, 20).map((it, j) => ({
      id: typeof it.id === 'string' && /^[a-z0-9-]{1,30}$/.test(it.id) ? it.id : 'u' + i + '-' + j + 'x',
      name: String(it.name == null ? '' : it.name).slice(0, 40), sets: Math.max(1, Math.min(10, Math.round(Number(it.sets) || 3))),
      reps: String(it.reps == null ? '10-12' : it.reps).slice(0, 12), w: it.w === 0 ? 0 : 1 })) : [];
    // the base letter is kept only while the day still shows the base list
    const base = type === 'train' && ['A','B','C'].includes(d.base) && !items.length ? d.base : '';
    out.push({ type, name: typeof d.name === 'string' ? d.name.slice(0, 24) : '', base, items });
  }
  return out;
}
function load(){
  let o = null;
  try { const raw = localStorage.getItem(KEY); if (raw) o = JSON.parse(raw); } catch (e) { storageOk = false; }
  S = clean(o);
  weekMissing = !!o && typeof o === 'object' && !!o.plan && !Array.isArray(o.plan.week);
  // One-time move: English is now the app's main language. After this, his own choice is kept.
  if (S.settings.v !== 2){ S.settings.v = 2; delete S.settings.lang; persist(); }
  else sync();
}
function persist(){ try { localStorage.setItem(KEY, JSON.stringify(S)); storageOk = true; } catch (e) { storageOk = false; } sync(); showStorageState(); return storageOk; }
function sync(){
  plan = { ...DEF, ...S.plan };
  lang = S.settings.lang === 'dar' ? 'dar' : 'en'; // English is the main language; Darija is the option.
  checkins = Object.values(S.checkins).sort((a,b) => a.date < b.date ? -1 : 1);
  sessions = Object.values(S.sessions).sort((a,b) => a.date < b.date ? 1 : -1);
  meals = [...S.meals].sort((a,b) => a.ts - b.ts);
}
function showStorageState(){ const b = $('banner'); b.hidden = storageOk; b.textContent = storageOk ? '' : L('Had l-mtsaffe7 ma khellanich n7fed l-ma3lomat. Khrej mn l-mode privé wla jerreb Chrome.'); }
