// food.js - the day: water, the food note, the day report, the calorie nudge, the weekly recap.
/* ---------- water: 12 glasses = 3 L ---------- */
function waterToday(){ return S.water[today()] || 0; }
function renderWater(){
  const n = waterToday(), litres = (n * 0.25).toFixed(2).replace(/\.?0+$/, '') || '0';
  $('mWaterTxt').textContent = L('{0} / 12 kisan', n) + ' · ' + litres + ' L';
  $('mWaterBar').style.width = Math.min(100, n / 12 * 100) + '%';
  $('wAdd').textContent = L('+ Kas'); $('wSub').textContent = L('− Kas');
  $('wSub').disabled = n === 0;
}
function setWater(delta){
  const t = today(), n = Math.max(0, Math.min(30, waterToday() + delta));
  if (n) S.water[t] = n; else delete S.water[t];
  persist(); renderWater(); renderBackupBanner(); renderDayReport();
}
$('wAdd').onclick = () => setWater(1);
$('wSub').onclick = () => setWater(-1);

/* ---------- the food note: what he ate, in his words. It goes into both reports. ---------- */
// dayfood[date] = { note: '...' }. eaten holds the ticks of the old meal list: kept in the save, no longer shown.
function dayFood(d){ return S.dayfood[d || today()] || { eaten:{} }; }
function saveDayFood(df){
  const t = today();
  if (Object.keys(df.eaten).length || df.note) S.dayfood[t] = df; else delete S.dayfood[t];
  return persist();
}
function renderFoodNote(){ if (document.activeElement !== $('dfNote')){ $('dfNote').value = dayFood().note || ''; autoGrow($('dfNote')); } }
let dfT;
$('dfNote').addEventListener('input', () => {
  clearTimeout(dfT);
  dfT = setTimeout(() => {
    const cur = dayFood(), next = { eaten: { ...cur.eaten } }, v = $('dfNote').value.trim();
    if (v) next.note = v.slice(0, 600);
    $('dfMsg').textContent = saveDayFood(next) ? '' : L('Ma tsejjlatch: l-mtsaffe7 ma khellanich n7fed.');
    renderDayReport();
  }, 500);
});

/* ---------- the day report: what he did today, to read or copy ---------- */
function dayReportText(){
  const t = today(), R = [L('Ta9rir d lyoum') + ' · ' + dShort(t)], c = S.checkins[t], s = S.sessions[t];
  if (c) R.push(L('Wazn') + ': ' + c.weightKg + ' kg');
  R.push('');
  if (isRest(t) || (!s && planDay(t).type === 'rest')) R.push(L('Gym') + ': ' + L('Rya7a'));
  else if (!s || !Object.keys(s.items || {}).length) R.push(L('Gym') + ': ' + L('ba9i ma sejjelti walou'));
  else {
    const items = s.items, ex = Object.keys(items).filter(k => !k.startsWith('w-'));
    const done = ex.filter(k => items[k].done).length;
    const feel = s.feel ? ' · ' + L(s.feel.charAt(0).toUpperCase() + s.feel.slice(1)) : '';
    R.push(L('Gym') + ': ' + savedDayTitle(s.day) + ' · ' + (done === 1 ? L('exercice wa7ed') : L('{0} exercices', done)) + feel);
    ex.forEach(k => {
      const it = items[k], name = EXINFO[k] ? L(EXINFO[k].name) : (it.name || k);
      R.push('  ' + (it.done ? '✓ ' : '✕ ') + name + (it.kg != null ? ' · ' + it.kg + ' kg' : '') + (it.reps != null ? ' × ' + it.reps : ''));
    });
    if (s.note) R.push('  ' + s.note);
  }
  R.push('');
  R.push(L('Makla') + ': ' + (dayFood(t).note || L('Ma ktebtich l-makla d lyoum.')));
  R.push(L('L-ma') + ': ' + (S.water[t] || 0) + '/12 ' + L('kisan'));
  return R.join('\n');
}
function renderDayReport(){ const b = $('dayRep'); if (b) b.textContent = dayReportText(); }
$('dayRepCopy').onclick = () => copyText(dayReportText(), $('dayRepBox'), $('dayRepMsg'), L('Tnskh. Lse9o daba l l-coach dyalek.'));

/* ---------- calorie nudge: the scale decides, not the mood ---------- */
// The last weigh-in and the most recent one at least 7 days before it, both inside the last 28 days.
// With a weekly weigh-in that is always the last two, so the advice stays the same between two weigh-ins.
function nudgeAdvice(){
  if (plan.kcalAt && (dnum(today()) - dnum(plan.kcalAt)) / 864e5 < 14) return null; // he just changed it
  const t = today(), past = checkins.filter(c => c.date <= t && (dnum(t) - dnum(c.date)) / 864e5 <= 28);
  if (past.length < 2) return null;
  const last = past[past.length - 1];
  let first = null;
  for (let i = past.length - 2; i >= 0; i--){ if ((dnum(last.date) - dnum(past[i].date)) / 864e5 >= 7){ first = past[i]; break; } }
  if (!first) return null;
  const days = (dnum(last.date) - dnum(first.date)) / 864e5, rate = (first.weightKg - last.weightKg) / (days / 7);
  if (rate < 0.5) return { delta:-200, rate };
  if (rate > 1.5) return { delta:200, rate };
  return null;
}
function renderNudge(){
  const b = $('kcalNudge'); if (!b) return;
  const a = nudgeAdvice();
  if (!a){ b.hidden = true; return; }
  $('kcalNudgeText').textContent = a.delta < 0
    ? L('Wazn ma tnqes bzerba3a: {0} kg f simana. N9es 200 kcal bach tkemmel b l-iqa3.', signed(a.rate))
    : L('Katnqes bzerba3a: {0} kg f simana. Zid 200 kcal bach ma tf9edch l-3adala wla l-7adid.', signed(a.rate));
  $('kcalApply').textContent = a.delta < 0 ? L('N9es 200 kcal') : L('Zid 200 kcal');
  $('kcalApply').onclick = () => {
    const next = Math.max(1300, Math.round((plan.kcal + a.delta) / 50) * 50);
    S.plan = { ...S.plan, kcal: next, kcalAt: today() };
    $('recapMsg').textContent = persist() ? L('L-plan tbeddel: {0} kcal f nhar.', next) : L('Ma tsejjelch.');
    renderAll(true);
  };
  b.hidden = false;
}

/* ---------- weekly recap: the last 7 days on one card ---------- */
function recapData(){
  const d = new Date(); d.setDate(d.getDate() - 6);
  const from = iso(d), to = today();
  const inWin = c => c.date >= from && c.date <= to, cs = checkins.filter(inWin);
  const before = checkins.filter(c => c.date < from).pop(), lastW = cs[cs.length-1] || null;
  const startW = before || cs[0] || null;
  const delta = (startW && lastW && startW !== lastW) ? lastW.weightKg - startW.weightKg : null;
  const sess = sessions.filter(s => s.date >= from && s.date <= to && Object.values(s.items || {}).some(i => i.done)).length;
  const avg = k => { const v = cs.map(c => c[k]).filter(x => typeof x === 'number'); return v.length ? v.reduce((a,b) => a+b, 0) / v.length : null; };
  return { from, to, delta, sess, diet:avg('dietDays'), sleep:avg('sleepH') };
}
function recapText(){
  const r = recapData();
  return [
    L('Recap dyal simana') + ' ' + dShort(r.from) + ' – ' + dShort(r.to),
    L('Wazn') + ': ' + (r.delta == null ? '—' : L('{0} kg f simana', signed(r.delta))),
    L('Seances') + ': ' + r.sess + '/7',
    L('Makla') + ': ' + (r.diet == null ? '—' : f1(r.diet) + '/7'),
    L('N3ass') + ': ' + (r.sleep == null ? '—' : f1(r.sleep) + ' h'),
    L('Mtaba3') + ': ' + trainStreak() + ' · Daftar l-Gym'
  ].join('\n');
}
function renderRecap(){
  const box = $('recapBody'); if (!box) return;
  const r = recapData(); box.innerHTML = '';
  const grid = el('div','recap');
  const card = (k, v, sub) => { const c = el('div','rc'), vv = el('div','v num', v); if (sub) vv.append(el('small','', ' ' + sub)); c.append(el('div','k', k), vv); return c; };
  grid.append(
    card(L('Wazn'), r.delta == null ? '—' : signed(r.delta), 'kg'),
    card(L('Seances'), String(r.sess), '/7'),
    card(L('Makla'), r.diet == null ? '—' : f1(r.diet), '/7'),
    card(L('N3ass'), r.sleep == null ? '—' : f1(r.sleep), 'h')
  );
  box.append(grid);
  if (r.delta == null && !r.sess && r.diet == null) box.append(el('p','muted small', L('Ma kaynch chi recap daba.')));
}
$('recapShare').onclick = async () => {
  const text = recapText();
  try {
    if (navigator.share) await navigator.share({ text });
    else await navigator.clipboard.writeText(text);
    $('recapMsg').textContent = L('Tnsakh. Lse3o fin bghiti.');
  } catch (e) { $('recapMsg').textContent = L('Ma tsiftch.'); }
};
