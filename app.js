/* 쀼베이비 새 원본 4판 — 화면 코드 (깃허브 주소 · 저장 = 가족 Apps Script 창구 doPost) */
(function(){
'use strict';
var CFG = window.BB_CFG || {};
var EXEC = CFG.exec || '';
var DEMO = !EXEC || /[?&]demo=1/.test(location.search);
var $ = function(s, r){ return (r || document).querySelector(s); };
var $$ = function(s, r){ return [].slice.call((r || document).querySelectorAll(s)); };
var esc = function(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); };
var uid = function(p){ return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };
var clone = function(o){ return JSON.parse(JSON.stringify(o == null ? null : o)); };

/* ---------- 날짜 ---------- */
function ymd(d){ return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); }
function pd(s){ var a = String(s).split('-'); return new Date(+a[0], +a[1]-1, +a[2]); }
function add(d, n){ var x = new Date(d); x.setDate(x.getDate()+n); return x; }
function diff(a, b){ return Math.round((pd(ymd(a)) - pd(ymd(b))) / 864e5); }
var WD = ['일','월','화','수','목','금','토'];
function md(d){ return (d.getMonth()+1) + '월 ' + d.getDate() + '일'; }
function mdw(s){ var d = pd(s); return (d.getFullYear() !== TODAY.getFullYear() ? d.getFullYear() + '년 ' : '') + md(d) + ' (' + WD[d.getDay()] + ')'; }
function isD(s){ return /^\d{4}-\d{2}-\d{2}$/.test(s || ''); }
var FIXED = (location.search.match(/[?&]today=(\d{4}-\d{2}-\d{2})/) || [])[1];   // 시험용 날짜 고정
var TODAY = pd(FIXED || ymd(new Date())), T0 = ymd(TODAY);
/* 자정이 지났으면 오늘 날짜를 바꿈. 쓰던 양식의 날짜는 손대지 않은 경우에만 함께 바꿈 */
function tick(){
  var n = FIXED || ymd(new Date()); if (n === T0) return false;
  var o = T0; TODAY = pd(n); T0 = n;
  Object.keys(DRAFT).map(function(k){ return DRAFT[k]; }).concat($$('#view form')).forEach(function(f){ $$('input[type=date]', f).forEach(function(e){ if (e.value === o && e.defaultValue === o){ e.value = n; e.defaultValue = n; } }); });
  return true;
}

/* ---------- 상태 ---------- */
var ST = null, BASE = {}, VIEW = 'home', SUB = {}, DRAFT = {}, LOGIN = false;
var ME = function(){ return localStorage.getItem('bb-me') || ''; };
var OTHER = function(){ return ME() === '아내' ? '남편' : '아내'; };
var SYNC_KEYS = ['settings','events','prep','health','story','taste','note','checklist','leave','requests'];

/* ---------- 저장 창구 ---------- */
function api(fn, args, quick){
  if (DEMO) return Promise.resolve(demoApi(fn, args || {}));
  var ac = new AbortController(), tm = setTimeout(function(){ ac.abort(); }, fn === 'recSave' ? 300000 : 45000);
  return fetch(EXEC, {method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, signal: ac.signal, keepalive: !!quick,
    body: JSON.stringify({fn:fn, args:args || {}, token: localStorage.getItem('bb-token') || ''})})
    .then(function(r){ return r.json(); })
    .then(function(r){ clearTimeout(tm); if (r && r.code === 'auth'){ if (!Object.keys(DIRTY).length && !Object.keys(BUSY).length) wipe(); localStorage.removeItem('bb-token'); showLogin(); throw new Error('auth'); } return r; },
          function(e){ clearTimeout(tm); throw e; });
}
function duckToast(mood, text, undo){ var e = $('#toast'), img = duckImg(mood); e.innerHTML = (img ? '<img alt="" src="' + img.replace('.webp', '-face.webp') + '">' : '') + '<span>' + esc(text) + '</span>'; pop(e, undo, 3200); }
function toast(t, undo){ var e = $('#toast'); e.innerHTML = '<span>' + esc(t) + '</span>'; pop(e, undo, 2800); }
var UNDO = null;
function pop(e, undo, ms){ UNDO = undo || null; if (undo) e.innerHTML += '<button data-act="undo">되돌리기</button>'; e.classList.toggle('act', !!undo); e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(function(){ e.classList.remove('on', 'act'); UNDO = null; }, undo ? 7000 : ms); }

/* 휴대폰 보관: 마지막으로 받은 자료 + 아직 못 보낸 변경 → 인터넷 없이 열어도 보이고, 다음에 열 때 이어서 보냄. 로그아웃하면 모두 지움 */
var AT = 0, KEEP_T, NOKEEP = false, PRIVOK = false;
function persist(now){
  if (DEMO || NOKEEP || !ST) return; clearTimeout(KEEP_T); if (!now){ KEEP_T = setTimeout(function(){ persist(true); }, 300); return; }
  var d = {}; Object.keys(DIRTY).concat(Object.keys(BUSY)).forEach(function(k){ d[k] = BASE[k] === undefined ? null : BASE[k]; });
  try { localStorage.setItem('bb-cache', JSON.stringify({at:AT, st:ST, dirty:d, priv:PRIV})); } catch (e) { try { localStorage.removeItem('bb-img'); } catch (x) {} }
}
function persistImg(){
  if (DEMO || NOKEEP) return; var o = {}, n = 0;
  (ST.records || []).slice().sort(function(a,b){ return a.date < b.date ? 1 : -1; }).forEach(function(r){ (r.photos || []).forEach(function(p){ if (p.t && IMG[p.t] && n < 60){ o[p.t] = IMG[p.t]; n++; } }); });
  try { localStorage.setItem('bb-img', JSON.stringify(o)); } catch (e) {}
}
function wipe(){ clearTimeout(KEEP_T); ['bb-cache','bb-img'].forEach(function(k){ localStorage.removeItem(k); }); }
function restore(){
  var c; try { c = JSON.parse(localStorage.getItem('bb-cache')); } catch (e) {} if (!c || !c.st) return false;
  ST = c.st; AT = c.at || 0; PRIV = c.priv || {};
  SYNC_KEYS.forEach(function(k){ BASE[k] = clone(ST[k]); });
  Object.keys(c.dirty || {}).forEach(function(k){ BASE[k] = c.dirty[k] === null ? undefined : c.dirty[k]; DIRTY[k] = true; SEQ[k] = 1; });
  try { Object.assign(IMG, JSON.parse(localStorage.getItem('bb-img')) || {}); } catch (e) {}
  norm(); return true;
}
function offline(){ if (!ST || LOGIN) return; var d = new Date(AT), same = ymd(d) === T0; setSync(Object.keys(DIRTY).length ? '휴대폰에 저장 · 연결되면 보냄' : '오프라인 · ' + (same ? '' : md(d) + ' ') + String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0') + ' 자료'); }
function setSync(t){ var e = $('#sync'); if (e) e.textContent = t; }

/* 저장 규칙
   1) 묶음마다 보내는 요청은 한 번에 하나
   2) 응답을 기다리는 사이 고친 것이 있으면 화면을 덮지 않고, 방금 보낸 값을 새 기준값(BASE)으로 삼아 다시 보냄 → 합치기는 서버 담당
   3) 상대 변경은 저장 중이 아닌 묶음에만 적용. 빠진 변경이 있으면(STALE) 다시 받음
   4) 다시 그릴 때 쓰던 양식(DRAFT)은 그대로 옮김 */
var SAVE_T = {}, DIRTY = {}, BUSY = {}, TRY = {}, FAIL = {}, SEQ = {}, STALE = false, LOADING = null;
function working(){ return Object.keys(DIRTY).some(function(k){ return !FAIL[k]; }) || Object.keys(BUSY).length > 0; }
function idle(){ if (!working()) setSync(Object.keys(FAIL).length ? '저장 못 한 내용 있음' : '저장됨'); }
function save(key){ DIRTY[key] = true; SEQ[key] = (SEQ[key] || 0) + 1; TRY[key] = 0; delete FAIL[key]; bar(); setSync('휴대폰에 저장 · 보내는 중'); later(key, 600); persist(); }
function later(key, ms){ clearTimeout(SAVE_T[key]); SAVE_T[key] = setTimeout(function(){ send(key); }, ms); }
function seen(r){ if (!r || !r.rev || !ST) return; if (r.rev !== ST.rev + 1) STALE = true; ST.rev = Math.max(ST.rev, r.rev); }
function send(key, quick){
  if (BUSY[key] || !DIRTY[key] || LOGIN || !ST) return;
  var sent = clone(ST[key]); BUSY[key] = true; delete DIRTY[key];
  api('put', {key:key, value:sent, by:ME(), base:clone(BASE[key])}, quick).then(function(r){
    delete BUSY[key];
    if (!r || r.ok === false) return failed(key, r && r.message, 2);
    TRY[key] = 0; SEQ[key]++; seen(r);
    if (DIRTY[key]){ BASE[key] = sent; send(key); return; }
    if (r.merged !== undefined) ST[key] = r.merged;
    BASE[key] = clone(ST[key]); norm(); idle(); persist(); paint();
    if (STALE && !working()) load().catch(function(){});
  }).catch(function(e){ delete BUSY[key]; if (e && e.message === 'auth'){ DIRTY[key] = true; return; } failed(key, '', 5); });
}
/* 실패: 몇 번 자동으로 다시 보내고, 그래도 안 되면 본인이 고르게 함 */
function failed(key, msg, max){
  DIRTY[key] = true; persist();
  if (!msg && navigator.onLine === false){ offline(); later(key, 60000); if (!TRY[key]){ TRY[key] = 1; toast('휴대폰에 저장했습니다. 연결되면 보내겠습니다.'); } return; }
  TRY[key] = (TRY[key] || 0) + 1;
  if (TRY[key] <= max){ setSync('저장 대기 · 자동으로 다시 보냄'); if (TRY[key] === 1) duckToast('미안', '아직 저장하지 못했습니다. 자동으로 다시 보내겠습니다.'); later(key, Math.min(60000, 4000 * Math.pow(2, TRY[key]))); return; }
  FAIL[key] = msg || '인터넷 연결을 확인해 주세요.'; idle(); bar();
}
function bar(){
  var e = $('#savebar'), k = Object.keys(FAIL); if (!e) return;
  e.hidden = !k.length;
  if (k.length) $('#toast').classList.remove('on');
  e.innerHTML = k.length ? '<p><b>저장하지 못한 내용이 있습니다.</b><br>' + esc(FAIL[k[0]]) + '</p><button class="btn sm" data-act="retry">다시 저장</button><button class="btn sm" data-act="discard">버리기</button>' : '';
}
function retryAll(){ FAIL = {}; bar(); Object.keys(DIRTY).forEach(function(k){ TRY[k] = 0; setSync('휴대폰에 저장 · 보내는 중'); later(k, 0); }); }

function norm(){
  ST.settings = ST.settings || {};
  ST.taste = ST.taste || {}; ['coffee','foods','weekend','videos','dreams'].forEach(function(k){ ST.taste[k] = ST.taste[k] || []; });
  ST.taste.rest = ST.taste.rest || {}; ST.taste.car = ST.taste.car || {};
  ST.note = ST.note || {items:[]}; ST.health = ST.health || {items:[]}; ST.story = ST.story || {chapters:[]};
  ST.prep = ST.prep || {starts:[], plen:5, todo:{}}; ST.events = ST.events || [];
}
function load(){
  if (LOADING) return LOADING;
  var seq = clone(SEQ) || {}, rs = RECSEQ;
  LOADING = api('state').then(function(st){
    LOADING = null;
    if (!st || st.ok === false) throw new Error(st && st.message || 'state');
    STALE = false; var stage0 = ST && !DIRTY.settings && !BUSY.settings ? stage() : '';
    if (!ST){ ST = st; SYNC_KEYS.forEach(function(k){ BASE[k] = clone(st[k]); }); }
    else {
      Object.keys(st).forEach(function(k){
        if (DIRTY[k] || BUSY[k]) return;                                   // 저장 중인 묶음은 그대로 → 서버가 합침
        if ((SEQ[k] || 0) !== (seq[k] || 0)){ STALE = true; return; }        // 받는 사이 저장된 묶음 → 다시 받기
        if (k === 'records' && rs !== RECSEQ){ STALE = true; return; }
        ST[k] = st[k]; if (SYNC_KEYS.indexOf(k) >= 0) BASE[k] = clone(st[k]);
      });
    }
    AT = Date.now(); norm(); persist(); if (!working() && !RECBUSY && !Object.keys(FAIL).length) setSync('최신');
    if (!ME() && !DEMO){ showWho(); return; }
    paint();
    if (stage0 && stage0 !== stage()) toast((ME() ? OTHER() + '의 휴대폰에서 ' : '') + '화면을 「' + STAGES[stage()] + '」로 바꿨습니다.');
    if (!DEMO && !PRIVOK) api('content').then(function(r){ if (r && r.content){ PRIVOK = true; var same = JSON.stringify(PRIV) === JSON.stringify(r.content); PRIV = r.content; persist(); if (!same) paint(); } }).catch(function(){});
  }).catch(function(e){ LOADING = null; throw e; });
  return LOADING;
}
/* 첫 연결: 안 되면 안내를 보이고 5·10·30초 간격으로, 신호가 돌아오면 바로 다시 시도 */
var BOOT_T, BOOT_N = 0;
function boot(){
  clearTimeout(BOOT_T); if (ST || LOGIN) return;
  setSync('연결 중…');
  load().then(function(){ BOOT_N = 0; }).catch(function(e){
    if (LOGIN || ST || e && e.message === 'auth') return;
    setSync('연결 안 됨');
    $('#view').innerHTML = '<section class="card login"><h2>아직 연결하지 못했습니다</h2><p>신호가 돌아오면 자동으로 다시 연결합니다.</p><button class="btn" data-act="boot">지금 다시 시도</button></section>';
    BOOT_T = setTimeout(boot, [5000, 10000, 30000][Math.min(2, BOOT_N++)]);
  });
}
function check(){
  if (document.hidden || LOGIN) return;
  if (!ST){ if (!DEMO) boot(); return; }
  if (tick()) paint();
  if (DEMO) return;
  calClean(); if (SWREG && Date.now() - SWREG.at > 600000){ SWREG.at = Date.now(); SWREG.r.update().catch(function(){}); }
  if (STALE){ load().catch(offline); return; }
  api('rev').then(function(r){ if (r && r.rev && r.rev !== ST.rev) return load(); if (r && r.rev){ AT = Date.now(); if (/오프라인/.test($('#sync').textContent)) setSync('최신'); } }).catch(offline);
}
setInterval(check, 30000);
document.addEventListener('visibilitychange', function(){
  if (!document.hidden){ check(); return; }
  Object.keys(PENDEL).forEach(function(id){ PENDEL[id].run(true); });
  Object.keys(DIRTY).forEach(function(k){ if (FAIL[k]) return; clearTimeout(SAVE_T[k]); send(k, JSON.stringify([ST[k], BASE[k]]).length < 18000); });      // 앱을 닫기 직전 바로 보냄
  persist(true);
});
window.addEventListener('online', function(){ if (ST) retryAll(); check(); });

/* ---------- 임신 준비 할 일 ---------- */
var TODO = [
 ['임신 준비 (부부)', [
  ['p6','부부','예비 신혼부부 건강검진 (화성시 보건소)','첫 자녀 임신 전 1회 · 8시간 금식 · 여성 풍진·갑상선 포함'],
  ['p7','부부','임신 사전건강관리 가임력 검사','e보건소 사전 신청 → 참여 의료기관 → 검사일부터 1개월 안 청구'],
  ['p8','아내','엽산 복용 시작','임신 계획 시점부터 · 용량·제품은 의사·약사 상담'],
  ['p9','아내','풍진·간염 예방접종 이력·항체 확인','보건소 건강검진 결과 활용 · 접종 시기 의사 상담'],
  ['p10','부부','생활습관 점검','금연·절주·적정 체중·규칙적 운동 · 「취향 → 함께 쉬는 날」과 연결'],
  ['p11','부부','복용 중인 약·영양제 점검','의사·약사와 임신 준비 중 복용 가능 여부 확인'],
  ['p12','부부','치과 검진·치료 미리 받기','임신 중 치료 부담 줄이기']]],
 ['필요할 때', [
  ['p13','부부','난임 진단 시 난임부부 시술비 지원','체외수정 20회·인공수정 5회 · 보건소·정부24'],
  ['p14','아내','난임치료휴가','연 6일 · 최초 4일 유급(2026-11-27부터) · 급여 지원은 중소기업 등 · 고용24'],
  ['p15','부부','화성시 한방 난임치료','3개월 한약 · 180만원 한도 · 양방 지원과 6개월 중복 불가']]]];
/* 단계별 할 일 · 번호는 저장 키라 바꾸지 않음 (p1~p5 가족 저장 창구, p6~p15 준비, p21~ 임신 확인 뒤, p31~ 만난 뒤) */
var TODO_PREG = [['확인하고 처음 할 일', [
  ['p21','부부','첫 진료 예약','예약한 날은 「일정」에 넣기'],
  ['p22','아내','임신확인서 받고 국민행복카드 신청','진료비 바우처 100만원 · 병원 확인 뒤 신청'],
  ['p23','아내','보건소 등록 · 엽산제 · 기초 검사','기초 검사는 12주 전까지 · 화성시 보건소'],
  ['p24','아내','먹는 약·영양제 확인','계속 먹어도 되는지 의사·약사에게 묻기'],
  ['p25','부부','회사에 알릴 때 정하기','근로시간 단축 조건은 고용24에서 확인']]]];
var TODO_BORN = [['만난 뒤 할 일', [
  ['p31','남편','출생신고','태어난 날부터 1개월 안'],
  ['p32','부부','출산·양육 지원 한 번에 신청','출생신고와 함께 · 주민센터·정부24'],
  ['p33','남편','배우자 출산휴가','20일 유급 · 태어난 날부터 120일 안'],
  ['p34','부부','첫 영유아 건강검진','생후 14~35일'],
  ['p35','부부','예방접종 일정 확인','질병관리청 예방접종도우미']]]];
var SWREG = null, STAGES = {prep:'임신 준비', preg:'임신 중', born:'출산 후', rest:'쉬어 가기'};
function stage(){ var s = ST.settings; return s.stage === 'rest' ? 'rest' : s.stage === 'preg' ? (s.birth ? 'born' : 'preg') : 'prep'; }
function todoSet(){ var g = stage(); return g === 'preg' ? TODO_PREG : g === 'born' ? TODO_BORN : g === 'rest' ? [] : TODO; }
function todoFlat(){ return [].concat.apply([], todoSet().map(function(g){ return g[1]; })); }
var PRIV = {};   // 로그인 뒤 가족 저장 창구에서 받는 내용(공개 저장소에 올리지 않음)
function privTodo(){ return [].concat.apply([], (PRIV.todo || []).map(function(g){ return g[1]; })); }
function privDate(){ return PRIV.recKey ? ST.health[PRIV.recKey] || '' : ''; }
function privDues(){ var b = privDate(); return b ? (PRIV.recDue || []).map(function(r){ var d = add(pd(b), r[1]); return {t:r[0], d:d, left:diff(d, TODAY), done: !!(ST.prep.todo || {})[r[2]]}; }) : []; }

/* ---------- 주기 ---------- */
/* 평균 주기: 최근 간격 중 21~45일이면서 가운뎃값의 1.5배를 넘지 않는 것만(기록을 빠뜨린 달 제외) */
function avgCycle(starts, def){
  var g = [], i; for (i = 1; i < starts.length; i++){ var n = diff(pd(starts[i]), pd(starts[i-1])); if (n >= 21 && n <= 45) g.push(n); }
  g = g.slice(-3); if (g.length < 2) return def;
  var m = g.slice().sort(function(a,b){ return a - b; })[Math.floor((g.length - 1) / 2)]; g = g.filter(function(x){ return x <= m * 1.5; });
  return Math.round(g.reduce(function(a,b){ return a + b; }, 0) / g.length);
}
function cycleInfo(){
  var starts = (ST.prep.starts || []).filter(function(d){ return isD(d) && d <= T0; }).sort(), plen = ST.prep.plen || 5, cyc = avgCycle(starts, ST.settings.cycle || 28);
  if (!starts.length) return {none:true, cyc:cyc};
  var H = ST.health || {}, hold = stage() === 'rest' || !!(H.tryFrom && H.tryFrom > T0) || !!(privDate() && !H.recDone && !H.tryFrom);   // 가능일 전에는 가임기·배란 표시 없음
  var last = pd(starts[starts.length-1]), next = add(last, cyc), ov = add(next, -14), fs = add(ov, -5), fe = add(ov, 1);
  var day = diff(TODAY, last) + 1, late = diff(TODAY, next), s2;
  if (late > 14) s2 = {big: (day - 1) + '일', lbl:'마지막 기록 뒤 지난 날', late:true, old:true};
  else if (late >= 0) s2 = {big: late ? '+' + late + '일' : '예정일', lbl: late ? '예정일에서 ' + late + '일 지남' : '오늘이 생리 예정일', late:true};
  else if (day <= plen) s2 = {big:'생리', lbl:'생리 ' + day + '일째'};
  else if (!hold && diff(TODAY, fs) >= 0 && diff(fe, TODAY) >= 0) s2 = {big: diff(TODAY, ov) === 0 ? '배란' : '가임', lbl: diff(TODAY, ov) === 0 ? '오늘 배란 예정일' : '가임기 ' + (diff(TODAY, fs)+1) + '일째', fer:true};
  else if (!hold && diff(fs, TODAY) > 0) s2 = {big:'D-' + diff(fs, TODAY), lbl:'가임기 시작까지'};
  else s2 = {big:'D-' + diff(next, TODAY), lbl:'다음 생리 예정까지'};
  return {last:last, next:next, ov:ov, fs:fs, fe:fe, plen:plen, cyc:cyc, s:s2, hold:hold};
}
function cycHtml(cy, n){
  if (cy.none) return empty('생리 시작일을 넣으면 다음 예정일을 알려 드립니다.') + '<button class="btn ghost wide" data-go="prep:cycle">시작일 넣기</button>';
  var l2 = cy.s.old ? '마지막 시작일 ' + mdw(ymd(cy.last)) : cy.s.late ? '예정일 ' + md(cy.next) + ' · 며칠씩 달라질 수 있습니다' :
    '다음 생리 ' + md(cy.next) + (cy.hold ? '' : ' · 배란 예정 ' + md(cy.ov) + (n > 14 ? ' · 가임기 ' + md(cy.fs) + '~' + md(cy.fe) : '')) + ' · 주기 ' + cy.cyc + '일';
  return '<button class="cyc" data-go="prep:cycle"><span class="big">' + esc(cy.s.big) + '</span><span class="lbl">' + esc(cy.s.lbl) + '</span><span class="lbl2">' + l2 + '</span></button>' +
    (cy.s.late ? '<div class="acts"><button class="btn" data-act="startnow">오늘 시작했어요</button>' + (n > 14 ? '' : '<button class="btn ghost" data-go="prep:cycle">다른 날 시작했어요</button>') + '</div>' : stripHtml(cy, n));
}
function stripHtml(cy, n){
  var h = '';
  for (var i=0;i<n;i++){
    var d = add(TODAY, i), c = '';
    for (var j=0;j<2 && !c;j++){                                   // 이번 주기 + 다음 주기
      var x = diff(d, add(cy.last, cy.cyc * j)), o = cy.cyc - 14;
      if (x >= 0 && x < cy.plen || x >= cy.cyc && x < cy.cyc + cy.plen) c = 'per'; else if (cy.hold || x < 0) c = ''; else if (x === o) c = 'ov'; else if (x >= o - 5 && x <= o + 1) c = 'fer';
    }
    h += '<i class="' + c + (i === 0 ? ' today' : '') + '" title="' + md(d) + '">' + d.getDate() + '</i>';
  }
  return '<div class="strip" aria-label="앞으로 ' + n + '일">' + h + '</div>' +
    '<div class="legend"><span><b class="lg-per"></b>생리</span>' + (cy.hold ? '' : '<span><b class="lg-fer"></b>가임기</span><span><b class="lg-ov"></b>배란 예정</span>') + '<span>테두리 = 오늘</span></div>';
}

/* ---------- 단계 · 두리 성장 ---------- */
function dueDate(){
  var s = ST.settings;
  if (s.stage !== 'preg') return '';
  if (s.dueOn && s.dueFix) return s.dueFix;
  return s.lmp ? ymd(add(pd(s.lmp), 280 + ((s.cycle || 28) - 28))) : '';
}
function growth(){
  var s = ST.settings, art = (CFG.art && CFG.art.grow) || [];
  var pick = function(i, t, sub){ return {src: art[i-1] || '', title: t, sub: sub}; };
  if (s.stage === 'preg' && s.birth){
    var b = pd(s.birth), days = diff(TODAY, b), m = (TODAY.getFullYear() - b.getFullYear()) * 12 + TODAY.getMonth() - b.getMonth(); if (TODAY.getDate() < b.getDate() && add(TODAY, 1).getMonth() === TODAY.getMonth()) m--;
    if (days < 0) return pick(7, '곧 만나요', '');
    if (m < 1) return pick(8, '두리를 만난 날', '태어난 지 ' + (days+1) + '일');
    var names = ['','쿨쿨 잠꾸러기','첫 웃음','고개 들기','뒤집기','손 뻗어 잡기','첫 이유식','혼자 앉기','기어가기','잡고 서기','짝짜꿍','한 발 떼기','첫돌'];
    return pick(8 + Math.min(12, m), names[Math.min(12, m)], '생후 ' + m + '개월 · 아기마다 달라요');
  }
  if (s.stage === 'preg' && dueDate()){
    var w = Math.floor((280 - diff(pd(dueDate()), TODAY)) / 7), mon = Math.max(1, Math.ceil((w + 1) / 4.35));
    if (w < 0 || w > 43) return pick(2, '날짜를 확인해 주세요', '「더보기 → 설정」의 날짜와 맞지 않습니다');
    var map = [[2,2,'새싹 두리'],[3,3,'꽃 두리'],[5,4,'풋두리'],[7,5,'자라는 두리'],[9,6,'익어 가는 두리'],[99,7,'잘 익은 두리']];
    for (var k=0;k<map.length;k++) if (mon <= map[k][0]) return pick(map[k][1], map[k][2], (ST.settings.nick ? ST.settings.nick + ' · ' : '') + '임신 ' + w + '주');
  }
  if (s.stage === 'preg') return pick(2, '새싹 두리', '「더보기 → 설정」에 날짜를 넣으면 주수가 보입니다');
  return pick(1, '씨앗 두리', '함께 준비하는 시간');
}
function duckImg(mood){ var a = CFG.art && CFG.art.duckAll || {}; return a[mood] || a['기본'] || ''; }
function butler(text, mood){
  var img = duckImg(mood);
  return '<div class="butler"><div class="face">' + (img ? '<img alt="덕봇 ' + esc(mood || '기본') + '" src="' + img.replace('.webp', '-face.webp') + '">' : '덕') + '</div><p><b>덕봇</b><br>' + esc(text) + '</p></div>';
}
function emptyArt(kind, text){
  var e = CFG.art && CFG.art.empty && CFG.art.empty[kind];
  return e ? '<div class="empty-art"><img alt="" src="' + e + '"><p>' + esc(text) + '</p></div>' : empty(text);
}

/* ---------- 공통 조각 ---------- */
function card(title, body, right, id){ return '<section class="card"' + (id ? ' id="' + id + '"' : '') + '><h2>' + esc(title) + (right ? '<small>' + right + '</small>' : '') + '</h2>' + body + '</section>'; }
function tabs(name, list){
  var cur = SUB[name] || list[0][0];
  return '<div class="tabs" role="tablist">' + list.map(function(t){ return '<button role="tab" data-tab="' + name + ':' + t[0] + '" aria-selected="' + (t[0] === cur) + '">' + t[1] + '</button>'; }).join('') + '</div>';
}
function curTab(name, def){ return SUB[name] || def; }
function empty(t){ return '<div class="empty">' + esc(t) + '</div>'; }
function whoSel(name, val, opts){ opts = opts || ['아내','남편']; return '<select name="' + name + '">' + opts.map(function(o){ return '<option' + (o === val ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select>'; }
function delBtn(act, id){ return '<button class="x" data-act="' + act + '" data-id="' + esc(id) + '" aria-label="삭제">✕</button>'; }
function shown(e){ return evLi(e, false); }
function ed(k, id, inner){ return '<div class="t ed" role="button" tabindex="0" data-act="edit" data-k="' + k + '" data-id="' + esc(id) + '">' + inner + '</div>'; }
var LIM = {};
function moreBtn(k, total, def){ var n = LIM[k] || def; return total > n ? '<button class="btn ghost wide" data-act="morelist" data-id="' + k + '" data-n="' + (n + def) + '">이전 기록 더 보기 (' + (total - n) + '건)</button>' : ''; }

/* ---------- 배우자 소식 ---------- 마지막으로 그 화면을 본 뒤 상대가 넣은 것 */
function seenMap(){ var m = {}; try { m = JSON.parse(localStorage.getItem('bb-seen')) || {}; } catch (e) {} var c = false; ['note','cal','rec','health'].forEach(function(k){ if (!m[k]){ m[k] = Date.now(); c = true; } }); if (c) localStorage.setItem('bb-seen', JSON.stringify(m)); return m; }
function markSeen(k){ var m = seenMap(); m[k] = Date.now(); localStorage.setItem('bb-seen', JSON.stringify(m)); }
function news(){
  if (!ME() || DEMO) return []; var m = seenMap(), o = OTHER(), f = function(a, k, by){ return (a || []).filter(function(x){ return x[by] === o && x.at > m[k]; }).length; };
  return [{k:'note', v:'more', go:'more:note', t:'한마디', n:f(ST.note.items, 'note', 'from')}, {k:'cal', v:'cal', go:'cal', t:'일정', n:f(ST.events, 'cal', 'by')}, {k:'rec', v:'rec', go:'rec', t:'기록', n:f(ST.records, 'rec', 'by')}, {k:'health', v:'prep', go:'prep:health', t:'건강 기록', n:f(ST.health.items, 'health', 'by')}].filter(function(x){ return x.n; });
}

/* ---------- 홈 ---------- */
function newsHtml(){ var w = news(); return w.length ? '<button class="butler news" data-go="' + w[0].go + '"><span class="face"><img alt="" src="' + duckImg('기쁨').replace('.webp', '-face.webp') + '"></span><span><b>' + OTHER() + '의 새 소식</b><br>' + w.map(function(x){ return x.t + ' ' + x.n + '건'; }).join(' · ') + '이 있습니다.</span></button>' : ''; }
function noteHtml(){
  var note = (ST.note.items || []).filter(function(x){ return ME() ? x.from === OTHER() : true; }).sort(function(a,b){ return b.at - a.at; })[0];
  return note ? '<button class="note" data-go="more:note"><q>' + esc(note.text) + '</q><small>' + note.from + ' → ' + (note.from === '아내' ? '남편' : '아내') + '</small></button>' : '<button class="note" data-go="more:note"><small>' + (ME() ? OTHER() + '에게 ' : '') + '한마디 남기기</small></button>';
}
function soonDues(){ return privDues().filter(function(x){ return !x.done && x.left >= 0 && x.left <= 7; }); }
/* 쉬어 가기: 다음 일정 하나와 한마디만. 가임기·할 일·성장 그림·숫자 없음 */
function vRest(){
  var ev = upcoming(60)[0], soon = soonDues();
  return '<div class="home rest"><div class="colA">' + newsHtml() + '<section class="card hush"><p class="h">오늘은 천천히</p><p>필요한 것만 보여 드립니다.</p></section></div><div class="colB">' +
    (ev ? card('다음 일정', '<ul class="list">' + shown(ev) + '</ul>') : '') + (soon.length ? card('확인할 기한', '<ul class="list">' + soon.map(dueLi).join('') + '</ul>') : '') + noteHtml() +
    '<button class="btn ghost wide" data-act="stage" data-id="prep">준비 화면으로 돌아가기</button></div></div>';
}
function vHome(){
  var sg = stage(); if (sg === 'rest') return vRest();
  var cy = sg === 'prep' ? cycleInfo() : {}, g = growth(), done = ST.prep.todo || {}, birthday = sg === 'born' && ST.settings.birth === T0;
  var flat = todoFlat(), left = flat.filter(function(t){ return !done[t[0]]; }), todos = birthday ? [] : left.slice(0, 3);
  var evs = upcoming(14).slice(0, 4), evNow = evs.length && evs[0].date === T0, cups = todayCups(sg === 'preg' ? '아내' : ''), soon = soonDues();
  var bl = birthday ? '어서 오십시오' + (ST.settings.nick ? ', ' + ST.settings.nick + '님' : '') + '. 오늘은 할 일을 내어 드리지 않겠습니다.'
    : evNow ? '오늘 「' + evs[0].title + '」 일정이 있습니다.' + (evs[0].type === '병원' ? ' 천천히 다녀오십시오.' : '')
    : cy.s && cy.s.fer ? '가임기입니다. 두 분 편한 대로 보내시면 됩니다.'
    : todos.length ? '오늘 챙길 일이 ' + todos.length + '가지 있습니다.' : '오늘은 챙길 일이 없습니다. 편히 쉬세요.';
  return '<div class="home"><div class="colA">' +
    '<figure class="cover">' + (g.src ? '<img alt="' + esc(g.title) + ' 그림" src="' + g.src + '">' : '') +
      '<figcaption class="cap"><b>' + esc(g.title) + '</b><span>' + esc(g.sub) + '</span></figcaption></figure>' +
    '<div class="credit">그림: Gemini 생성</div>' + newsHtml() +
    card(sg === 'prep' ? '주기 상태' : '오늘', sg === 'prep' ? cycHtml(cy, 14) : pregHtml(), md(TODAY) + ' ' + WD[TODAY.getDay()] + '요일') +
  '</div><div class="colB">' +
    card('일정 · 할 일',
      (evs.length ? '<ul class="list">' + evs.map(shown).join('') + '</ul>' : empty('2주 안에 일정이 없습니다.')) +
      (soon.length ? '<ul class="list">' + soon.map(dueLi).join('') + '</ul>' : '') +
      (birthday ? '' : '<h3>오늘 할 일</h3>' + (todos.length ? '<ul class="list">' + todos.map(todoLi).join('') + '</ul>' : empty('남은 할 일이 없습니다.'))), '2주') +
    butler(bl, birthday ? '기쁨' : evNow ? (evs[0].type === '병원' ? '기본' : '놀람') : cy.s && cy.s.fer ? '생각' : !todos.length ? '졸림' : '기본') + noteHtml() +
    '<div class="row2">' +
      '<button class="card mini" data-go="taste:coffee"><span>' + (sg === 'preg' ? '아내의 ' : '') + '오늘의 한 잔</span><b>' + cups.n + '잔</b><span>' + (cups.mg ? '카페인 약 ' + cups.mg + 'mg' : '디카페인 제외') + '</span></button>' +
      '<button class="card mini" data-go="prep:todo"><span>남은 할 일</span><b>' + left.length + '개</b><span>전체 보기</span></button>' +
    '</div>' +
  '</div></div>';
}
function pregHtml(){
  var b = ST.settings.birth, d = dueDate(), n = b ? diff(TODAY, pd(b)) + 1 : d ? diff(pd(d), TODAY) : null;
  if (n === null) return empty('「더보기 → 설정」에 날짜를 넣으면 여기에 보입니다.');
  if (!b){ var w = Math.floor((280 - n) / 7);
    if (w >= 0 && w < 12) return '<div class="cyc"><span class="big">' + w + '주</span><span class="lbl">이번 주도 천천히</span><span class="lbl2">예정일은 「더보기 → 설정」에서 볼 수 있습니다</span></div>'; }
  return '<div class="cyc"><span class="big">' + (b ? n + '일' : n > 0 ? 'D-' + n : n === 0 ? '예정일' : '+' + -n + '일') + '</span><span class="lbl">' + (b ? '만난 지' : n >= 0 ? '만날 날까지' : '예정일에서 지난 날') + '</span><span class="lbl2">' + (b ? '태어난 날 ' + mdw(b) : '예정일 ' + mdw(d)) + '</span></div>' +
    (!b && n <= 35 ? '<div class="acts"><button class="btn" data-act="stage" data-id="born">만났어요</button></div>' : '');
}
function dueLi(x){ return '<li><div class="t"><div>' + esc(x.t) + '</div><small>' + mdw(ymd(x.d)) + '까지 · ' + (x.left ? x.left + '일 남음' : '오늘까지') + '</small></div></li>'; }
function todoLi(t){
  var on = !!(ST.prep.todo || {})[t[0]];
  return '<li><button class="chk" aria-pressed="' + on + '" aria-label="' + esc(t[2]) + (on ? ' 완료 취소' : ' 완료') + '" data-act="todo" data-id="' + t[0] + '"></button>' +
    '<div class="t"><div' + (on ? ' class="done"' : '') + '>' + esc(t[2]) + '</div>' + (t[3] && SUB.full ? '<small>' + esc(t[3]) + '</small>' : '') + '</div><span class="who">' + t[1] + '</span></li>';
}
function upcoming(days){
  return (ST.events || []).filter(function(e){ var d = diff(pd(e.date), TODAY); return d >= 0 && d <= days; })
    .sort(function(a,b){ return (a.date + (a.time||'')) < (b.date + (b.time||'')) ? -1 : 1; });
}
function evLi(e, del){
  var d = pd(e.date), n = diff(d, TODAY);
  return '<li class="ev"><div class="d">' + d.getDate() + '<small>' + (n === 0 ? '오늘' : n === 1 ? '내일' : WD[d.getDay()]) + '</small></div>' +
    ed('events', e.id, '<div>' + esc(e.title) + '</div><small>' + (e.time ? esc(e.time) + ' · ' : '종일 · ') + esc(e.who || '함께') + (e.type && e.type !== '기타' ? ' · ' + esc(e.type) : '') + (e.memo ? ' · ' + esc(e.memo) : '') + '</small>') + (del ? delBtn('evdel', e.id) : '') + '</li>';
}
function todayCups(who){
  var n = 0, mg = 0;
  (ST.taste.coffee || []).forEach(function(c){ if (c.date === T0 && !c.decaf && (!who || c.who === who)){ n += c.cups; mg += c.cups * (c.mg || ST.taste.cupMg || 100); } });
  return {n:n, mg:mg};
}

/* ---------- 준비 ---------- */
function vPrep(){
  var sg = stage(), rec = PRIV.recovery ? [['rec', PRIV.recTitle || '기록']] : [];
  var L0 = sg === 'prep' ? [['cycle','주기'],['todo','할 일'],['health','건강 기록']].concat(rec) : sg === 'rest' ? rec.concat([['health','건강 기록'],['cycle','주기']]) : [['todo','할 일'],['health','건강 기록']];
  if (!L0.some(function(x){ return x[0] === SUB.prep; })) SUB.prep = L0[0][0];
  var t = SUB.prep, h = tabs('prep', L0);
  if (t === 'cycle'){
    var cy = cycleInfo(), st = (ST.prep.starts || []).slice().sort().reverse();
    h += card('주기 상태', cycHtml(cy, 28));
    if (cy.hold && sg !== 'rest') h += '<p class="fine">「' + esc(PRIV.recLabels ? PRIV.recLabels[1] : '가능일') + '」 전이라 가임기·배란일은 표시하지 않습니다.</p>';
    h += card('생리 시작일 기록',
      '<form class="frm" data-form="start"><label>시작일<input type="date" name="d" value="' + T0 + '" max="' + T0 + '" required></label><button class="btn">추가</button></form>' +
      '<form class="frm" data-form="plen"><label>생리 기간(일)<input type="number" name="v" min="2" max="10" value="' + (ST.prep.plen || 5) + '"></label><label>기본 주기(일)<input type="number" name="c" min="21" max="45" value="' + (ST.settings.cycle || 28) + '"></label><button class="btn ghost">저장</button></form>' +
      (st.length ? '<ul class="list">' + st.map(function(d, i){ return '<li><div class="t"><div>' + mdw(d) + '</div>' + (i < st.length - 1 ? (function(n){ return '<small>이전 주기 ' + n + '일' + (n > 45 ? ' · 빠진 달이 있는지 확인(평균에서 제외)' : '') + '</small>'; })(diff(pd(d), pd(st[i+1]))) : '') + '</div>' + delBtn('startdel', d) + '</li>'; }).join('') + '</ul>' : empty('기록 없음')),
      '최근 3회 평균으로 주기 계산');
    h += '<p class="fine">가임기·배란 예정일은 생리 시작일로 계산한 추정치. 정확한 판단은 진료 기준.</p>' + (sg === 'prep' ? '<button class="btn ghost wide" data-act="stage" data-id="preg">임신을 확인했어요</button>' : '');
  } else if (t === 'todo'){
    var done = ST.prep.todo || {}; SUB.full = true;
    h += butler('부부가 함께 볼 목록입니다. 누르면 완료로 표시됩니다.', '기본');
    todoSet().forEach(function(g){ h += card(g[0], '<ul class="list">' + g[1].map(todoLi).join('') + '</ul>', g[1].filter(function(t){ return done[t[0]]; }).length + '/' + g[1].length); });
    SUB.full = false;
  } else if (t === 'health'){
    var items = (ST.health.items || []).slice().sort(function(a,b){ return a.date < b.date ? 1 : -1; });
    h += card('기록 추가',
      '<form class="frm" data-form="health"><label>누구<select name="who"><option>아내</option><option>남편</option></select></label>' +
      '<label>날짜<input type="date" name="date" value="' + T0 + '" required></label>' +
      '<label>종류<select name="kind"><option>진료</option><option>검사</option><option>수치</option><option>복약</option><option>메모</option></select></label>' +
      '<label class="w2">제목<input name="title" maxlength="80" placeholder="예: 정기 진료" required></label>' +
      '<label>수치<input name="val" maxlength="10" placeholder="36.5 · 120/80"></label><label>단위<input name="unit" maxlength="12" placeholder="선택"></label>' +
      '<label class="w2">메모<input name="memo" maxlength="300"></label><button class="btn">추가</button></form>', '가족 시트에만 저장');
    h += card('건강 기록', items.length ? '<ul class="list">' + items.map(function(x){
      return '<li>' + ed('health', x.id, '<div>' + esc(x.title) + (x.val !== '' ? ' · <b>' + esc(x.val) + esc(x.unit) + '</b>' : '') + '</div><small>' + mdw(x.date) + ' · ' + esc(x.kind) + (x.memo ? ' · ' + esc(x.memo) : '') + '</small>') + '<span class="who">' + x.who + '</span>' + delBtn('hdel', x.id) + '</li>'; }).join('') + '</ul>' : empty('기록 없음'), items.length + '건');
  } else {
    var H = ST.health, L = PRIV.recLabels || ['기준일','가능일','마침'], dues = privDues(), past = dues.filter(function(x){ return x.left < 0; }), rest = dues.filter(function(x){ return x.left >= 0; });
    h += card(PRIV.recTitle || '기록', '<form class="frm" data-form="recovery">' +
      '<label>' + esc(L[0]) + '<input type="date" name="d0" value="' + esc(privDate()) + '"></label>' +
      '<label>' + esc(L[1]) + '<input type="date" name="tryFrom" value="' + esc(H.tryFrom || '') + '"></label>' +
      '<label class="ck"><input type="checkbox" name="recDone"' + (H.recDone ? ' checked' : '') + '> ' + esc(L[2]) + '</label><button class="btn">저장</button></form>' +
      (rest.length ? '<ul class="list">' + rest.map(dueLi).join('') + '</ul>' : '') +
      (past.length ? '<details><summary>지난 기한 ' + past.length + '건</summary><ul class="list">' + past.map(function(x){ return '<li><div class="t"><div>' + esc(x.t) + '</div><small>' + mdw(ymd(x.d)) + '까지였음</small></div></li>'; }).join('') + '</ul></details>' : ''));
    SUB.full = true; (PRIV.todo || []).forEach(function(g){ h += card('확인할 일', '<ul class="list">' + g[1].map(todoLi).join('') + '</ul>'); }); SUB.full = false;
    h += card('제도 안내', '<p class="fine">' + esc(PRIV.recInfo || '') + '</p>');
  }
  return h;
}

/* ---------- 취향 ---------- */
function vTaste(){
  var sg = stage(), t = curTab('taste', 'coffee'), T = ST.taste, h = tabs('taste', [['coffee','한 잔'],['rest','함께 쉬기'],['food','먹고 싶은 것'],['weekend','주말'],['more','영상·언젠가']]);
  if (t === 'coffee'){
    var pg = sg === 'preg', c = todayCups(pg ? '아내' : ''), c2 = pg ? todayCups('남편') : null, all = (T.coffee || []).slice().sort(function(a,b){ return a.date < b.date ? 1 : -1; }), list = all.slice(0, LIM.coffee || 20);
    h += card('오늘의 한 잔', '<div class="mini"><b>' + c.n + '잔</b><span>카페인 약 ' + c.mg + 'mg' + (pg ? ' · 아내 기준 · 임신 중 하루 300mg 이하 권고(식약처)<br>남편 ' + c2.n + '잔' : '') + '</span></div>' +
      '<form class="frm" data-form="coffee"><label>누구' + whoSel('who', ME() || '아내') + '</label><label>잔<input type="number" name="cups" min="1" max="10" value="1"></label>' +
      '<label class="w2">원두·메뉴<input name="bean" maxlength="40" placeholder="예: 에티오피아 핸드드립"></label><label class="ck"><input type="checkbox" name="decaf"> 디카페인</label><button class="btn">기록</button></form>');
    h += card('최근 기록', list.length ? '<ul class="list">' + list.map(function(x){ return '<li>' + ed('coffee', x.id, '<div>' + esc(x.bean || '커피') + ' · ' + x.cups + '잔' + (x.decaf ? ' (디카페인)' : '') + '</div><small>' + mdw(x.date) + '</small>') + '<span class="who">' + x.who + '</span>' + delBtn('cdel', x.id) + '</li>'; }).join('') + '</ul>' + moreBtn('coffee', all.length, 20) : empty('기록 없음'));
  } else if (t === 'rest'){
    var r = T.rest || {}, days = r.from ? diff(TODAY, pd(r.from)) + 1 : 0;
    h += card('함께 쉬는 날', (r.from ? '<div class="mini"><b>' + (r.wife === false && r.husband === false ? '잠시 멈춤' : days > 0 ? days + '일째' : (1 - days) + '일 뒤 시작') + '</b><span>' + mdw(r.from) + '부터 · 술 쉬기</span></div>' : empty('시작일을 넣으면 함께 쉰 날을 셉니다.')) +
      '<form class="frm" data-form="rest"><label>시작일<input type="date" name="from" value="' + esc(r.from || '') + '"></label>' +
      '<label class="ck"><input type="checkbox" name="wife"' + (r.wife !== false ? ' checked' : '') + '> 아내</label><label class="ck"><input type="checkbox" name="husband"' + (r.husband !== false ? ' checked' : '') + '> 남편</label>' +
      '<label class="w2">메모<input name="note" maxlength="100" value="' + esc(r.note || '') + '"></label><button class="btn">저장</button></form>', '할 일 「생활습관 점검」과 연결');
  } else if (t === 'food'){
    h += card('먹고 싶은 것', '<form class="frm" data-form="food"><label class="w2">이름<input name="name" maxlength="30" placeholder="예: 탕수육" required></label><label>누구' + whoSel('who', '둘 다', ['둘 다','아내','남편']) + '</label><label class="w2">메모<input name="note" maxlength="80" placeholder="예: 부먹"></label><button class="btn">추가</button></form>' +
      listOf(T.foods, function(x){ return ed('foods', x.id, '<div>' + esc(x.name) + '</div><small>' + esc(x.who) + (x.note ? ' · ' + esc(x.note) : '') + (x.eats && x.eats.length ? ' · 먹은 날 ' + x.eats.length + '번 · 최근 ' + md(pd(x.eats[x.eats.length-1])) : '') + '</small>') + '<button class="btn sm" data-act="ate" data-id="' + x.id + '">오늘 먹음</button>' + delBtn('fdel', x.id); }));
  } else if (t === 'weekend'){
    h += card('주말의 우리', '<form class="frm" data-form="weekend"><label>날짜<input type="date" name="date" value="' + T0 + '" required></label><label>종류<select name="kind"><option>산책</option><option>등산</option><option>테니스</option><option>카페</option><option>드라이브</option><option>기타</option></select></label><label class="w2">장소<input name="place" maxlength="40" placeholder="예: 호수정감 카페"></label><label class="ck"><input type="checkbox" name="plan"> 일정에도 넣기</label><button class="btn">추가</button></form>' +
      listOf((T.weekend || []).slice().sort(function(a,b){ return a.date < b.date ? 1 : -1; }), function(x){ return ed('weekend', x.id, '<div>' + esc(x.place || x.kind) + '</div><small>' + mdw(x.date) + ' · ' + esc(x.kind) + '</small>') + delBtn('wdel', x.id); }));
  } else {
    h += card('같이 볼 영상', '<form class="frm" data-form="video"><label class="w2">제목<input name="title" maxlength="80" required></label><label class="w2">주소<input name="url" inputmode="url" maxlength="300" placeholder="주소 붙여넣기(선택)"></label><button class="btn">추가</button></form>' +
      listOf(T.videos, function(x){ return '<button class="chk" aria-pressed="' + !!x.done + '" aria-label="다 봄" data-act="vdone" data-id="' + x.id + '"></button>' + ed('videos', x.id, '<div' + (x.done ? ' class="done"' : '') + '>' + (x.url ? '<a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.title) + '</a>' : esc(x.title)) + '</div>') + delBtn('vdel', x.id); }));
    if (sg !== 'rest') h += card('언젠가 셋이서', '<form class="frm" data-form="dream"><label class="w2">하고 싶은 것<input name="title" maxlength="60" placeholder="예: 뉴욕 맨해튼 산책" required></label><button class="btn">추가</button></form>' +
      listOf(T.dreams, function(x){ return '<button class="chk" aria-pressed="' + !!x.done + '" aria-label="이룸" data-act="ddone" data-id="' + x.id + '"></button>' + ed('dreams', x.id, '<div' + (x.done ? ' class="done"' : '') + '>' + esc(x.title) + '</div>') + delBtn('ddel', x.id); }));
  }
  return h;
}
function listOf(arr, row){ arr = arr || []; return arr.length ? '<ul class="list">' + arr.map(function(x){ return '<li>' + row(x) + '</li>'; }).join('') + '</ul>' : empty('아직 없음'); }

/* ---------- 일정 ---------- */
function vCal(){
  var evs = (ST.events || []).slice().sort(function(a,b){ return (a.date + (a.time||'')) < (b.date + (b.time||'')) ? -1 : 1; });
  var past = curTab('calp', 'next') === 'past';
  var list = evs.filter(function(e){ return past ? e.date < T0 : e.date >= T0; }); if (past) list.reverse();
  var groups = {}, order = [];
  list.slice(0, LIM.cal || 60).forEach(function(e){ var k = e.date.slice(0, 7); if (!groups[k]){ groups[k] = []; order.push(k); } groups[k].push(e); });
  var h = card('일정 추가', '<form class="frm" data-form="event"><label class="w2">제목<input name="title" maxlength="120" required placeholder="예: 산부인과 진료"></label>' +
    '<label>날짜<input type="date" name="date" value="' + T0 + '" required></label><label>시간<input type="time" name="time"></label>' +
    '<label>누구' + whoSel('who', '함께', ['함께','아내','남편']) + '</label><label>종류<select name="type"><option>병원</option><option>행정</option><option>준비</option><option>우리</option><option>기타</option></select></label>' +
    '<button class="btn">추가</button></form>', '가족 캘린더에 함께 등록');
  h += '<p class="fine">일정을 누르면 고칠 수 있습니다.</p>' + tabs('calp', [['next','다가오는 일정'],['past','지난 일정']]);
  h += order.length ? order.map(function(k){ return card(+k.slice(0,4) + '년 ' + (+k.slice(5)) + '월', '<ul class="list">' + groups[k].map(function(e){ return evLi(e, true); }).join('') + '</ul>'); }).join('') + moreBtn('cal', list.length, 60) : card(past ? '지난 일정' : '다가오는 일정', emptyArt('cal', '덕봇이 일정표를 비워 두고 기다리는 중입니다.'));
  return h;
}

/* ---------- 기록 ---------- */
var IMG = {};
function vRec(){
  var all = (ST.records || []).filter(function(r){ return !PENDEL[r.id]; }).sort(function(a,b){ return (b.date + b.at) > (a.date + a.at) ? 1 : -1; }), recs = all.slice(0, LIM.rec || 40);
  var need = [];
  recs.forEach(function(r){ (r.photos || []).forEach(function(p){ if (p.t && !(p.t in IMG)) need.push(p.t); }); });
  if (need.length && !vRec.busy && !(vRec.wait > Date.now())){
    var ask = need.slice(0, 30); vRec.busy = true;
    api('imgs', {ids: ask}).then(function(r){
      vRec.busy = false; if (!r || r.ok === false){ vRec.wait = Date.now() + 60000; return; }
      var got = Object.keys(r.imgs || {}); Object.assign(IMG, r.imgs || {});
      ask.slice(0, got.length ? 1 : ask.length).forEach(function(t){ if (!(t in IMG)) IMG[t] = ''; });      // 드라이브에서 지운 그림은 다시 묻지 않음
      persistImg(); if (VIEW === 'rec') paint();
    }).catch(function(){ vRec.busy = false; vRec.wait = Date.now() + 60000; });
  }
  var h = card('기록 남기기', '<form class="frm" data-form="rec"><label>날짜<input type="date" name="date" value="' + T0 + '" required></label>' +
    '<label>종류<select name="type"><option>메모</option><option>사진</option><option>서류</option><option>수치</option></select></label>' +
    '<label class="w2 only-num" hidden>값<input name="value" maxlength="40" placeholder="예: 52.3kg"></label>' +
    '<label class="w2">내용<textarea name="text" maxlength="2000" rows="3" placeholder="오늘의 우리"></textarea></label>' +
    '<label class="w2">사진·파일<input type="file" name="files" multiple accept="image/*,application/pdf"></label><button class="btn">저장</button></form>', '사진은 가족 드라이브에 저장');
  h += card('우리 기록', recs.length ? '<ul class="list recs">' + recs.map(function(r){
    var th = (r.photos || []).map(function(p, i){ return '<button class="th" data-act="photo" data-id="' + esc(r.id) + '" data-n="' + i + '" aria-label="' + (p.p || p.t ? '사진 크게 보기' : esc(p.n || '파일')) + '">' + (p.t && IMG[p.t] ? '<img alt="" src="' + IMG[p.t] + '">' : '<span class="file">' + esc(p.n || '사진') + '</span>') + '</button>'; }).join('');
    return '<li><div class="t">' + ed('rec', r.id, '<div>' + (r.value ? '<b>' + esc(r.value) + '</b>' + (r.text ? ' · ' : '') : '') + esc(r.text || (r.value ? '' : r.type)) + '</div><small>' + mdw(r.date) + ' · ' + esc(r.type) + (r.by ? ' · ' + esc(r.by) : '') + '</small>') + (th ? '<div class="thumbs">' + th + '</div>' : '') + '</div>' + delBtn('rdel', r.id) + '</li>'; }).join('') + '</ul>' + moreBtn('rec', all.length, 40) : emptyArt('album', '첫 기록을 남기면 덕봇이 앨범에 정리해 둡니다.'), all.length + '건');
  return h;
}

/* ---------- 더보기 ---------- */
function vMore(){
  var t = curTab('more', 'note'), s = ST.settings, h = tabs('more', [['note','한마디'],['set','설정'],['old','보관'],['info','앱 정보']]);
  if (t === 'note'){
    var items = (ST.note.items || []).slice().sort(function(a,b){ return b.at - a.at; });
    h += card('서로에게 한마디', ME() ? '<form class="frm" data-form="note"><label class="w2">' + ME() + ' → ' + OTHER() + '<input name="text" maxlength="200" placeholder="한 줄로" required></label><button class="btn">보내기</button></form>' : empty('「설정 → 이 휴대폰 사용자」를 먼저 고르세요.'));
    h += card('지난 한마디', items.length ? '<ul class="list">' + items.slice(0, LIM.note || 30).map(function(x){ var tx = '<div class="pen">' + esc(x.text) + '</div><small>' + x.from + ' → ' + (x.from === '아내' ? '남편' : '아내') + (x.at ? ' · ' + md(new Date(x.at)) : '') + '</small>'; return '<li>' + (x.from === ME() ? ed('note', x.id, tx) : '<div class="t">' + tx + '</div>') + (x.from === ME() ? delBtn('ndel', x.id) : '') + '</li>'; }).join('') + '</ul>' + moreBtn('note', items.length, 30) : empty('아직 없음'));
  } else if (t === 'set'){
    h += card('이 휴대폰', '<form class="frm" data-form="local"><label>사용자' + (ME() ? whoSel('me', ME()) : whoSel('me', '고르기', ['고르기','아내','남편'])) + '</label>' +
      '<label>화면 색<select name="theme"><option value="auto">휴대폰 설정 따름</option><option value="paper">종이</option><option value="night">밤</option></select></label><button class="btn">저장</button></form>', '이 휴대폰에만 저장');
    var sg = stage(), preg = s.stage === 'preg';
    h += card('지금 화면', '<p class="now">' + STAGES[sg] + '</p>' +
      (sg === 'prep' || sg === 'rest' ? '<button class="btn ghost wide" data-act="stage" data-id="preg">임신을 확인했어요</button>' : '') + (sg === 'preg' ? '<button class="btn ghost wide" data-act="stage" data-id="born">만났어요</button>' : '') +
      (sg === 'rest' ? '<button class="btn ghost wide" data-act="stage" data-id="prep">준비 화면으로 돌아가기</button>' : '') + (sg === 'prep' ? '<button class="lnk" data-act="stage" data-id="rest">잠시 쉬어 가기</button>' : ''), '부부 공유');
    h += card('날짜', '<form class="frm" data-form="settings">' +
      (preg ? '<label>태명·이름<input name="nick" maxlength="20" value="' + esc(s.nick) + '"></label><label>마지막 생리 시작일<input type="date" name="lmp" value="' + esc(s.lmp) + '"></label>' +
        '<label class="ck"><input type="checkbox" name="dueOn"' + (s.dueOn ? ' checked' : '') + '> 병원 확정 예정일 사용</label><label>병원 확정 예정일<input type="date" name="dueFix" value="' + esc(s.dueFix) + '"></label>' +
        (s.birth ? '<label>출생일<input type="date" name="birth" value="' + esc(s.birth) + '"></label>' : '') : '') +
      '<label>생리 주기(일)<input type="number" name="cycle" min="21" max="45" value="' + (s.cycle || 28) + '"></label><button class="btn">저장</button></form>' +
      (dueDate() && !s.birth ? '<p class="fine">적용 출산 예정일 ' + mdw(dueDate()) + (s.dueOn ? ' (병원 확정)' : ' (생리일 계산: +280일 + 주기 차이)') + '</p>' : ''), '부부 공유');
    h += card('연결', '<p class="fine">' + (DEMO ? '예시 자료 화면 (저장 창구 연결 전)' : '가족 저장 창구 연결됨 · 상태 ' + esc($('#sync') ? $('#sync').textContent : '')) + (ST.lockAt && Date.now() - ST.lockAt < 7 * 864e5 ? '<br><b>' + mdw(ymd(new Date(ST.lockAt))) + '에 PIN이 5번 틀려 잠긴 적이 있습니다.</b> 두 분이 아니라면 가족 PIN을 바꾸세요.' : '') + '</p>' + (DEMO ? '' : '<button class="btn ghost" data-act="logout">이 휴대폰 로그아웃</button>'));
    if (preg && !s.birth) h += '<button class="lnk" data-act="stage" data-id="rest">이번은 여기까지</button>';
  } else if (t === 'old'){
    var chs = (ST.story.chapters || []).slice().sort(function(a,b){ return a.from < b.from ? 1 : -1; });
    if (chs.length) h += card('간직한 기록', '<details><summary>열어 보기</summary><ul class="list">' + chs.map(function(c){ return '<li><div class="t"><div>' + esc(c.title || '지난 기록') + '</div><small>' + mdw(c.from) + ' ~ ' + mdw(c.to) + (c.note ? '<br>' + esc(c.note) : '') + '</small></div></li>'; }).join('') + '</ul></details>', '여기에서만 보임');
    h += butler('옛 화면은 닫아 두었습니다. 넣어 두신 자료는 가족 시트에 그대로 있습니다.', '기본');
    h += card('1월에 옮길 기능', '<ul class="list">' + [['조리원 선택','순위·점수·후기·계약'],['지원금','2027년 기준으로 새로'],['휴직 계획','휴가·신청 날짜'],['체크리스트·유의사항','시기에 맞춰 이번 주 것만']]
      .map(function(x){ return '<li><div class="t"><div>' + x[0] + '</div><small>' + x[1] + '</small></div></li>'; }).join('') + '</ul>');
  } else {
    h += card('앱 정보', '<p class="fine">쀼베이비 새 원본 ' + esc(CFG.ver || '4') + '판(' + esc(CFG.build || '') + ') · 그림: Gemini 생성(두리) · 덕봇 그림: 직접 제작<br>저장: 가족 구글 시트 · 사진: 가족 드라이브 · 건강 기록은 가족 시트에만 저장</p>');
  }
  return h;
}

/* ---------- 그리기 ---------- */
var VIEWS = {home:vHome, prep:vPrep, taste:vTaste, cal:vCal, rec:vRec, more:vMore};
function keep(){ $$('#view form[data-form]').forEach(function(f){ if (f._ed) DRAFT[f.dataset.form] = f; }); }
function render(){
  if (!ST || LOGIN) return;
  keep();
  var y = scrollY, act = document.activeElement, tb = $('#view .tabs'), tx = tb ? tb.scrollLeft : 0;
  $('#view').innerHTML = VIEW === 'home' ? VIEWS[VIEW]() : '<div class="page">' + VIEWS[VIEW]() + '</div>';
  $$('.nav button').forEach(function(b){ b.setAttribute('aria-current', b.dataset.view === VIEW ? 'page' : 'false'); if (b.dataset.view === 'prep') b.lastChild.textContent = stage() === 'prep' ? '준비' : '건강'; });
  var sk = VIEW === 'cal' ? 'cal' : VIEW === 'rec' ? 'rec' : VIEW === 'more' && curTab('more', 'note') === 'note' ? 'note' : VIEW === 'prep' && SUB.prep === 'health' ? 'health' : ''; if (sk && !document.hidden) markSeen(sk);
  var nw = news(); $$('.nav button').forEach(function(b){ var on = nw.some(function(x){ return x.v === b.dataset.view; }); b.classList.toggle('dot', on); if (on) b.title = '새 소식'; else b.removeAttribute('title'); });
  var th = $('select[name="theme"]'); if (th) th.value = localStorage.getItem('bb-theme') || 'auto';
  $$('#view form[data-form]').forEach(function(f){ var d = DRAFT[f.dataset.form]; if (d) f.replaceWith(d); });
  if (act && act !== document.body && document.contains(act) && act.closest('#view')) act.focus({preventScroll:true});
  tb = $('#view .tabs'); if (tb){ tb.scrollLeft = tx; var on = $('[aria-selected="true"]', tb); if (on && (on.offsetLeft + on.offsetWidth > tb.scrollLeft + tb.clientWidth || on.offsetLeft < tb.scrollLeft)) tb.scrollLeft = on.offsetLeft - 16; }
  scrollTo(0, y);
}
/* 스스로 다시 그리기(저장 응답·상대 변경): 글자를 치는 중이면 손이 멈출 때까지 미룸 */
var TYPED = 0, PAINT_T;
function paint(){
  clearTimeout(PAINT_T); if (!ST || LOGIN) return;
  var a = document.activeElement, w = 5000 - (Date.now() - TYPED);
  if (w > 0 && a && a.closest && a.closest('#view form')){ PAINT_T = setTimeout(paint, w); return; }
  render();
}
['input','change'].forEach(function(n){ document.addEventListener(n, function(e){
  var f = e.target.closest && e.target.closest('form[data-form]'); if (!f) return;
  f._ed = true; TYPED = Date.now();
  if (e.target.name === 'type' && $('.only-num', f)) $('.only-num', f).hidden = e.target.value !== '수치';
}); });
function sent(f){ f._ed = false; delete DRAFT[f.dataset.form]; }
function go(v, sub){ if (LOGIN || !ST) return; tick(); keep(); var from = VIEW; VIEW = v; if (sub){ var a = sub.split(':'); SUB[a[0] === v ? v : a[0]] = a[1]; } hist(from); render(); scrollTo(0, 0); }
/* 뒤로 가기: 창이 열려 있으면 창을 닫고, 다른 화면이면 홈으로, 홈이면 앱을 나감 */
function hist(from){
  var st = history.state || {}, n = {v:VIEW, s:SUB[VIEW] || '', h:st.h};
  if (from === VIEW || from === undefined) history.replaceState(n, '');
  else if (from === 'home'){ n.h = 1; history.pushState(n, ''); }
  else if (VIEW === 'home' && st.h) history.back();
  else history.replaceState(n, '');
}
window.addEventListener('popstate', function(e){
  var d = $('dialog[open]'); if (d){ d._pop = true; d.close(); return; }
  var st = e.state || {}; if (!st.v || st.v === VIEW || !ST || LOGIN) return;
  keep(); VIEW = st.v; if (st.s) SUB[VIEW] = st.s; render(); scrollTo(0, 0);
});
function openDlg(d){ d._pop = false; history.pushState({v:VIEW, s:SUB[VIEW] || '', h:(history.state || {}).h, d:1}, ''); d.showModal(); }
document.addEventListener('close', function(e){ if (!e.target._pop && history.state && history.state.d) history.back(); }, true);

/* ---------- 고치는 창 ---------- */
var opt = function(a){ return function(n, v){ return '<select name="' + n + '">' + (a.indexOf(v) < 0 && v ? [v].concat(a) : a).map(function(o){ return '<option' + (o === v ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>'; }; };
var inp = function(attr){ return function(n, v){ return '<input name="' + n + '" ' + attr + ' value="' + esc(v) + '">'; }; };
var DAY = inp('type="date" required');
var EDITS = {
  events: {t:'일정 고치기', key:'events', list:function(){ return ST.events; }, f:[['title','제목',inp('maxlength="120" required'),1],['date','날짜',DAY],['time','시간',inp('type="time"')],['who','누구',opt(['함께','아내','남편'])],['type','종류',opt(['병원','행정','준비','우리','기타'])],['memo','메모',inp('maxlength="500"'),1]]},
  health: {t:'건강 기록 고치기', key:'health', list:function(){ return ST.health.items; }, f:[['who','누구',opt(['아내','남편'])],['date','날짜',DAY],['kind','종류',opt(['진료','검사','수치','복약','메모'])],['title','제목',inp('maxlength="80" required'),1],['val','수치',inp('maxlength="10"')],['unit','단위',inp('maxlength="12"')],['memo','메모',inp('maxlength="300"'),1]]},
  coffee: {t:'한 잔 고치기', key:'taste', list:function(){ return ST.taste.coffee; }, f:[['date','날짜',DAY],['who','누구',opt(['아내','남편'])],['cups','잔',inp('type="number" min="1" max="10"')],['decaf','디카페인','ck'],['bean','원두·메뉴',inp('maxlength="40"'),1]]},
  foods: {t:'먹고 싶은 것 고치기', key:'taste', list:function(){ return ST.taste.foods; }, f:[['name','이름',inp('maxlength="30" required'),1],['who','누구',opt(['둘 다','아내','남편'])],['note','메모',inp('maxlength="80"'),1]]},
  weekend: {t:'주말 기록 고치기', key:'taste', list:function(){ return ST.taste.weekend; }, f:[['date','날짜',DAY],['kind','종류',opt(['산책','등산','테니스','카페','드라이브','기타'])],['place','장소',inp('maxlength="40"'),1]]},
  videos: {t:'영상 고치기', key:'taste', list:function(){ return ST.taste.videos; }, f:[['title','제목',inp('maxlength="80" required'),1],['url','주소',inp('maxlength="300" inputmode="url"'),1]]},
  dreams: {t:'언젠가 고치기', key:'taste', list:function(){ return ST.taste.dreams; }, f:[['title','하고 싶은 것',inp('maxlength="60" required'),1]]},
  note: {t:'한마디 고치기', key:'note', list:function(){ return ST.note.items; }, f:[['text','내용',inp('maxlength="200" required'),1]]},
  rec: {t:'기록 고치기', list:function(){ return ST.records; }, f:[['date','날짜',DAY],['type','종류',opt(['메모','사진','서류','수치'])],['value','값',inp('maxlength="40" placeholder="수치일 때"'),1],['text','내용',function(n, v){ return '<textarea name="' + n + '" rows="4" maxlength="2000">' + esc(v) + '</textarea>'; },1]]}
};
function pick(k, id){ return (EDITS[k].list() || []).filter(function(x){ return x.id === id; })[0]; }
function openEdit(k, id){
  var c = EDITS[k], x = pick(k, id), d = $('#sheet'); if (!x) return;
  d._was = clone(x);
  d.innerHTML = '<form class="frm" data-edit="' + k + '" data-id="' + esc(id) + '"><h2>' + c.t + '</h2>' + c.f.map(function(f){
    var v = x[f[0]] === undefined || x[f[0]] === null ? '' : x[f[0]];
    return f[2] === 'ck' ? '<label class="ck"><input type="checkbox" name="' + f[0] + '"' + (v ? ' checked' : '') + '> ' + f[1] + '</label>' : '<label' + (f[3] ? ' class="w2"' : '') + '>' + f[1] + f[2](f[0], v) + '</label>'; }).join('') +
    (k === 'rec' ? ((x.photos || []).length ? '<div class="w2 pics">' + x.photos.map(function(p){ return '<label class="ck">' + (p.t && IMG[p.t] ? '<img alt="" src="' + IMG[p.t] + '">' : '<span class="file">' + esc(p.n || '파일') + '</span>') + '<input type="checkbox" name="cut" value="' + esc(p.o) + '"> 빼기</label>'; }).join('') + '</div>' : '') + '<label class="w2">사진·파일 더하기<input type="file" name="files" multiple accept="image/*,application/pdf"></label>' : '') +
    '<div class="acts w2"><button type="button" class="btn ghost" data-act="dlgclose">취소</button><button class="btn">저장</button></div></form>';
  openDlg(d);
}
document.addEventListener('submit', function(e){
  var f = e.target.closest('form[data-edit]'); if (!f) return; e.preventDefault();
  var k = f.dataset.edit, id = f.dataset.id, d = $('#sheet'), x = pick(k, id), n = {};
  if (!x){ toast('이미 지워진 내용입니다'); d.close(); return; }
  EDITS[k].f.forEach(function(c){ var el = f.elements[c[0]]; n[c[0]] = c[2] === 'ck' ? el.checked : el.value.trim(); });
  if ('val' in n){ n.val = num(n.val); if (n.val === null){ toast('수치는 숫자로 넣어 주세요. 혈압은 120/80처럼 적습니다.'); return; } }
  if ('url' in n){ n.url = link(n.url); if (n.url === null){ toast('영상 주소를 확인해 주세요. 비워 두어도 됩니다.'); return; } }
  if ('cups' in n) n.cups = Math.min(10, Math.max(1, +n.cups || 1));
  if (k === 'rec'){ editRec(f, x, n); return; }
  var ch = false; Object.keys(n).forEach(function(p){ if (String(n[p]) !== String(d._was[p] === undefined || d._was[p] === null ? '' : d._was[p])){ x[p] = n[p]; ch = true; } });      // 바꾼 칸만 저장 → 상대가 고친 칸은 유지
  d.close(); if (ch){ save(EDITS[k].key); render(); toast('고쳤습니다'); }
});
function editRec(f, x, n){
  if (RECBUSY) return; var ph = $('#sheet')._was.photos || [], cut = $$('[name=cut]:checked', f).map(function(e){ return e.value; }), files = [].slice.call(f.elements.files.files).slice(0, 10), btn = $('.acts .btn:last-child', f);
  RECBUSY = true; btn.disabled = true; btn.textContent = files.length ? '사진 올리는 중…' : '저장 중…';
  var end = function(t){ RECBUSY = false; btn.disabled = false; btn.textContent = '저장'; idle(); toast(t); };
  packFiles(files).then(function(add){ return api('recSave', {rec:{id:x.id, date:n.date, type:n.type, text:n.text, value:n.value, metric:x.metric, cat:x.cat, link:x.link, known:ph.map(function(p){ return p.o; })}, keep:ph.filter(function(p){ return cut.indexOf(p.o) < 0; }).map(function(p){ return {o:p.o}; }), add:add, by:ME()}); })
    .then(function(r){ if (!r || !r.records){ end(r && r.message || '저장하지 못했습니다. 다시 눌러 주세요.'); return; } RECSEQ++; seen(r); ST.records = r.records; persist(); end('고쳤습니다'); $('#sheet').close(); render(); if (STALE) check(); })
    .catch(function(e){ end(e && e.message === 'file' ? '사진을 읽지 못했습니다. 다시 골라 주세요.' : '연결이 끊겼습니다. 이 창을 닫지 말고 다시 눌러 주세요.'); });
}
function packFiles(files){ return Promise.all(files.map(function(fl){ return Promise.all([b64(fl), shrink(fl, 1024), shrink(fl, 240)]).then(function(x){ return {name:fl.name, mime:fl.type, b64:x[0], prev:x[1], thumb:x[2]}; }); })); }

/* ---------- 사진 크게 보기 ---------- */
var PV = {}, SHOW = null;
function openPhoto(id, i){ var r = pick('rec', id); if (!r) return; SHOW = {p:r.photos || [], i:i, r:r}; drawPhoto(); openDlg($('#viewer')); }
function drawPhoto(){
  var d = $('#viewer'), n = SHOW.p.length, p = SHOW.p[SHOW.i], src = p.p ? PV[p.p] || IMG[p.t] : IMG[p.t], full = !p.p || PV[p.p];
  d.innerHTML = '<div class="pv">' + (src ? '<img alt="' + esc(SHOW.r.text || '사진') + '" src="' + src + '"' + (full ? '' : ' class="soft"') + '>' : '<p>' + (p.p ? '불러오는 중…' : esc(p.n || '파일') + '<br>원본은 가족 드라이브에 있습니다.') + '</p>') + '</div>' +
    '<div class="pvbar"><button data-act="pv" data-n="-1" aria-label="이전 사진"' + (SHOW.i ? '' : ' disabled') + '>‹</button><span>' + mdw(SHOW.r.date) + (n > 1 ? ' · ' + (SHOW.i + 1) + ' / ' + n : '') + '</span><button data-act="pv" data-n="1" aria-label="다음 사진"' + (SHOW.i < n - 1 ? '' : ' disabled') + '>›</button><button data-act="dlgclose" aria-label="닫기">✕</button></div>';
  if (p.p && !PV[p.p]) api('imgs', {ids:[p.p]}).then(function(r){ if (r && r.imgs && r.imgs[p.p]){ PV[p.p] = r.imgs[p.p]; if (SHOW && SHOW.p[SHOW.i] === p) drawPhoto(); } else throw 0; }).catch(function(){ if (SHOW && SHOW.p[SHOW.i] === p) toast('큰 사진을 불러오지 못했습니다. 연결을 확인해 주세요.'); });
}
function stepPhoto(n){ var i = SHOW.i + n; if (i < 0 || i >= SHOW.p.length) return; SHOW.i = i; drawPhoto(); }
(function(){ var x0 = null, v = $('#viewer');
  v.addEventListener('touchstart', function(e){ x0 = e.touches.length === 1 ? e.touches[0].clientX : null; }, {passive:true});
  v.addEventListener('touchend', function(e){ if (x0 === null || !SHOW) return; var dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50) stepPhoto(dx < 0 ? 1 : -1); });
  document.addEventListener('keydown', function(e){
    if (v.open && /^Arrow(Left|Right)$/.test(e.key)) stepPhoto(e.key === 'ArrowLeft' ? -1 : 1);
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.ed')){ e.preventDefault(); e.target.click(); } });
})();

/* ---------- 지우기 · 되돌리기 ---------- */
var DELS = {evdel:'events', hdel:'health', cdel:'coffee', fdel:'foods', wdel:'weekend', vdel:'videos', ddel:'dreams', ndel:'note'}, PENDEL = {};
function dropItem(a, id){
  var c = EDITS[DELS[a]], x = pick(DELS[a], id), l = c.list(), i = l.indexOf(x); if (!x) return;
  l.splice(i, 1); save(c.key); render();
  toast('「' + String(x.title || x.name || x.place || x.bean || x.text || '커피').slice(0, 14) + '」 지움', function(){ var m = c.list(); if (!m.some(function(y){ return y.id === id; })) m.splice(Math.min(i, m.length), 0, x); save(c.key); render(); });
}
/* 기록은 사진까지 지워지므로 되돌릴 시간이 지난 뒤에 실제로 지움 */
function dropRec(id){
  var run = function(quick){ var p = PENDEL[id]; if (!p || p.sent) return; p.sent = true; clearTimeout(p.t);
    api('recDel', {id:id}, quick).then(function(r){ if (!r || !r.records) throw 0; RECSEQ++; seen(r); ST.records = r.records; delete PENDEL[id]; persist(); if (VIEW === 'rec') paint(); })
      .catch(function(){ delete PENDEL[id]; if (VIEW === 'rec') paint(); toast('기록을 지우지 못했습니다. 연결을 확인하고 다시 눌러 주세요.'); }); };
  PENDEL[id] = {run:run, t:setTimeout(run, 7200)}; render();
  toast('기록 지움', function(){ var p = PENDEL[id]; if (p && !p.sent){ clearTimeout(p.t); delete PENDEL[id]; render(); } });
}

/* ---------- 손동작 ---------- */
document.addEventListener('click', function(e){
  var b = e.target.closest('[data-view],[data-go],[data-tab],[data-act]'); if (!b) return;
  if (b.dataset.view){ go(b.dataset.view); return; }
  if (b.dataset.go){ var g = b.dataset.go.split(':'); SUB[g[0]] = g[1]; go(g[0]); return; }
  if (b.dataset.tab){ var t = b.dataset.tab.split(':'); SUB[t[0]] = t[1]; hist(); render(); return; }
  if (e.target.closest('a[href]') && b.dataset.act === 'edit') return;
  var id = b.dataset.id, a = b.dataset.act;
  if (a === 'boot'){ boot(); return; }
  if (a === 'who'){ localStorage.setItem('bb-me', id); LOGIN = false; render(); toast('이 휴대폰은 ' + id + '의 휴대폰'); check(); return; }
  if (!ST || LOGIN) return;
  tick(); var T = ST.taste;
  if (a === 'undo'){ var u = UNDO; UNDO = null; $('#toast').classList.remove('on', 'act'); if (u) u(); return; }
  if (a === 'dlgclose'){ b.closest('dialog').close(); return; }
  if (a === 'stage'){ openStage(id); return; }
  if (a === 'reload'){ location.reload(); return; }
  if (a === 'edit'){ openEdit(b.dataset.k, id); return; }
  if (a === 'photo'){ openPhoto(id, +b.dataset.n); return; }
  if (a === 'pv'){ stepPhoto(+b.dataset.n); return; }
  if (a === 'morelist'){ LIM[id] = +b.dataset.n; render(); return; }
  if (DELS[a]){ dropItem(a, id); return; }
  if (a === 'rdel'){ dropRec(id); return; }
  if (a === 'retry'){ retryAll(); return; }
  if (a === 'discard'){ if (window.confirm('저장하지 못한 변경을 버리고 마지막으로 저장된 내용으로 돌아갈까요?')){ Object.keys(FAIL).forEach(function(k){ ST[k] = clone(BASE[k]); delete DIRTY[k]; delete FAIL[k]; clearTimeout(SAVE_T[k]); }); norm(); bar(); idle(); render(); STALE = true; check(); } return; }
  if (a === 'startnow'){ addStart(T0); return; }
  var untodo = function(){ delete ST.prep.todo[id]; save('prep'); render(); };
  if (a === 'todo'){ ST.prep.todo = ST.prep.todo || {}; if (ST.prep.todo[id]) delete ST.prep.todo[id]; else { ST.prep.todo[id] = true; if (todoSet().length && todoSet()[0][1].some(function(t){ return t[0] === id; })) duckToast('기쁨', '하나 마쳤습니다.', untodo); else toast('확인했습니다', untodo); } save('prep'); render(); return; }
  if (a === 'logout'){ if ((Object.keys(DIRTY).length || Object.keys(BUSY).length) && !window.confirm('아직 저장하지 못한 내용이 있습니다. 그래도 로그아웃할까요?')) return; var out = function(){ NOKEEP = true; wipe(); localStorage.removeItem('bb-seen'); localStorage.removeItem('bb-calclean'); localStorage.removeItem('bb-token'); location.reload(); }; api('logout').then(out, out); return; }
  if (a === 'startdel'){ ST.prep.starts = (ST.prep.starts || []).filter(function(d){ return d !== id; }); save('prep'); render(); toast(mdw(id) + ' 지움', function(){ if (ST.prep.starts.indexOf(id) < 0) ST.prep.starts = ST.prep.starts.concat([id]).sort(); save('prep'); render(); }); return; }
  if (a === 'ate'){ T.foods.forEach(function(x){ if (x.id === id){ x.eats = (x.eats || []).filter(function(d){ return d !== T0; }).concat([T0]); } }); save('taste'); toast('오늘 먹은 날로 기록'); }
  else if (a === 'vdone'){ T.videos.forEach(function(x){ if (x.id === id) x.done = !x.done; }); save('taste'); }
  else if (a === 'ddone'){ T.dreams.forEach(function(x){ if (x.id === id) x.done = !x.done; }); save('taste'); }
  render();
});
function addStart(d){
  var s = (ST.prep.starts || []).filter(isD);
  if (d > T0){ toast('아직 오지 않은 날짜입니다. 날짜를 확인해 주세요.'); return false; }
  if (s.indexOf(d) >= 0){ toast('이미 기록한 날짜입니다'); return true; }
  var near = s.filter(function(x){ return Math.abs(diff(pd(x), pd(d))) < 15; })[0];
  if (near && !window.confirm(mdw(near) + ' 기록과 ' + Math.abs(diff(pd(near), pd(d))) + '일 차이입니다. 이 날짜로 바꿀까요?')) return false;
  ST.prep.starts = s.filter(function(x){ return x !== near; }).concat([d]).sort(); save('prep'); render(); toast('생리 시작일 기록'); return true;
}
/* 수치: 쉼표는 점으로, 혈압은 120/80 형태. 읽지 못하면 null */
function num(v){ v = v.replace(/\s/g, '').replace(',', '.'); if (v === '') return ''; if (/^\d{2,3}\/\d{2,3}$/.test(v)) return v; return /^-?\d+(\.\d+)?$/.test(v) ? +v : null; }
function link(u){ if (!u) return ''; if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = 'https://' + u; return /^https?:\/\/[^\s]+\.[^\s]+$/i.test(u) ? u : null; }
/* 설정의 날짜 저장 (단계는 바꾸지 않음) */
function dateErr(v, cyc){
  if (v.lmp > T0 || v.birth > T0) return '아직 오지 않은 날짜가 있습니다. 확인해 주세요.';
  if (v.birth) return '';
  var due = v.dueOn && v.dueFix ? v.dueFix : v.lmp ? ymd(add(pd(v.lmp), 252 + cyc)) : ''; if (!due) return '마지막 생리 시작일이나 병원 확정 예정일을 넣어 주세요.';
  var w = Math.floor((280 - diff(pd(due), TODAY)) / 7); return w < 0 || w > 43 ? '날짜대로면 임신 ' + w + '주입니다. 날짜를 확인해 주세요.' : '';
}
function saveDates(v){
  var s = ST.settings, cyc = Math.min(45, Math.max(21, +v.cycle || 28));
  if (s.stage === 'preg'){
    if (s.birth && !v.birth){ toast('출생일을 비울 수 없습니다. 날짜만 고쳐 주세요.'); return false; }
    var e = dateErr(v, cyc); if (e){ toast(e); return false; }
    ['nick','lmp','dueFix'].forEach(function(k){ s[k] = v[k]; }); if (s.birth) s.birth = v.birth; s.dueOn = !!(v.dueOn && v.dueFix);
  }
  s.cycle = cyc; s.due = dueDate(); save('settings'); return true;
}
/* ---------- 단계 바꾸기: 물음 하나로. 바꾼 뒤 7초 동안 되돌리기 */
function openStage(to){
  var d = $('#sheet'), last = (ST.prep.starts || []).slice().sort().pop() || '', L = PRIV.recLabels || [], t, txt, f = '', ok = '바꾸기';
  if (to === 'preg'){ t = '임신을 확인했어요'; txt = '날짜만 확인하면 화면이 바뀝니다. 태명은 나중에 설정에서 넣을 수 있습니다.';
    f = '<label>마지막 생리 시작일<input type="date" name="lmp" value="' + esc(last) + '" max="' + T0 + '" required></label><label>첫 진료 날짜(선택)<input type="date" name="visit" min="' + T0 + '"></label>'; }
  else if (to === 'born'){ t = '만났어요'; txt = '날짜만 넣어도 됩니다. 나머지는 나중에 기록에서 고칠 수 있습니다.'; ok = '저장';
    f = '<label>태어난 날<input type="date" name="birth" value="' + T0 + '" max="' + T0 + '" required></label><label>시각<input type="time" name="time"></label><label>몸무게<input name="kg" inputmode="decimal" maxlength="8" placeholder="예: 3.2"></label><label>이름·태명<input name="nick" maxlength="20" value="' + esc(ST.settings.nick) + '"></label><label class="w2">첫 사진(선택)<input type="file" name="files" accept="image/*"></label>'; }
  else if (to === 'rest' && ST.settings.stage === 'preg'){ t = '이번은 여기까지'; txt = '화면을 쉬어 가기로 바꿉니다. 태명과 날짜는 「보관」으로 옮기고, 앱이 가족 캘린더에 넣은 앞으로의 기한은 지웁니다. 두 분이 직접 넣은 일정은 그대로 둡니다.';
    if (PRIV.recKey) f = '<label class="w2">' + esc(L[0] || '기준일') + '(선택)<input type="date" name="d0" max="' + T0 + '"></label><p class="fine w2">넣으면 신청 기한이 가까울 때 알려 드립니다. 나중에 넣어도 됩니다.</p>'; }
  else if (to === 'rest'){ t = '잠시 쉬어 가기'; txt = '다음 일정과 한마디만 보입니다. 넣어 둔 내용은 그대로 있고, 언제든 돌아올 수 있습니다.'; }
  else { t = '준비 화면으로 돌아가기'; txt = '주기와 할 일이 다시 보입니다.'; }
  d.innerHTML = '<form class="frm" data-stage="' + to + '"><h2>' + t + '</h2><p class="w2">' + txt + '</p>' + f + '<div class="acts w2"><button type="button" class="btn ghost" data-act="dlgclose">취소</button><button class="btn">' + ok + '</button></div></form>';
  openDlg(d);
}
document.addEventListener('submit', function(e){
  var f = e.target.closest('form[data-stage]'); if (!f) return; e.preventDefault(); if (!ST || LOGIN) return;
  tick(); var to = f.dataset.stage, v = {}; [].slice.call(f.elements).forEach(function(x){ if (x.name) v[x.name] = x.type === 'file' ? [].slice.call(x.files) : x.value.trim(); });
  var s = ST.settings, err = to === 'preg' ? dateErr(v, s.cycle || 28) : to === 'born' && (!isD(v.birth) || v.birth > T0) ? '태어난 날을 확인해 주세요.' : v.d0 > T0 ? '날짜를 확인해 주세요.' : ''; if (err){ toast(err); return; }
  var old = clone({settings:s, prep:ST.prep, health:ST.health, story:ST.story}), was = s.stage, ending = to === 'rest' && was === 'preg', say, vid = '';
  if (to === 'preg'){ keepPast(); ['nick','dueFix','birth'].forEach(function(k){ s[k] = ''; }); s.dueOn = false; s.lmp = v.lmp; s.stage = 'preg'; s.due = dueDate(); say = '화면을 바꿨습니다. 천천히 하셔도 됩니다.';
    if (isD(v.visit)){ vid = uid('e'); ST.events = ST.events.concat([{id:vid, title:'첫 진료', date:v.visit, time:'', type:'병원', who:'함께', memo:'', by:ME(), at:Date.now()}]); save('events'); } }
  else if (to === 'born'){ s.birth = v.birth; if (v.nick) s.nick = v.nick; say = '만난 날을 저장했습니다.'; }
  else if (ending){ keepPast(); ['nick','lmp','dueFix','birth','due'].forEach(function(k){ s[k] = ''; }); s.dueOn = false; s.stage = 'rest'; if (PRIV.recKey && v.d0){ ST.health[PRIV.recKey] = v.d0; } say = '화면을 바꿨습니다.'; }
  else { s.stage = to; say = '화면을 바꿨습니다.'; }
  var ks = to === 'preg' || ending ? ['settings','prep','health','story'] : ['settings']; ks.forEach(save); if (ending) localStorage.setItem('bb-calclean', String(Date.now() + 8000));
  $('#sheet').close(); VIEW = 'home'; history.replaceState({v:'home', s:'', h:(history.state || {}).h}, ''); render(); scrollTo(0, 0); setTimeout(calClean, 8500);
  toast(say, function(){ ks.forEach(function(k){ ST[k] = old[k]; save(k); }); if (vid){ ST.events = ST.events.filter(function(x){ return x.id !== vid; }); save('events'); } localStorage.removeItem('bb-calclean'); render(); });
  if (to === 'born' && (v.time || v.kg || v.files.length)){
    var kg = v.kg ? v.kg.replace(',', '.').replace(/kg$/i, '').trim() + 'kg' : '', rid = uid('r');
    packFiles(v.files).then(function(add){ return api('recSave', {rec:{id:rid, fresh:true, date:v.birth, type:v.files.length ? '사진' : '메모', text:'두리를 만난 날' + (v.time ? ' · ' + v.time : ''), value:kg}, keep:[], add:add, by:ME()}); })
      .then(function(r){ if (!r || !r.records) throw 0; RECSEQ++; seen(r); ST.records = r.records; persist(); paint(); }).catch(function(){ toast('시각·몸무게·사진은 저장하지 못했습니다. 「기록」에서 다시 남겨 주세요.'); });
  }
});
/* 지난 기록을 「보관」으로 옮기고 비움 → 다음에 섞이지 않음 */
function keepPast(){
  var s = ST.settings, H = ST.health, L = PRIV.recLabels || [], b = privDate(), p = [];
  if (s.stage === 'preg'){ if (s.nick) p.push('태명 ' + s.nick); if (dueDate()) p.push('예정일 ' + dueDate()); }
  if (b) p.push((L[0] || '기준일') + ' ' + b); if (H.tryFrom) p.push((L[1] || '가능일') + ' ' + H.tryFrom); privDues().forEach(function(x){ if (x.left > 0 && !x.done) p.push(x.t + ' ' + ymd(x.d) + '까지'); });
  if (p.length){ var from = s.stage === 'preg' && isD(s.lmp) ? s.lmp : b && b < T0 ? b : T0; ST.story.chapters = (ST.story.chapters || []).concat([{id:uid('ch-'), title:'지난 기록', from:from, to:T0, note:p.join(' · ')}]); }
  if (PRIV.recKey) H[PRIV.recKey] = ''; H.tryFrom = ''; H.recDone = false;
  privTodo().concat(TODO_PREG[0][1], TODO_BORN[0][1]).forEach(function(t){ delete (ST.prep.todo || {})[t[0]]; });
}
/* 「이번은 여기까지」 뒤 가족 캘린더의 앞으로 자동 기한 지우기. 실패하면 다음에 다시 */
var CALB = false;
function calClean(){ var t = +localStorage.getItem('bb-calclean'); if (DEMO || !t || t > Date.now() || CALB || LOGIN) return; CALB = true;
  api('calSync', {items:[], force:true}).then(function(r){ CALB = false; if (!r || r.ok === false) return; localStorage.removeItem('bb-calclean'); if (r.removed) toast('캘린더의 앞으로 기한도 정리했습니다.'); }).catch(function(){ CALB = false; }); }

var LASTSUB = {};
document.addEventListener('submit', function(e){
  var f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault();
  var v = {}; [].slice.call(f.elements).forEach(function(el){ if (el.name) v[el.name] = el.type === 'checkbox' ? el.checked : el.type === 'file' ? el.files : el.value.trim(); });
  if (!ST || LOGIN) return;
  var k = f.dataset.form, nowT = Date.now(); if (LASTSUB[k] && nowT - LASTSUB[k] < 700) return; LASTSUB[k] = nowT;      // 연달아 누름 방지
  tick();
  var T = ST.taste, by = ME(), n;
  if (k === 'start'){ if (!isD(v.d) || !addStart(v.d)) return; }
  else if (k === 'plen'){ ST.prep.plen = Math.min(10, Math.max(2, +v.v || 5)); ST.settings.cycle = Math.min(45, Math.max(21, +v.c || 28)); save('prep'); save('settings'); toast('저장했습니다'); }
  else if (k === 'health'){ n = num(v.val); if (n === null){ toast('수치는 숫자로 넣어 주세요. 혈압은 120/80처럼 적습니다.'); return; } ST.health.items = (ST.health.items || []).concat([{id:uid('h'), who:v.who, date:v.date, kind:v.kind, title:v.title, val: n, unit:v.unit, memo:v.memo, rec:false, by:by, at:Date.now()}]); save('health'); toast('기록함'); }
  else if (k === 'recovery'){ if (PRIV.recKey) ST.health[PRIV.recKey] = v.d0; ST.health.tryFrom = v.tryFrom; ST.health.recDone = v.recDone; save('health'); toast('저장했습니다'); }
  else if (k === 'coffee'){ T.coffee = (T.coffee || []).concat([{id:uid('c'), date:T0, who:v.who, bean:v.bean, cups: +v.cups || 1, decaf:v.decaf, mg: T.cupMg || 100}]); save('taste'); toast('한 잔 기록'); }
  else if (k === 'rest'){ T.rest = {from:v.from, wife:v.wife, husband:v.husband, note:v.note}; save('taste'); toast('저장했습니다'); }
  else if (k === 'food'){ T.foods = (T.foods || []).concat([{id:uid('f'), name:v.name, who:v.who, note:v.note, eats:[]}]); save('taste'); }
  else if (k === 'weekend'){
    if (!isD(v.date)){ toast('날짜를 넣어 주세요'); return; }
    T.weekend = (T.weekend || []).concat([{id:uid('w'), date:v.date, kind:v.kind, place:v.place, memo:'', by:by}]); save('taste');
    if (v.plan){ ST.events = (ST.events || []).concat([{id:uid('wk-'), title:(v.place || v.kind), date:v.date, time:'', type:'우리', who:'함께', memo:'', by:by, at:Date.now()}]); save('events'); }
  }
  else if (k === 'video'){ n = link(v.url); if (n === null){ toast('영상 주소를 확인해 주세요. 비워 두어도 됩니다.'); return; } T.videos = (T.videos || []).concat([{id:uid('v'), title:v.title, url:n, done:false}]); save('taste'); }
  else if (k === 'dream'){ T.dreams = (T.dreams || []).concat([{id:uid('d'), title:v.title, done:false}]); save('taste'); }
  else if (k === 'event'){ ST.events = (ST.events || []).concat([{id:uid('e'), title:v.title, date:v.date, time:v.time, type:v.type, who:v.who, memo:'', by:by, at:Date.now()}]); save('events'); toast('일정을 넣었습니다'); }
  else if (k === 'note'){ ST.note.items = (ST.note.items || []).concat([{id:uid('n'), from:by, text:v.text, at:Date.now()}]); save('note'); toast('한마디를 남겼습니다'); }
  else if (k === 'local'){ if (!/^(아내|남편)$/.test(v.me)){ toast('누구의 휴대폰인지 골라 주세요'); return; } localStorage.setItem('bb-me', v.me); localStorage.setItem('bb-theme', v.theme); theme(); toast('이 휴대폰 설정 저장'); }
  else if (k === 'settings'){ if (!saveDates(v)) return; toast('저장했습니다'); }
  else if (k === 'rec'){ saveRecord(v, f); return; }
  sent(f); render();
});

/* 기록 저장: 사진은 휴대폰에서 미리보기(1024px)·작은 그림(240px) 만들어 함께 보냄 */
function shrink(file, max){
  return new Promise(function(ok){
    if (!/^image\//.test(file.type)) return ok('');
    var im = new Image(); im.onload = function(){ var s = Math.min(1, max / Math.max(im.width, im.height)); var c = document.createElement('canvas'); c.width = Math.round(im.width*s); c.height = Math.round(im.height*s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', .82)); URL.revokeObjectURL(im.src); };
    im.onerror = function(){ ok(''); }; im.src = URL.createObjectURL(file);
  });
}
function b64(file){ return new Promise(function(ok, no){ var r = new FileReader(); r.onload = function(){ ok(r.result); }; r.onerror = function(){ no(new Error('file')); }; r.readAsDataURL(file); }); }
var RECBUSY = false, RECSEQ = 0;
function saveRecord(v, f){
  if (RECBUSY) return;
  var files = [].slice.call(v.files || []).slice(0, 10), btn = $('.btn', f), say = files.length ? '사진 올리는 중…' : '저장 중…';
  if (!v.text && !files.length && !(v.type === '수치' && v.value)){ toast('내용이나 사진을 넣어 주세요'); return; }
  RECBUSY = true; f._ed = true; f._id = f._id || uid('r');                         // 같은 번호로 다시 보내면 서버가 한 번만 저장
  btn.disabled = true; btn.textContent = say; setSync(say);
  var end = function(t){ RECBUSY = false; btn.disabled = false; btn.textContent = '저장'; idle(); toast(t); };
  packFiles(files)
    .then(function(add){ return api('recSave', {rec:{id:f._id, fresh:true, date:v.date, type: files.length && v.type === '메모' ? '사진' : v.type, text:v.text, value: v.type === '수치' ? v.value : ''}, keep:[], add:add, by:ME()}); })
    .then(function(r){
      if (!r || !r.records){ end('저장하지 못했습니다. 쓰신 내용은 그대로 있으니 다시 눌러 주세요.'); return; }
      RECSEQ++; seen(r); ST.records = r.records; persist(); sent(f); f._id = ''; end('기록 저장');
      if ($('#view form[data-form="rec"]') === f) f.reset(); render(); if (STALE) check();
    }).catch(function(e){ end(e && e.message === 'file' ? '사진을 읽지 못했습니다. 다시 골라 주세요.' : '연결이 끊겼습니다. 쓰신 내용은 그대로 있으니 다시 눌러 주세요.'); });
}

/* ---------- 로그인 ---------- */
function showLogin(msg){
  if (LOGIN && $('#view form[data-login]') && !msg) return;                            // 이미 떠 있으면 적던 PIN 유지
  keep(); LOGIN = true; setSync('로그인 필요');
  $('#view').innerHTML = '<section class="card login"><h2>가족 PIN</h2><p class="fine">숫자 6자리 · 이 휴대폰은 180일 동안 유지' + (Object.keys(DIRTY).length ? '<br>저장하지 못한 내용은 로그인하면 이어서 저장합니다.' : '') + '</p>' +
    '<form class="frm" data-login="1"><label class="w2">PIN<input name="pin" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" required></label><button class="btn">들어가기</button></form>' +
    (msg ? '<p class="err" role="alert">' + esc(msg) + '</p>' : '') + '</section>';
}
function showWho(){
  LOGIN = true; setSync('');
  $('#view').innerHTML = '<section class="card login"><h2>누구의 휴대폰인가요?</h2><p class="fine">기록과 한마디에 이 이름이 남습니다. 「더보기 → 설정」에서 바꿀 수 있습니다.</p><div class="acts"><button class="btn" data-act="who" data-id="아내">아내</button><button class="btn" data-act="who" data-id="남편">남편</button></div></section>';
}
document.addEventListener('submit', function(e){
  var f = e.target.closest('form[data-login]'); if (!f) return; e.preventDefault();
  var b = $('.btn', f); if (b.disabled) return; b.disabled = true; b.textContent = '확인 중…';
  api('login', {pin: f.pin.value}).then(function(r){
    if (!r || !r.ok || !r.token){ showLogin(r && r.message || '들어가지 못했습니다. 다시 눌러 주세요.'); return; }
    localStorage.setItem('bb-token', r.token); LOGIN = false;
    if (ST){ if (ME()) render(); else showWho(); retryAll(); load().catch(offline); }
    else { $('#view').innerHTML = '<section class="card login"><p>불러오는 중…</p></section>'; boot(); }
  }).catch(function(){ showLogin('연결이 끊겼습니다. 신호를 확인하고 다시 눌러 주세요.'); });
}, true);

/* ---------- 예시 자료 (저장 창구 연결 전) ---------- */
var DEMO_ST = null;
function demoApi(fn, a){
  var t = function(n){ return ymd(add(TODAY, n)); };
  if (!DEMO_ST) DEMO_ST = {ok:true, rev:1, settings:{stage:'prep', cycle:29, due:'', birth:'', nick:'', lmp:'', dueOn:false, dueFix:''},
    prep:{starts:[t(-66), t(-37), t(-8)], plen:5, todo:{p6:true,p8:true}},
    events:[{id:'e1', title:'산부인과 추적 진료', date:t(2), time:'10:30', type:'병원', who:'아내'},{id:'e2', title:'예비 신혼부부 건강검진', date:t(9), time:'', type:'병원', who:'함께'}],
    note:{items:[{id:'n1', from:'아내', text:'오늘 저녁 탕수육 어때?', at:Date.now()-3600e3}]},
    taste:{coffee:[{id:'c1', date:t(0), who:'남편', bean:'에티오피아 핸드드립', cups:1, decaf:false, mg:100}], foods:[{id:'f1', name:'탕수육', who:'둘 다', note:'부먹', eats:[t(-5)]}], weekend:[], videos:[], dreams:[{id:'d1', title:'뉴욕 맨해튼 산책', done:false}], rest:{from:t(-11), wife:true, husband:true}, car:{}, cupMg:100},
    health:{items:[], tryFrom:'', recDone:false}, story:{chapters:[]}, records:[]};
  if (fn === 'state' || fn === 'hello') return clone(DEMO_ST);
  if (fn === 'rev') return {ok:true, rev:DEMO_ST.rev};
  if (fn === 'put'){ DEMO_ST[a.key] = clone(a.value); DEMO_ST.rev++; return {ok:true, rev:DEMO_ST.rev}; }
  if (fn === 'recSave'){ DEMO_ST.records.push({id:uid('r'), date:a.rec.date, type:a.rec.type, text:a.rec.text, photos:[], by:a.by, at:Date.now()}); return {ok:true, records:clone(DEMO_ST.records)}; }
  if (fn === 'recDel'){ DEMO_ST.records = DEMO_ST.records.filter(function(r){ return r.id !== a.id; }); return {ok:true, records:clone(DEMO_ST.records)}; }
  return {ok:true, imgs:{}};
}

/* ---------- 시작 ---------- */
function theme(){
  var pref = localStorage.getItem('bb-theme') || 'auto';
  var night = pref === 'night' || pref === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches;
  if (/[?&]night=1/.test(location.search)) night = true;
  document.documentElement.dataset.theme = night ? 'night' : 'paper';
  var m = $('meta[name="theme-color"]'); if (m) m.content = night ? '#1D1A17' : '#F5EFE4';
}
theme();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', theme);
var q = location.search.match(/[?&]view=(\w+)(?::(\w+))?/); if (q && VIEWS[q[1]]){ VIEW = q[1]; if (q[2]) SUB[q[1]] = q[2]; }
if (!q && history.state && VIEWS[history.state.v]){ VIEW = history.state.v; if (history.state.s) SUB[VIEW] = history.state.s; }
history.replaceState({v:VIEW, s:SUB[VIEW] || '', h:(history.state || {}).h}, '');
if (DEMO) load(); else if (!localStorage.getItem('bb-token')) showLogin();
else if (restore()){                                  // 보관한 자료를 먼저 보이고 새 자료는 뒤에서 받음
  if (ME()) render(); else showWho();
  setSync('확인 중…'); retryAll(); load().catch(offline);
} else boot();
if ('serviceWorker' in navigator && location.protocol === 'https:' || /[?&]sw=1/.test(location.search)){
  var had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', function(){ if (had){ var u = $('#upbar'); u.hidden = false; u.innerHTML = '<span>새 화면이 있습니다</span><button class="btn sm" data-act="reload">바꾸기</button>'; } had = true; });
  navigator.serviceWorker.register('sw.js').then(function(r){ SWREG = {r:r, at:Date.now()}; }).catch(function(){});
}
})();
