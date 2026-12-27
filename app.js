/* 쀼베이비 새 원본 12판 — 화면 코드 (깃허브 주소 · 저장 = 가족 Apps Script 창구 doPost) */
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
var SYNC_KEYS = ['settings','events','prep','health','story','taste','note','plan'];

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
  try { localStorage.setItem('bb-cache', JSON.stringify({at:AT, st:ST, dirty:d, priv:PRIV, g:GC})); } catch (e) { try { localStorage.removeItem('bb-img'); } catch (x) {} }
}
function persistImg(){
  if (DEMO || NOKEEP) return; var o = {}, n = 0;
  (ST.records || []).slice().sort(function(a,b){ return a.date < b.date ? 1 : -1; }).forEach(function(r){ (r.photos || []).forEach(function(p){ if (p.t && IMG[p.t] && n < 60){ o[p.t] = IMG[p.t]; n++; } }); });
  try { localStorage.setItem('bb-img', JSON.stringify(o)); } catch (e) {}
}
function wipe(){ clearTimeout(KEEP_T); ['bb-cache','bb-img'].forEach(function(k){ localStorage.removeItem(k); }); }
function restore(){
  var c; try { c = JSON.parse(localStorage.getItem('bb-cache')); } catch (e) {} if (!c || !c.st) return false;
  ST = c.st; AT = c.at || 0; PRIV = c.priv || {}; if (c.g && c.g.items) GC = c.g;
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
  ST.taste = ST.taste || {}; ['coffee','foods','weekend','videos','dreams','wish','skip'].forEach(function(k){ ST.taste[k] = ST.taste[k] || []; });
  ST.taste.rest = ST.taste.rest || {}; ST.taste.car = ST.taste.car || {};
  ST.note = ST.note || {items:[]}; ST.health = ST.health || {items:[]}; ST.story = ST.story || {chapters:[]};
  ST.plan = ST.plan || {}; ST.plan.tel = ST.plan.tel || {}; ST.plan.lv = ST.plan.lv || {}; ST.plan.visits = ST.plan.visits || [];
  var u = ST.plan.our = ST.plan.our || {}; u.d = u.d || {}; u.meds = u.meds || [];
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
    gcMain(); if (!DEMO && !PRIVOK) api('content').then(function(r){ if (r && r.content){ PRIVOK = true; var same = JSON.stringify(PRIV) === JSON.stringify(r.content); PRIV = r.content; persist(); if (!same) paint(); } }).catch(function(){});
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
    $('#view').innerHTML = '<section class="card login">' + (CFG.art && CFG.art.empty && CFG.art.empty.night ? '<img class="nightimg" alt="" src="' + CFG.art.empty.night + '">' : '') + '<h2>아직 연결하지 못했습니다</h2><p>신호가 돌아오면 자동으로 다시 연결합니다.</p><button class="btn" data-act="boot">지금 다시 시도</button></section>';
    BOOT_T = setTimeout(boot, [5000, 10000, 30000][Math.min(2, BOOT_N++)]);
  });
}
function check(){
  if (document.hidden || LOGIN) return;
  if (!ST){ if (!DEMO) boot(); return; }
  if (tick()) paint();
  if (DEMO) return;
  calClean(); calAuto(); gcMain(); if (SWREG && Date.now() - SWREG.at > 600000){ SWREG.at = Date.now(); SWREG.r.update().catch(function(){}); }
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
  ['p10','부부','생활습관 점검','절주·적정 체중·규칙적 운동 · 「준비 → 생활」에서 기록'],
  ['p11','부부','복용 중인 약·영양제 점검','의사·약사와 임신 준비 중 복용 가능 여부 확인'],
  ['p12','부부','치과 검진·치료 미리 받기','임신 중 치료 부담 줄이기']]],
 ['필요할 때', [
  ['p13','부부','난임 진단 시 난임부부 시술비 지원','체외수정 20회·인공수정 5회 · 보건소·정부24'],
  ['p14','아내','난임치료휴가','연 6일 · 최초 4일 유급(2026-11-27부터) · 급여 지원은 중소기업 등 · 고용24'],
  ['p15','부부','화성시 한방 난임치료','3개월 한약 · 180만원 한도 · 양방 지원과 6개월 중복 불가']]]];
/* 단계별 할 일 · 번호는 저장 키라 바꾸지 않음 (p1~p5 가족 저장 창구, p6~p15 준비, p21~ 임신 확인 뒤, p31~ 만난 뒤) */
/* [번호, 누가, 할 일, 설명, 시작, 끝] · 임신 중은 주수, 만난 뒤는 태어난 날부터 센 날수. 근거: 질병관리청 국가건강정보포털 · 화성시 임신·출산 지원 (2026-12-26 확인) */
var TODO_PREG = [['임신 중 할 일', [
  ['p21','부부','첫 진료 예약','예약한 날은 「일정」에 넣기',4,8],
  ['p24','아내','먹는 약·영양제 확인','계속 먹어도 되는지 의사·약사에게 묻기',4,8],
  ['p22','아내','임신확인서 받고 국민행복카드 신청','진료비 바우처 100만원 · 병원 확인 뒤 신청',5,12],
  ['p23','아내','보건소 엽산제 · 기초 검사','엽산제 11주 6일까지 · 기초 검사 6주~12주 전 · 동탄구보건소',5,11],
  ['p25','부부','회사에 알릴 때 정하기','근로시간 단축은 12주 안과 32주 뒤 · 하루 2시간',4,11],
  ['p50','아내','독감 예방접종','무료 · 9월~이듬해 4월 · 주수와 관계없이',4,40,'flu'],
  ['p27','부부','첫 태아 검사 날짜 잡기','목덜미투명대 검사 11~14주 · 종류는 의사와 상의',10,13],
  ['p26','부부','태아 검사비 지원은 결제 전에 확인','본인부담 최대 10만원 · 국민행복카드와 함께 받을 수 없음 · 검사 뒤 6개월 안',11,18],
  ['p41','부부','산후조리원 정하기','조산·수술 때 날짜 변경과 환불 조건을 계약서에서 확인',12,24],
  ['p28','아내','보건소 철분제 받기','16주부터',16,20],
  ['p29','부부','정밀 초음파 예약','20~22주',18,22],
  ['p42','부부','휴가·휴직 날짜 정하기','「휴직」에서 날짜 계산',20,30],
  ['p30','아내','임신당뇨병 검사','24~28주',24,28],
  ['p43','아내','백일해 예방접종','27~36주 · 임신할 때마다',27,36],
  ['p44','남편','카시트 준비','퇴원하는 날부터 필요',30,36],
  ['p45','아내','근로시간 단축 다시 신청','32주부터',31,36],
  ['p46','부부','출산 가방 싸기','병원용과 조리원용 따로',32,36],
  ['p47','남편','배우자 휴가 시작할 날 정하기','예정일 50일 전부터 쓸 수 있음 · 20일 유급',32.86,38],
  ['p48','아내','보건소 막달 검사','34주부터 · 동탄구보건소',34,37],
  ['p49','부부','방문형 산후관리 신청','예정일 40일 전부터 · 기준중위소득 150% 이하 대상',34.29,40],
  ['p51','남편','병원 가는 길과 전화번호 확인','「병원 전화」에 번호 넣기',35,41]]]];
var TODO_BORN = [['만난 뒤 할 일', [
  ['p31','남편','출생신고','태어난 날부터 1개월 안',0,28],
  ['p36','부부','BCG 예방접종','생후 4주 안',0,28],
  ['p35','부부','예방접종 일정 확인','질병관리청 예방접종도우미',0,30],
  ['p34','부부','첫 영유아 건강검진','생후 14~35일',14,35],
  ['p37','부부','B형간염 2차 예방접종','생후 1개월',28,45],
  ['p32','부부','출산·양육 지원 한 번에 신청','출생신고와 함께 · 화성시 출산지원금도 · 주민센터·정부24',0,60],
  ['p56','부부','똑바로 눕혀 재우기','아기 침대에 베개·인형 두지 않기',0,60],
  ['p38','부부','2개월 예방접종','종류는 예방접종도우미에서 확인',56,75],
  ['p33','남편','배우자 휴가','20일 유급 · 태어난 날부터 120일 안',0,120],
  ['p39','부부','4개월 예방접종','종류는 예방접종도우미에서 확인',118,140],
  ['p40','부부','두 번째 영유아 건강검진','생후 4~6개월',122,182],
  ['p52','부부','이유식 시작 준비','시작할 때는 진료 때 묻기 · 아기마다 다름',125,185],
  ['p53','부부','6개월 예방접종','종류는 예방접종도우미에서 확인',182,205],
  ['p54','부부','세 번째 영유아 건강검진','생후 9~12개월',270,365],
  ['p55','부부','12~15개월 예방접종','종류는 예방접종도우미에서 확인',365,455]]]];
var SWREG = null, STAGES = {prep:'임신 준비', preg:'임신 중', born:'출산 후', rest:'쉬어 가기'};
function stage(){ var s = ST.settings; return s.stage === 'rest' ? 'rest' : s.stage === 'preg' ? (s.birth ? 'born' : 'preg') : 'prep'; }
function todoSet(){ var g = stage(); var x = (PRIV.coTodo || {})[g] || [], j = function(b){ return [[b[0][0], b[0][1].concat(x)]]; }; return g === 'preg' ? j(TODO_PREG) : g === 'born' ? j(TODO_BORN) : g === 'rest' ? [] : our() ? [[our().name, our().todo]].concat(TODO.map(function(b){ return [b[0], b[1].filter(function(t){ return our().hide.indexOf(t[0]) < 0; })]; })) : TODO; }
function todoFlat(){ return [].concat.apply([], todoSet().map(function(g){ return g[1]; })); }
/* 할 일 하나의 시작일·끝날. 날짜를 모르면 null */
function span(t){
  if (t[4] === undefined) return null;
  var b = stage() === 'born', o = b ? pd(ST.settings.birth) : dueDate() ? add(pd(dueDate()), -280) : null; if (!o) return null;
  return b ? {s:add(o, t[4]), e:add(o, t[5])} : {s:add(o, Math.round(t[4] * 7)), e:add(o, t[5] * 7 + 6)};
}
function flu(d){ var m = d.getMonth() + 1; return m >= 10 || m <= 4 || m === 9 && d.getDate() >= 21; }
/* 지금 할 때인 것 · 끝나는 날이 가까운 순서 */
function todoNow(){
  var g = stage(), done = ST.prep.todo || {}, l = todoFlat().filter(function(t){ return !done[t[0]]; });
  if (our()) return l.filter(function(t){ return !(our().from[t[0]] > T0); });
  if (g !== 'preg' && g !== 'born') return l;
  if (g === 'preg' && !dueDate()) return l.slice(0, 5);
  return l.filter(function(t){ var x = span(t); return x.s <= TODAY && TODAY <= x.e && (t[6] !== 'flu' || flu(TODAY)); }).sort(function(a, b){ return span(a).e - span(b).e; });
}
/* 가족 캘린더에 넣을 기한: s = 시작하는 날, e = 끝나기 일주일 전 */
var CALS = {p23:'e', p26:'s', p29:'s', p30:'s', p43:'s', p45:'s', p47:'s', p48:'s', p49:'s', p31:'e', p32:'e', p33:'e', p34:'s', p36:'e', p37:'s', p38:'s', p39:'s', p40:'s', p53:'s', p54:'s', p55:'s', p57:'s'};
function calItems(){
  var g = stage(), done = ST.prep.todo || {}, o = [], lv = leaveDates(); if (g !== 'preg' && g !== 'born' || !dueDate() && !ST.settings.birth) return o;
  todoFlat().forEach(function(t){ var k = CALS[t[0]], x = k && !done[t[0]] && span(t); if (!x) return; var d = ymd(k === 's' ? x.s : add(x.e, -7)); if (d >= T0) o.push({key:'auto:' + t[0], title:'[할 일] ' + t[2] + (k === 's' ? '' : ' · ' + md(x.e) + '까지'), date:d, desc:t[3], remind:true}); });
  if (g === 'preg' && dueDate() >= T0) o.push({key:'auto:due', title:'출산 예정일', date:dueDate(), desc:'', remind:false});
  if (lv.ask && ymd(lv.ask) >= T0) o.push({key:'auto:lv', title:'[할 일] 육아휴직 신청 마감', date:ymd(lv.ask), desc:'시작 30일 전', remind:true});
  return o;
}
var PRIV = {};   // 로그인 뒤 가족 저장 창구에서 받는 내용(공개 저장소에 올리지 않음)
/* ---------- 우리 준비 ---------- 병원 일정에 맞춘 단계 화면. 문구는 모두 로그인 뒤 받음(PRIV.our), 날짜·약 시간은 가족 시트(plan.our) */
function our(){ return ST && stage() === 'prep' && PRIV.our && !ST.plan.our.off ? PRIV.our : null; }
/* 지금 단계: 날짜가 온(또는 lead 일 앞으로 다가온) 마지막 단계 */
function ourStep(){ var o = our(), d = ST.plan.our.d, r = o.steps[0]; o.steps.forEach(function(x){ if (isD(d[x.k]) && diff(pd(d[x.k]), TODAY) <= x.lead) r = x; }); return r; }
function medsNow(){ return ST.plan.our.meds.filter(function(m){ return m.from <= T0 && m.to >= T0; }).sort(function(a, b){ return a.time < b.time ? -1 : 1; }); }
function medLine(){ var l = medsNow(); return l.length ? '<p class="med"><span>오늘 약 시간</span><b>' + l.map(function(m){ return esc(m.time); }).filter(function(t, i, a){ return a.indexOf(t) === i; }).join(' · ') + '</b></p>' : ''; }
/* 약 시간은 열흘 치만 캘린더에 넣고 날마다 이어서 채움. 약 이름은 보내지 않음 */
function medItems(){
  var o = [], g = stage(); if (!our() && g !== 'preg') return o;
  for (var i = 0; i < 10; i++){ var d = ymd(add(TODAY, i)); ST.plan.our.meds.forEach(function(m){ if (m.from <= d && d <= m.to && o.length < 40) o.push({key:'auto:med:' + m.id + ':' + d, title:'약 시간', date:d, time:m.time, desc:'', remind:true}); }); }
  return o;
}
function bul(a){ return '<ul class="list sign">' + a.map(function(x){ return '<li><div class="t">' + esc(x) + '</div></li>'; }).join('') + '</ul>'; }
function stepBody(x){ return bul(x['do']) + (x.him ? '<p class="him"><span class="who">남편</span>' + esc(x.him) + '</p>' : '') + (x.more ? '<p class="fine">' + esc(x.more) + '</p>' : ''); }
function stepDay(x){ var d = ST.plan.our.d[x.k]; return isD(d) ? mdw(d) : ''; }
function ourHome(){
  var o = our(), x = ourStep(), ev = (ST.events || []).filter(function(e){ return e.type === '병원' && e.date >= T0; }).sort(byTime)[0];
  return card(o.name, '<p class="now">' + esc(x.t) + '</p>' + (x.quiet ? '<p class="fine">오늘은 천천히 지내셔도 됩니다.</p>' : '') + bul(x['do']) + medLine() + (ev && !x.quiet ? '<p class="med"><span>다음 병원 약속</span><b>' + mdw(ev.date) + (ev.time ? ' ' + esc(ev.time) : '') + '</b></p>' : '') +
    '<div class="acts"><button class="btn" data-go="prep:our">자세히</button><button class="btn ghost" data-go="prep:call">병원에 연락할 때</button></div>', x.quiet ? '' : md(TODAY) + ' ' + WD[TODAY.getDay()] + '요일');
}
function vOur(){
  var o = our(), u = ST.plan.our, x = ourStep(), any = o.steps.some(function(s){ return u.d[s.k]; });
  return (u.memo ? card('우리 병원 안내', '<p class="memo">' + esc(u.memo) + '</p>') : '') +
    card('지금 · ' + x.t, stepBody(x) + '<button class="btn ghost wide" data-go="prep:call">병원에 연락할 때</button>', stepDay(x)) + medCard() +
    card('병원에서 들은 날짜', '<form class="frm" data-form="our">' + o.steps.filter(function(s){ return s.f; }).map(function(s){ return '<label>' + esc(s.f) + '<input type="date" name="' + s.k + '" value="' + esc(u.d[s.k]) + '"></label>'; }).join('') +
      '<label class="w2">우리 병원 안내<textarea name="memo" rows="3" maxlength="1000" placeholder="병원에서 다르게 안내한 것이 있으면 적어 두세요. 맨 위에 보입니다.">' + esc(u.memo) + '</textarea></label><label class="ck w2"><input type="checkbox" name="cal" checked> 가족 캘린더에 「병원 약속」으로 넣기</label><button class="btn">저장</button></form><p class="fine">아는 날짜만 넣으면 됩니다. 날짜가 가까워지면 그 단계 안내로 바뀝니다.</p>') +
    o.steps.filter(function(s){ return s !== x; }).map(function(s){ return '<details class="card"><summary>' + esc(s.t) + (stepDay(s) ? ' · ' + stepDay(s) : '') + '</summary>' + stepBody(s) + '</details>'; }).join('') +
    '<p class="fine">병원 안내가 이 화면보다 먼저입니다. 앱은 상태를 판단하지 않습니다.<br>근거: <a href="' + esc(o.src) + '" target="_blank" rel="noopener">' + esc(o.srcName) + '</a> (' + esc(o.srcDate) + ' 확인)</p>' +
    '<button class="btn ghost wide" data-act="stage" data-id="preg">임신을 확인했어요</button>' + (any ? '<button class="btn ghost wide" data-act="ouragain">다음 회차 준비하기</button>' : '') + '<button class="lnk" data-act="stage" data-id="rest">이번에는 쉬기</button>';
}
function medCard(){
  var l = ST.plan.our.meds.slice().sort(function(a, b){ return a.time < b.time ? -1 : 1; });
  return card('약 시간', (l.length ? '<ul class="list">' + l.map(function(m){ return '<li><div class="t"><div><b class="tm">' + esc(m.time) + '</b> <small>' + md(pd(m.from)) + '~' + md(pd(m.to)) + (m.to < T0 ? ' · 끝남' : '') + '</small></div>' + (m.name ? '<details class="nm"><summary>약 이름 보기</summary>' + esc(m.name) + '</details>' : '') + '</div>' + delBtn('meddel', m.id, m.time + ' 약 시간') + '</li>'; }).join('') + '</ul>' : '') +
    '<details' + (l.length ? '' : ' open') + '><summary>약 시간 넣기</summary><form class="frm" data-form="med"><label>시간<input type="time" name="time" required></label><label>약 이름(선택)<input name="name" maxlength="40"></label><label>시작일<input type="date" name="from" value="' + T0 + '" required></label><label>마지막 날<input type="date" name="to" value="' + ymd(add(TODAY, 9)) + '" required></label><button class="btn">추가</button></form></details>' +
    '<p class="fine">가족 캘린더에 「약 시간」으로만 들어가 두 휴대폰에 알립니다. 약 이름은 이 화면에서만 보입니다. 날짜와 양은 병원 안내대로 해 주세요.</p>');
}
/* 단계를 비움. all = 약 시간까지 */
function ourClear(all){
  var o = PRIV.our || {}, u = ST.plan.our; u.d = {}; if (all) u.meds = [];
  (o.again || []).forEach(function(k){ delete (ST.prep.todo || {})[k]; }); ST.events = (ST.events || []).filter(function(e){ return !(/^our-[c-e]$/.test(e.id) && e.date >= T0); });
  ST.events.forEach(function(e){ if (/^our-[c-e]$/.test(e.id)) e.id = uid('e'); });
}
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
  var H = ST.health || {}, hold = stage() === 'rest' || !!our() || !!(H.tryFrom && H.tryFrom > T0) || !!(privDate() && !H.recDone && !H.tryFrom);   // 가능일 전에는 가임기·배란 표시 없음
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
    h += '<i role="img" class="' + c + (i === 0 ? ' today' : '') + '" aria-label="' + md(d) + (i ? '' : ' 오늘') + (c ? ', ' + {per:'생리 예정', fer:'가임기', ov:'배란 예정'}[c] : '') + '">' + d.getDate() + '</i>';
  }
  return '<div class="strip" role="group" aria-label="앞으로 ' + n + '일">' + h + '</div>' +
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
function delBtn(act, id, name){ return '<button class="x" data-act="' + act + '" data-id="' + esc(id) + '" aria-label="' + esc(name ? String(name).slice(0, 30) + ' ' : '') + '삭제">✕</button>'; }
function shown(e){ return evLi(e, false); }
function ed(k, id, inner, act){ return '<div class="t ed" role="button" tabindex="0" data-act="' + (act || 'edit') + '" data-k="' + k + '" data-id="' + esc(id) + '">' + inner + '</div>'; }
var SKIN = 'paper', SKINS = {
  paper:{n:'종이', w:'그림책 종이와 올리브', bg:['#F5EFE4','#1D1A17']},
  drip:{n:'핸드드립', w:'창가 카페의 주문서', bg:['#E8D9C8','#1C120D'], am:'주문하신 오늘입니다', pm:'오늘도 잘 내렸습니다'},
  nyc:{n:'맨해튼의 밤', w:'도시 옥상과 역 표지판', bg:['#E3E8F1','#0D1426'], am:'이번 역은 ○요일입니다', pm:'오늘 운행을 마칩니다'},
  lake:{n:'호수의 아침', w:'물안개 낀 호숫가', bg:['#D9EAEC','#0B1C20'], am:'물결이 잔잔합니다', pm:'오늘도 잘 지나갔습니다'},
  court:{n:'윔블던', w:'잔디 코트와 점수판', bg:['#DFEBD3','#0E1B10'], am:'오늘은 서브 하나만', pm:'경기 종료, 수고하셨습니다'},
  peak:{n:'산 정상', w:'능선과 구름', bg:['#E6E9EE','#11171E'], am:'오늘도 한 걸음씩', pm:'무사히 내려왔습니다'},
  bar:{n:'버번 바', w:'호박색 조명 아래', bg:['#E9DEC6','#160F0A'], am:'오늘의 자리 준비했습니다', pm:'오늘 영업을 마칩니다'},
  drive:{n:'드라이브', w:'해안 도로와 표지판', bg:['#DCEBF3','#0C151B'], am:'출발하겠습니다', pm:'집에 도착했습니다'},
  spa:{n:'온천', w:'김이 오르는 노천탕', bg:['#E7E4EE','#14121F'], am:'물 온도 좋습니다', pm:'오늘도 푹 쉬십시오'},
  durian:{n:'두리안 정원', w:'두리가 자라는 과수원', bg:['#F3EDC2','#14170A'], am:'오늘도 잘 익어 갑니다', pm:'나무도 쉬는 시간입니다'}};
var LIM = {};
function moreBtn(k, total, def){ var n = LIM[k] || def; return total > n ? '<button class="btn ghost wide" data-act="morelist" data-id="' + k + '" data-n="' + (n + def) + '">이전 기록 더 보기 (' + (total - n) + '건)</button>' : ''; }

/* ---------- 배우자 소식 ---------- 마지막으로 그 화면을 본 뒤 상대가 넣은 것 */
function seenMap(){ var m = {}; try { m = JSON.parse(localStorage.getItem('bb-seen')) || {}; } catch (e) {} var c = false; ['note','cal','rec','health'].forEach(function(k){ if (!m[k]){ m[k] = Date.now(); c = true; } }); if (c) localStorage.setItem('bb-seen', JSON.stringify(m)); return m; }
function markSeen(k){ var m = seenMap(); m[k] = Date.now(); localStorage.setItem('bb-seen', JSON.stringify(m)); }
function news(){
  if (!ME() || DEMO) return []; var m = seenMap(), o = OTHER(), f = function(a, k, by){ return (a || []).filter(function(x){ return x[by] === o && x.at > m[k]; }).length; };
  return [{k:'note', v:'taste', go:'taste', t:'한마디', n:f(ST.note.items, 'note', 'from')}, {k:'cal', v:'cal', go:'cal', t:'일정', n:f(ST.events, 'cal', 'by')}, {k:'rec', v:'rec', go:'rec', t:'기록', n:f(ST.records, 'rec', 'by')}, {k:'health', v:'prep', go:'prep:health', t:'건강 기록', n:f(ST.health.items, 'health', 'by')}].filter(function(x){ return x.n; });
}

/* ---------- 홈 ---------- */
function newsHtml(){ var w = news(); return w.length ? '<button class="butler news" data-go="' + w[0].go + '"><span class="face"><img alt="" src="' + duckImg('기쁨').replace('.webp', '-face.webp') + '"></span><span><b>' + OTHER() + '의 새 소식</b><br>' + w.map(function(x){ return x.t + ' ' + x.n + '건'; }).join(' · ') + '이 있습니다.</span></button>' : ''; }
/* 업데이트 리포트: 새 판을 처음 열면 홈에 한 줄, 내용은 「더보기 → 앱 정보」. 자료는 PRIV.log(맨 위가 최신) */
function logKey(){ var x = (PRIV.log || [])[0]; return x ? x[0] + '/' + x[1] : ''; }
function logNews(){ var k = logKey(); if (!k || DEMO || stage() === 'rest' || localStorage.getItem('bb-log') === k || PRIV.log[0][0] !== CFG.ver) return ''; return '<button class="butler news" data-go="more:info"><span class="face"><img alt="" src="' + duckImg('기본').replace('.webp', '-face.webp') + '"></span><span><b>' + esc(PRIV.log[0][0]) + '판으로 바뀌었습니다</b><br>' + esc(PRIV.log[0][4]) + ' · 업데이트 리포트 보기</span></button>'; }
function logHtml(){
  var l = PRIV.log || [], one = function(x){ var g = [['a','추가'],['c','변경'],['f','수정']].filter(function(k){ return (x[5][k[0]] || []).length; }), li = function(a){ return '<ul>' + a.map(function(t){ return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>'; };
    return '<p class="fine">' + mdw(x[3]) + ' · 화면 ' + esc(x[0]) + ' · 서버 ' + esc(x[1]) + ' · 배포 ' + esc(x[2]) + '</p>' + g.map(function(k){ return '<h3><span class="tag ' + k[0] + '">' + k[1] + '</span></h3>' + li(x[5][k[0]]); }).join('') + '<h3><span class="tag">시험</span></h3><p>' + esc(x[6]) + '</p>' + (x[7].length ? '<h3><span class="tag">남은 확인</span></h3>' + li(x[7]) : ''); };
  if (!l.length) return ''; return card('업데이트 리포트', '<div class="log"><p class="now">' + esc(l[0][0]) + ' · ' + esc(l[0][4]) + '</p>' + one(l[0]) + l.slice(1).map(function(x){ return '<details><summary>' + esc(x[0]) + ' · ' + esc(x[4]) + '</summary>' + one(x) + '</details>'; }).join('') + '</div><p class="fine"><a href="https://github.com/sangbae-jung/bbue-baby/commits/main" target="_blank" rel="noopener">화면 코드 변경 이력(깃허브)</a></p>', l.length + '판');
}
/* 상대의 부탁: 덕봇이 전달만 함. 재촉·횟수 표시 없음 */
function asks(){ return (ST.note.items || []).filter(function(x){ return x.ask && !x.ans && ME() && x.from === OTHER(); }); }
function askHtml(){
  var l = asks(); return l.length ? '<div class="butler ask"><div class="face"><img alt="" src="' + duckImg('기본').replace('.webp', '-face.webp') + '"></div><div class="t"><p><b>' + OTHER() + '의 부탁을 전합니다</b></p>' + l.slice(0, 3).map(function(x){
    return '<p class="q">「' + esc(x.text) + '」</p><div class="acts"><button class="btn sm" data-act="ans" data-id="' + esc(x.id) + '" data-n="yes">할게요</button><button class="btn sm" data-act="ans" data-id="' + esc(x.id) + '" data-n="no">오늘은 어려워요</button></div>'; }).join('') + '</div></div>' : '';
}
/* 덕봇의 보고: 저녁 6시 전에는 오늘, 뒤에는 내일. 할 일은 하나만 권하고 「내일 다시」면 그날은 조용히(bb-duck, 휴대폰별) */
function duckOff(){ var x = {}; try { x = JSON.parse(localStorage.getItem('bb-duck')) || {}; } catch (e) {} return x.d === T0 ? x.off : []; }
function duckHush(k){ localStorage.setItem('bb-duck', JSON.stringify({d:T0, off:duckOff().concat([k])})); }
function report(c){
  var am = new Date().getHours() < 18, h0 = new Date().getHours(), off = duckOff(), tm = ymd(add(TODAY, 1)), sk = SKINS[SKIN], sc = scene(), l = [], acts = '', one = '', mood = am ? '기본' : '졸림';
  var at = function(e){ return (e.date === T0 ? '오늘' : e.date === tm ? '내일' : mdw(e.date)) + ' ' + (e.time ? clock(e.time) + ', ' : '') + e.title; };
  var a = c.evs.filter(function(e){ return e.date === T0; }), b = c.evs.filter(function(e){ return e.date === tm; }), next = am ? (a.length ? a : c.evs.slice(0, 1)) : b;
  var head = c.birthday ? '어서 오십시오' + (ST.settings.nick ? ', ' + ST.settings.nick + '님' : '') : c.quiet ? '집안일은 제가 거들겠습니다' : sk.am ? (am ? sk.am.replace('○', WD[TODAY.getDay()]) : sk.pm) : '덕봇의 ' + (h0 < 12 ? '아침' : am ? '오늘' : '저녁') + ' 보고';
  next.slice(0, 2).forEach(function(e){ l.push(at(e)); }); if (!am && !b.length) l.push('내일은 정해 둔 일정이 없습니다');
  if (c.birthday) l = ['오늘은 할 일을 내어 드리지 않겠습니다'], mood = '기쁨';
  else if (c.quiet) l.push('두 분은 편히 쉬십시오');
  else {
    var w = wx(am ? 0 : 1); if (w) l.push((am ? '' : '내일 ') + w + (/비|눈/.test(w) ? ' · 우산을 챙기십시오' : '')); if (c.fer && am) l.push('가임기입니다. 두 분 편한 대로 보내시면 됩니다');
    var rn = am ? 0 : (ST.records || []).filter(function(r){ return r.date === T0; }).length; if (rn) l.push('오늘 남긴 기록 ' + rn + '건');
    if (c.soon[0]) l.push(c.soon[0].t + ' · ' + (c.soon[0].left ? c.soon[0].left + '일 남음' : '오늘까지'));
  }
  var n = asks().length; if (n) l.push(OTHER() + '의 부탁 ' + n + '가지를 받아 두었습니다');
  var v = c.birthday ? null : c.evs.filter(function(e){ return e.type === '병원' && !e.g && (e.date === tm || am && e.date === T0) && off.indexOf('v:' + e.id) < 0; })[0], t = c.left.filter(function(x){ return off.indexOf(x[0]) < 0; })[0];
  if (v){ mood = '놀람'; one = '<small>' + (v.date === T0 ? '오늘' : '내일') + ' 병원에 가실 때</small><b>신분증과 받은 서류</b><span>' + (askLines(v.id) ? '물어볼 것 ' + askLines(v.id) + '가지를 적어 두셨습니다' : '물어볼 것을 적어 두시면 좋습니다') + '</span>';
    acts = '<button class="btn" data-act="visit" data-k="events" data-id="' + esc(v.id) + '">물어볼 것 ' + (askLines(v.id) ? '보기' : '적기') + '</button><button class="btn sm" data-act="hush" data-id="v:' + esc(v.id) + '">챙겼어요</button>'; }
  else if (am && !c.birthday && !c.quiet && t && off.indexOf('one') < 0){ var tel = our() && (our().tel || {})[t[0]];
    one = '<small>' + (c.wk ? '이번 주' : '오늘') + '은 이것 하나</small><b>' + esc(t[2]) + '</b>';
    acts = (tel ? '<a class="btn" href="tel:' + esc(tel) + '">전화 걸기</a>' : '') + '<button class="btn' + (tel ? ' sm' : '') + '" data-act="todo" data-id="' + t[0] + '">했어요</button><button class="btn sm" data-act="hush" data-id="one">내일 다시</button>'; }
  else if (!am && !c.birthday) acts = '<button class="btn sm" data-go="taste">한마디 남기기</button>' + (b.length ? '<button class="btn sm" data-go="cal">내일 일정 보기</button>' : '');
  if (!l.length) l.push(one ? '정해 둔 일정이 없는 날입니다' : '오늘은 챙길 일이 없습니다. 편히 쉬십시오');
  if (c.wk && one) one = one.replace('이번 주은', '이번 주는');
  var img = duckImg(mood), body = '<ul>' + l.slice(sc ? 1 : 0, 5).map(function(x){ return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' + (one ? '<div class="one">' + one + '</div>' : '') + (acts ? '<div class="acts">' + acts + '</div>' : '');
  if (!sc) return ['', '<section class="card rp" aria-label="덕봇의 보고">' + (img ? '<img alt="덕봇" src="' + img + '">' : '') + '<div class="t"><b class="hd">' + esc(head) + '</b>' + body + '</div></section>'];
  return ['<div class="scn"><img class="bgi" alt="" src="' + sc + '"><div class="bub"><b class="hd">' + esc(head) + '</b><span>' + esc(l[0]) + '</span></div>' + (img ? '<img class="dk" alt="덕봇" src="' + img + '">' : '') + '</div>', l.length > 1 || one || acts ? '<section class="card rp" aria-label="덕봇의 보고"><div class="t">' + body.replace('<ul></ul>', '') + '</div></section>' : ''];
}
function clock(t){ var h = +t.slice(0, 2), m = t.slice(3, 5); return (h < 12 ? '오전 ' : h < 18 ? '오후 ' : '저녁 ') + ((h % 12) || 12) + '시' + (m === '00' ? '' : ' ' + +m + '분'); }
function noteHtml(){
  var note = (ST.note.items || []).filter(function(x){ return !x.ask && (ME() ? x.from === OTHER() : true); }).sort(function(a,b){ return b.at - a.at; })[0];
  return note ? '<button class="note" data-go="taste"><q>' + esc(note.text) + '</q><small>' + note.from + ' → ' + (note.from === '아내' ? '남편' : '아내') + '</small></button>' : '<button class="note" data-go="taste"><small>' + (ME() ? OTHER() + '에게 ' : '') + '한마디 남기기</small></button>';
}
function soonDues(){ return stage() === 'prep' ? [] : privDues().filter(function(x){ return !x.done && x.left >= 0 && x.left <= 7; }); }
/* 쉬어 가기: 다음 일정 하나와 한마디만. 가임기·할 일·성장 그림·숫자 없음 */
var CALB1 = '<button class="tolink" data-go="cal">달력 보기</button>';
function vRest(){
  var ev = upcoming(60)[0], soon = soonDues();
  return '<div class="home rest"><div class="colA">' + newsHtml() + '<section class="card hush">' + (CFG.art && CFG.art.empty && CFG.art.empty.night ? '<img alt="" src="' + CFG.art.empty.night + '">' : '') + '<p class="h">오늘은 천천히</p><p>필요한 것만 보여 드립니다.</p></section></div><div class="colB">' +
    (ev ? card('다음 일정', '<ul class="list">' + shown(ev) + '</ul>', CALB1) : '') + (soon.length ? card('확인할 기한', '<ul class="list">' + soon.map(dueLi).join('') + '</ul>') : '') + askHtml() + noteHtml() + (ev ? '' : '<button class="btn ghost wide" data-go="cal">달력 보기</button>') +
    '<button class="btn ghost wide" data-act="stage" data-id="prep">준비 화면으로 돌아가기</button></div></div>';
}
function vHome(){
  var sg = stage(); if (sg === 'rest') return vRest();
  var O = our(), qt = O && ourStep().quiet, cy = sg === 'prep' && !O ? cycleInfo() : {}, g = growth(), birthday = sg === 'born' && ST.settings.birth === T0;
  var wk = sg === 'preg' || sg === 'born', left = todoNow(), todos = birthday || qt ? [] : left.slice(0, 3);
  var evs = upcoming(14).slice(0, 4), cups = todayCups(sg === 'preg' ? '아내' : ''), soon = soonDues();
  var rp = report({evs:upcoming(14).filter(function(e, i, a){ return i < 4 || e.date <= ymd(add(TODAY, 1)); }), left:left, soon:soon, wk:wk, quiet:!!qt, birthday:birthday, fer:!!(cy.s && cy.s.fer)});
  return '<div class="home"><div class="colA">' + rp[0] + (rp[0] ? rp[1] : '') +
    '<figure class="cover">' + (g.src ? '<img alt="' + esc(g.title) + ' 그림" src="' + g.src + '">' : '') +
      '<figcaption class="cap"><b>' + esc(g.title) + '</b><span>' + esc(g.sub) + '</span></figcaption></figure>' +
    '<div class="credit">그림: Gemini 생성</div>' + (rp[0] ? '' : rp[1]) + newsHtml() + logNews() +
    (O ? ourHome() : card(sg === 'prep' ? '주기 상태' : '오늘', sg === 'prep' ? cycHtml(cy, 14) : pregHtml() + (sg === 'preg' ? medLine() : ''), md(TODAY) + ' ' + WD[TODAY.getDay()] + '요일')) +
    (wk ? '<button class="btn ghost wide callb" data-go="prep:call">병원에 전화할 때</button>' : '') +
  '</div><div class="colB">' +
    card('일정 · 할 일',
      (evs.length ? '<ul class="list">' + evs.map(shown).join('') + '</ul>' : empty('2주 안에 일정이 없습니다.')) +
      (soon.length ? '<ul class="list">' + soon.map(dueLi).join('') + '</ul>' : '') +
      (birthday || qt ? '' : '<h3>' + (wk ? '이번 주 할 일' : '오늘 할 일') + '</h3>' + (todos.length ? '<ul class="list">' + todos.map(todoLi).join('') + '</ul>' : empty(wk ? '이번 주에 할 일이 없습니다.' : '남은 할 일이 없습니다.'))), CALB1) +
    askHtml() + noteHtml() +
    '<div class="row2">' +
      '<button class="card mini" data-go="prep:life"><span>' + (sg === 'preg' ? '아내의 ' : '') + '오늘의 한 잔</span><b>' + cups.n + '잔</b><span>' + (cups.mg ? '카페인 약 ' + cups.mg + 'mg' : '디카페인 제외') + '</span></button>' +
      (qt ? '<button class="card mini" data-go="taste"><span>같이 하고 싶은 것</span><b>쉬는 날</b><span>목록 보기</span></button>' : '<button class="card mini" data-go="prep:todo"><span>' + (wk ? '이번 주 할 일' : '남은 할 일') + '</span><b>' + left.length + '개</b><span>전체 보기</span></button>') +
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
  var on = !!(ST.prep.todo || {})[t[0]], tel = !on && our() && (our().tel || {})[t[0]];
  return '<li><button class="chk" aria-pressed="' + on + '" aria-label="' + esc(t[2]) + (on ? ' 완료 취소' : ' 완료') + '" data-act="todo" data-id="' + t[0] + '"></button>' +
    '<div class="t"><div' + (on ? ' class="done"' : '') + '>' + esc(t[2]) + '</div>' + (t[3] && SUB.full ? '<small>' + esc(t[3]) + (function(x){ return x && !on ? ' · ' + (x.s > TODAY ? md(x.s) + '부터' : md(x.e) + '까지') : ''; })(span(t)) + '</small>' : '') + (tel ? '<a class="tel" href="tel:' + esc(tel) + '">전화 걸기 · ' + esc(tel) + '</a>' : '') + '</div><span class="who">' + t[1] + '</span></li>';
}
/* ---------- 구글 캘린더에 직접 넣은 일정 ---------- 보기만. 3개월 전 ~ 11개월 뒤를 10분마다, 그 밖의 달은 볼 때 받음 */
var GC = {items:[], at:{}}, GCB = {};
function gcGet(k, from, to, ms){
  if (DEMO || LOGIN || !ST || GCB[k] || Date.now() - (GC.at[k] || 0) < ms) return; GCB[k] = true;
  api('gcal', {from:from, to:to}).then(function(r){
    GCB[k] = false; if (!r || r.ok === false || !r.items){ GC.at[k] = Date.now() - ms + 60000; return; }
    var old = GC.items.filter(function(x){ return x.end >= from && x.date <= to; }), same = JSON.stringify(old) === JSON.stringify(r.items);
    GC.items = GC.items.filter(function(x){ return old.indexOf(x) < 0; }).concat(r.items); GC.at[k] = Date.now(); persist(); if (!same && (VIEW === 'cal' || VIEW === 'home')) paint();
  }).catch(function(){ GCB[k] = false; GC.at[k] = Date.now() - ms + 60000; });
}
function gcSpan(){ var a = new Date(TODAY.getFullYear(), TODAY.getMonth() - 3, 1), b = new Date(TODAY.getFullYear(), TODAY.getMonth() + 11, 0); return [ymd(a), ymd(b)]; }
function gcMain(){ var r = gcSpan(); gcGet('main', r[0], r[1], 600000); }
function gcMonth(m){ var r = gcSpan(), a = m + '-01', b = ymd(new Date(+m.slice(0,4), +m.slice(5), 0)); if (a < r[0] || a > r[1]) gcGet(m, a, b, 600000); }
function gEv(x, d){ return {id:x.id, title:x.title, date:d || x.date, time:d && d > x.date ? '' : x.time, end:x.end, type:'구글', who:'', g:1}; }
function gUp(from){ return GC.items.filter(function(x){ return x.end >= from; }).map(function(x){ return gEv(x, x.date < from ? from : x.date); }); }

function upcoming(days){
  return (ST.events || []).concat(gUp(T0)).filter(function(e){ var d = diff(pd(e.date), TODAY); return d >= 0 && d <= days; })
    .sort(function(a,b){ return (a.date + (a.time||'')) < (b.date + (b.time||'')) ? -1 : 1; });
}
function evLi(e, del){
  var d = pd(e.date), n = diff(d, TODAY);
  return '<li class="ev' + (e.type === '병원' ? ' hosp' : '') + '"><div class="d">' + d.getDate() + '<small>' + (n === 0 ? '오늘' : n === 1 ? '내일' : WD[d.getDay()]) + '</small></div>' +
    (e.g ? '<div class="t"><div>' + esc(e.title) + '</div><small>' + (e.time ? esc(e.time) : '종일') + (e.end > e.date ? ' · ' + md(pd(e.end)) + '까지' : '') + ' · 구글</small></div>' : ed('events', e.id, '<div>' + esc(e.title) + '</div><small>' + (e.time ? esc(e.time) + ' · ' : '종일 · ') + esc(e.who || '함께') + (e.type && e.type !== '기타' ? ' · ' + esc(e.type) : '') + (e.memo ? ' · ' + esc(e.memo) : '') + (e.type === '병원' ? visitNote(e.id) : '') + '</small>', e.type === '병원' ? 'visit' : '')) + (del && !e.g ? delBtn('evdel', e.id, e.title) : '') + '</li>';
}
/* 진료 하루 카드 */
function visitOf(id){ return ST.plan.visits.filter(function(x){ return x.id === id; })[0]; }
function askLines(id){ var v = visitOf(id); return v ? (v.ask || '').split('\n').filter(function(x){ return x.trim(); }).length : 0; }
function visitNote(id){ var v = visitOf(id), n = askLines(id); return v && v.heard ? ' · 들은 말 있음' : n ? ' · 물어볼 것 ' + n + '가지' : ''; }
function visitPics(id){ return [].concat.apply([], (ST.records || []).filter(function(r){ return r.link === 'ev:' + id; }).map(function(r){ return (r.photos || []).map(function(p, i){ return {r:r.id, i:i, p:p}; }); })); }
function fileBtns(){ return '<div class="w2 picks"><label class="btn ghost pick">사진 찍기<input type="file" name="cam" accept="image/*" capture="environment"></label><label class="btn ghost pick">앨범·파일<input type="file" name="files" multiple accept="image/*,application/pdf"></label></div><p class="fine w2 picked" hidden></p>'; }
function asksLeft(t){ var o = our(); return (o ? o.asks || [o.ask] : []).filter(function(q){ return (t || '').indexOf(q) < 0; }); }
function openVisit(id){
  var e = pick('events', id), d = $('#sheet'), v = visitOf(id) || {}, ph = visitPics(id); if (!e) return; d._was = clone(v);
  d.innerHTML = '<form class="frm" data-visit="' + esc(id) + '"><h2>' + esc(e.title) + '</h2><p class="w2">' + mdw(e.date) + (e.time ? ' ' + esc(e.time) : '') + ' · ' + esc(e.who || '함께') + '</p>' +
    '<label class="w2">물어볼 것<textarea name="ask" rows="3" maxlength="1000" placeholder="한 줄에 하나씩, 둘 다 적을 수 있습니다">' + esc(v.ask) + '</textarea></label>' + (our() && e.date >= T0 && !(ST.prep.todo || {})[our().askTodo] && asksLeft(v.ask).length ? '<button type="button" class="btn ghost w2" data-act="askadd">물어볼 것 ' + asksLeft(v.ask).length + '가지 한 번에 넣기</button><p class="fine w2">' + asksLeft(v.ask).map(esc).join(' · ') + '</p>' : '') +
    '<label class="w2">들은 말<textarea name="heard" rows="3" maxlength="2000" placeholder="함께 못 간 사람도 볼 수 있습니다">' + esc(v.heard) + '</textarea></label>' +
    (ph.length ? '<div class="thumbs w2">' + ph.map(function(x){ return x.p.t && IMG[x.p.t] ? '<img alt="진료 사진" src="' + IMG[x.p.t] + '">' : '<span class="file">' + esc(x.p.n || '사진') + '</span>'; }).join('') + '</div>' : '') + fileBtns() +
    '<label>다음 예약<input type="date" name="next" min="' + T0 + '"></label><label>시간<input type="time" name="ntime"></label>' +
    '<div class="acts w2"><button type="button" class="btn ghost" data-act="edit" data-k="events" data-id="' + esc(id) + '">일정 고치기</button><button class="btn">저장</button></div></form>';
  openDlg(d);
}
document.addEventListener('submit', function(ev){
  var f = ev.target.closest('form[data-visit]'); if (!f) return; ev.preventDefault(); if (!ST || LOGIN || RECBUSY) return;
  var id = f.dataset.visit, e = pick('events', id), d = $('#sheet'), was = d._was, a = f.elements.ask.value.trim(), h = f.elements.heard.value.trim(), files = chosen(f), nx = f.elements.next.value, btn = $('.acts .btn:last-child', f);
  if (!e){ toast('이미 지워진 일정입니다'); d.close(); return; }
  if (a !== (was.ask || '') || h !== (was.heard || '')){
    var v = visitOf(id); if (!v){ v = {id:id, ask:'', heard:''}; ST.plan.visits.push(v); }
    if (a !== (was.ask || '')) v.ask = a; if (h !== (was.heard || '')) v.heard = h;
    if (!v.ask && !v.heard) ST.plan.visits = ST.plan.visits.filter(function(x){ return x !== v; }); d._was = {ask:a, heard:h}; save('plan');
  }
  if (isD(nx)){ ST.events = ST.events.concat([{id:uid('e'), title:e.title, date:nx, time:f.elements.ntime.value, type:'병원', who:e.who, memo:'', by:ME(), at:Date.now()}]); save('events'); f.elements.next.value = ''; }
  if (!files.length){ d.close(); render(); toast(isD(nx) ? '저장했습니다. 다음 예약은 일정에 넣었습니다.' : '저장했습니다'); return; }
  f._id = f._id || uid('r'); f._memo = f._memo || {ok:{}};
  busyUp(btn, upload({id:f._id, fresh:true, date:e.date, type:'사진', text:'진료 · ' + e.title, value:'', link:'ev:' + id}, [], files, btn, f._memo), function(){ d.close(); render(); });
});
function todayCups(who){
  var n = 0, mg = 0;
  (ST.taste.coffee || []).forEach(function(c){ if (c.date === T0 && !c.decaf && (!who || c.who === who)){ n += c.cups; mg += c.cups * (c.mg || ST.taste.cupMg || 100); } });
  return {n:n, mg:mg};
}

/* ---------- 준비 ---------- */
function vPrep(){
  var sg = stage(), O = our(), rec = PRIV.recovery ? [['rec', PRIV.recTitle || '기록']] : [];
  var L0 = O ? [['our', O.name],['todo','할 일'],['call','병원 전화'],['health','건강 기록'],['life','생활'],['cycle','주기']] : sg === 'prep' ? [['cycle','주기'],['todo','할 일'],['health','건강 기록'],['life','생활']] : sg === 'rest' ? rec.concat([['health','건강 기록'],['life','생활'],['cycle','주기']]) : [['todo','할 일'],['health','건강 기록'],['call','병원 전화'],['life','생활'],['lv','휴직']];
  if (!L0.some(function(x){ return x[0] === SUB.prep; })) SUB.prep = L0[0][0];
  var t = SUB.prep, h = tabs('prep', L0);
  if (t === 'our') h += vOur();
  else if (t === 'life') h += vLife();
  else if (t === 'cycle'){
    var cy = cycleInfo(), st = (ST.prep.starts || []).slice().sort().reverse();
    h += card('주기 상태', cycHtml(cy, 28));
    if (our()) h += '<p class="fine">병원 일정에 맞추는 동안에는 가임기·배란일을 표시하지 않습니다. 약을 쓰면 예정일도 달라질 수 있습니다.</p>'; else if (cy.hold && sg !== 'rest') h += '<p class="fine">「' + esc(PRIV.recLabels ? PRIV.recLabels[1] : '가능일') + '」 전이라 가임기·배란일은 표시하지 않습니다.</p>';
    h += card('시작일을 기록했습니다',
      '<form class="frm" data-form="start"><label>시작일<input type="date" name="d" value="' + T0 + '" max="' + T0 + '" required></label><button class="btn">추가</button></form>' +
      '<form class="frm" data-form="plen"><label>생리 기간(일)<input type="number" name="v" min="2" max="10" value="' + (ST.prep.plen || 5) + '"></label><label>기본 주기(일)<input type="number" name="c" min="21" max="45" value="' + (ST.settings.cycle || 28) + '"></label><button class="btn ghost">저장</button></form>' +
      (st.length ? '<ul class="list">' + st.map(function(d, i){ return '<li><div class="t"><div>' + mdw(d) + '</div>' + (i < st.length - 1 ? (function(n){ return '<small>이전 주기 ' + n + '일' + (n > 45 ? ' · 빠진 달이 있는지 확인(평균에서 제외)' : '') + '</small>'; })(diff(pd(d), pd(st[i+1]))) : '') + '</div>' + delBtn('startdel', d, mdw(d)) + '</li>'; }).join('') + '</ul>' : empty('아직 기록이 없습니다.')),
      '최근 3회 평균으로 주기 계산');
    h += (O ? '' : '<p class="fine">가임기·배란 예정일은 생리 시작일로 계산한 추정치. 정확한 판단은 진료 기준.</p>') + (sg === 'prep' && !O ? '<button class="btn ghost wide" data-act="stage" data-id="preg">임신을 확인했어요</button>' : '');
  } else if (t === 'todo'){
    var done = ST.prep.todo || {}; SUB.full = true;
    if (sg === 'preg' || sg === 'born'){
      var fl = todoFlat(), now = todoNow(), dn = fl.filter(function(x){ return done[x[0]]; }), kn = sg === 'born' || !!dueDate(),
        nxt = kn ? fl.filter(function(x){ return !done[x[0]] && span(x).s > TODAY; }) : [], old = kn ? fl.filter(function(x){ return !done[x[0]] && span(x).e < TODAY; }) : [];
      var fold = function(n, l, f){ return l.length ? '<details class="card"' + (LIM['d_' + n] ? ' open' : '') + '><summary>' + n + ' ' + l.length + '가지</summary>' + (f ? '<p class="fine">' + f + '</p>' : '') + '<ul class="list">' + l.map(todoLi).join('') + '</ul></details>' : ''; };
      h += card('이번 주 할 일', (now.length ? '<ul class="list">' + now.map(todoLi).join('') + '</ul>' : empty('이번 주에 할 일이 없습니다.')) + (kn ? '' : '<p class="fine">「더보기 → 설정」에 날짜를 넣으면 시기에 맞춰 보입니다.</p>'), now.length + '가지') +
        fold('다음에 할 일', nxt) + fold('시기가 지난 일', old, '이미 하셨거나 필요 없었다면 그대로 두셔도 됩니다.') + fold('마친 일', dn) + '<p class="fine">시기는 예정일' + (sg === 'born' ? '·태어난 날' : '') + ' 기준 계산입니다. 검사와 접종은 병원 안내가 먼저입니다. 중요한 기한은 가족 캘린더에도 자동으로 들어갑니다.</p>';
    } else {
      h += butler('부부가 함께 볼 목록입니다. 누르면 완료로 표시됩니다.', '기본');
      todoSet().forEach(function(g){ h += card(g[0], '<ul class="list">' + g[1].map(todoLi).join('') + '</ul>', g[1].filter(function(t){ return done[t[0]]; }).length + '/' + g[1].length); });
    }
    SUB.full = false;
  } else if (t === 'call'){ h += vCall(sg === 'born');
  } else if (t === 'lv'){ h += vLeave();
  } else if (t === 'health'){
    var items = (ST.health.items || []).slice().sort(function(a,b){ return a.date < b.date ? 1 : -1; }); if (sg === 'preg' && ST.plan.our.meds.length) h += medCard();
    h += card('기록 추가',
      '<form class="frm" data-form="health"><label>누구<select name="who"><option>아내</option><option>남편</option></select></label>' +
      '<label>날짜<input type="date" name="date" value="' + T0 + '" required></label>' +
      '<label>종류<select name="kind"><option>진료</option><option>검사</option><option>수치</option><option>복약</option><option>메모</option></select></label>' +
      '<label class="w2">제목<input name="title" maxlength="80" placeholder="예: 정기 진료" required></label>' +
      '<label>수치<input name="val" maxlength="10" placeholder="36.5 · 120/80"></label><label>단위<input name="unit" maxlength="12" placeholder="선택"></label>' +
      '<label class="w2">메모<input name="memo" maxlength="300"></label><button class="btn">추가</button></form>', '가족 시트에만 저장');
    h += card('건강 기록', items.length ? '<ul class="list">' + items.map(function(x){
      return '<li>' + ed('health', x.id, '<div>' + esc(x.title) + (x.val !== '' ? ' · <b>' + esc(x.val) + esc(x.unit) + '</b>' : '') + '</div><small>' + mdw(x.date) + ' · ' + esc(x.kind) + (x.memo ? ' · ' + esc(x.memo) : '') + '</small>') + '<span class="who">' + x.who + '</span>' + delBtn('hdel', x.id, x.title) + '</li>'; }).join('') + '</ul>' : empty('아직 기록이 없습니다.'), items.length + '건');
  } else h += recCard();
  return h;
}
/* 지난 기록: 쉬어 가기에서는 「건강」, 준비 중에는 「더보기 → 보관」 안쪽 */
function recCard(){
  var h = '';
  var H = ST.health, L = PRIV.recLabels || ['기준일','가능일','마침'], dues = privDues(), past = dues.filter(function(x){ return x.left < 0; }), rest = dues.filter(function(x){ return x.left >= 0; });
  h += card(PRIV.recTitle || '기록', '<form class="frm" data-form="recovery">' +
    '<label>' + esc(L[0]) + '<input type="date" name="d0" value="' + esc(privDate()) + '"></label>' +
    '<label>' + esc(L[1]) + '<input type="date" name="tryFrom" value="' + esc(H.tryFrom || '') + '"></label>' +
    '<label class="ck"><input type="checkbox" name="recDone"' + (H.recDone ? ' checked' : '') + '> ' + esc(L[2]) + '</label><button class="btn">저장</button></form>' +
    (rest.length ? '<ul class="list">' + rest.map(dueLi).join('') + '</ul>' : '') +
    (past.length ? '<details><summary>지난 기한 ' + past.length + '건</summary><ul class="list">' + past.map(function(x){ return '<li><div class="t"><div>' + esc(x.t) + '</div><small>' + mdw(ymd(x.d)) + '까지였음</small></div></li>'; }).join('') + '</ul></details>' : ''));
  SUB.full = true; (PRIV.todo || []).forEach(function(g){ h += card('확인할 일', '<ul class="list">' + g[1].map(todoLi).join('') + '</ul>'); }); SUB.full = false;
  h += card('제도 안내', '<p class="fine">' + esc(PRIV.recInfo || '') + '</p>');
  return h;
}

/* 병원에 전화할 때: 인터넷 없이도 열림. 번호는 로그인한 휴대폰과 가족 시트에만 */
var SIGN = {
  preg: ['질에서 피가 남','따뜻한 물 같은 것이 흘러나옴','배가 심하게 아프거나, 규칙적으로 뭉치면서 점점 세짐','태동이 평소보다 줄어듦','심한 두통, 눈앞이 흐림, 오른쪽 윗배 통증','얼굴이나 손발이 갑자기 심하게 부음'],
  born: ['피가 다시 붉어지고, 생리가 많은 날의 두 배 넘게 나옴','38℃ 이상 열이 하루 넘게 이어짐','아랫배가 심하게 아프거나, 다리가 붓고 아픔','수술 부위나 회음부가 점점 더 아프거나 붉게 부음','말하기 어려울 만큼 숨이 참','가라앉은 기분이 2주 넘게 이어짐'],
  baby: ['생후 3개월 전 아기의 체온이 38℃ 이상 → 바로 응급실','배와 팔다리까지 노래 보임']
};
function ourCall(){ var o = our(), x = ourStep(), l = o.steps.filter(function(s){ return s.call.length; }); if (!x.call.length) x = l.filter(function(s){ return o.steps.indexOf(s) < o.steps.indexOf(x); }).pop() || l[0];
  return card(x.t + ' 뒤 · 바로 연락', bul(x.call)) + l.filter(function(s){ return s !== x; }).map(function(s){ return '<details class="card"><summary>' + esc(s.t) + ' 뒤</summary>' + bul(s.call) + '</details>'; }).join(''); }
function telBtn(n, t){ return t ? '<a class="btn wide" href="tel:' + esc(t) + '">' + esc(n) + ' · ' + esc(t) + '</a>' : ''; }
function vCall(born){
  var T = ST.plan.tel, d = dueDate(), w = !born && d ? Math.floor((280 - diff(pd(d), TODAY)) / 7) : null, li = function(a){ return '<ul class="list sign">' + a.map(function(x){ return '<li><div class="t">' + x + '</div></li>'; }).join('') + '</ul>'; };
  var f = '<form class="frm" data-form="tel"><label>산부인과 이름<input name="n1" maxlength="30" value="' + esc(T.n1) + '"></label><label>전화번호<input name="t1" type="tel" maxlength="20" value="' + esc(T.t1) + '"></label><label>소아과 이름<input name="n2" maxlength="30" value="' + esc(T.n2) + '"></label><label>전화번호<input name="t2" type="tel" maxlength="20" value="' + esc(T.t2) + '"></label><button class="btn ghost">번호 저장</button></form>';
  return card('전화', (born ? telBtn(T.n2 || '소아과', T.t2) + telBtn(T.n1 || '산부인과', T.t1) : telBtn(T.n1 || '산부인과', T.t1)) + '<a class="btn wide sos" href="tel:119">응급 · 119</a>' +
      (w !== null && w >= 0 && w <= 43 ? '<p class="fine">전화할 때 말할 것: 임신 ' + w + '주 · 예정일 ' + mdw(d) + '</p>' : '') + (T.t1 || T.t2 ? '<details><summary>번호 고치기</summary>' + f + '</details>' : '<p class="fine">자주 가는 병원의 번호를 넣어 두면 인터넷이 없어도 여기서 바로 걸 수 있습니다.</p>' + f)) +
    (our() ? ourCall() : card(born ? '산모: 병원에 연락할 때' : '이럴 때는 바로 연락', li(SIGN[born ? 'born' : 'preg']) + (born ? '<p class="fine">나나 아기를 해칠 것 같은 생각이 들면 혼자 견디지 말고 바로 곁의 사람이나 <a href="tel:109">109</a>(24시간)에 연락해 주세요.</p>' : '<p class="fine">37주가 지나 첫아이 진통이 5분 간격으로 규칙적이면 병원에 갈 때입니다.</p>')) +
    (born ? card('아기: 병원에 갈 때', li(SIGN.baby)) : '')) +
    '<p class="fine">앱은 상태를 판단하지 않습니다. 목록에 없어도 걱정되면 전화하세요.<br>근거: 질병관리청 국가건강정보포털 (' + (our() ? esc(our().srcDate) : '2026-12-26') + ' 확인)</p>';
}
/* 휴가·휴직: 날짜 3개만 */
function addM(d, n){ var x = new Date(d), k = x.getDate(); x.setDate(1); x.setMonth(x.getMonth() + n); x.setDate(Math.min(k, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())); return x; }
function leaveDates(){
  var b = ST.settings.birth || dueDate(), l = ST.plan.lv, o = {}; if (b){ o.s = add(pd(b), -50); o.e = add(pd(b), 120); }
  if (isD(l.from)){ o.ask = add(pd(l.from), -30); if (l.months) o.back = addM(pd(l.from), l.months); } return o;
}
function vLeave(){
  var l = ST.plan.lv, x = leaveDates(), row = function(t, d, n){ return '<li><div class="t"><div>' + t + '</div><small>' + n + '</small></div><b class="dt">' + d + '</b></li>'; };
  return card('남편의 휴가·휴직', '<ul class="list">' + (x.s ? row('배우자 휴가 쓸 수 있는 때', md(x.s) + '~' + md(x.e), '20일 유급 · ' + (ST.settings.birth ? '태어난 날' : '예정일') + ' 50일 전부터 120일 뒤까지') : row('배우자 휴가 쓸 수 있는 때', '—', '설정에 예정일을 넣으면 계산합니다')) +
      row('육아휴직 신청 마감', x.ask ? mdw(ymd(x.ask)) : '—', '시작 30일 전까지 회사에 신청') + row('복귀하는 날', x.back ? mdw(ymd(x.back)) : '—', l.months ? l.months + '개월 휴직 기준' : '휴직 기간을 넣으면 계산합니다') + '</ul>') +
    card('육아휴직 날짜', '<form class="frm" data-form="lv"><label>시작일<input type="date" name="from" value="' + esc(l.from) + '"></label><label>기간(개월)<input type="number" name="months" min="1" max="18" value="' + esc(l.months) + '"></label><button class="btn">저장</button></form><p class="fine">급여와 조건은 「더보기 → 지원 제도」에 있습니다. 조건에 따라 달라지니 신청 전에 고용24와 회사 규정을 확인하세요.</p>' + (PRIV.coLeave ? '<p class="fine">' + esc(PRIV.coLeave) + '</p>' : ''));
}

/* ---------- 준비 → 생활 ---------- 카페인 · 술 쉬기 */
function vLife(){
  var sg = stage(), T = ST.taste, h = '';
  var pg = sg === 'preg', c = todayCups(pg ? '아내' : ''), c2 = pg ? todayCups('남편') : null, all = (T.coffee || []).slice().sort(function(a,b){ return a.date < b.date ? 1 : -1; }), list = all.slice(0, LIM.coffee || 20);
  h += card('오늘의 한 잔', '<div class="mini"><b>' + c.n + '잔</b><span>카페인 약 ' + c.mg + 'mg' + (pg ? ' · 아내 기준 · 임신 중 하루 300mg 이하 권고(식약처)<br>남편 ' + c2.n + '잔' : '') + '</span></div>' +
    '<form class="frm" data-form="coffee"><label>누구' + whoSel('who', ME() || '아내') + '</label><label>잔<input type="number" name="cups" min="1" max="10" value="1"></label>' +
    '<label class="w2">원두·메뉴<input name="bean" maxlength="40" placeholder="예: 에티오피아 핸드드립"></label><label class="ck"><input type="checkbox" name="decaf"> 디카페인</label><button class="btn">기록</button></form>');
  h += card('최근 기록', list.length ? '<ul class="list">' + list.map(function(x){ return '<li>' + ed('coffee', x.id, '<div>' + esc(x.bean || '커피') + ' · ' + x.cups + '잔' + (x.decaf ? ' (디카페인)' : '') + '</div><small>' + mdw(x.date) + '</small>') + '<span class="who">' + x.who + '</span>' + delBtn('cdel', x.id, md(pd(x.date)) + ' ' + (x.bean || '커피')) + '</li>'; }).join('') + '</ul>' + moreBtn('coffee', all.length, 20) : empty('아직 기록이 없습니다.'));
  var r = T.rest || {}, days = r.from ? diff(TODAY, pd(r.from)) + 1 : 0;
  h += card('함께 쉬는 날', (r.from ? '<div class="mini"><b>' + (r.wife === false && r.husband === false ? '잠시 멈춤' : days > 0 ? days + '일째' : (1 - days) + '일 뒤 시작') + '</b><span>' + mdw(r.from) + '부터 · 술 쉬기</span></div>' : empty('시작일을 넣으면 함께 쉰 날을 셉니다.')) +
    '<form class="frm" data-form="rest"><label>시작일<input type="date" name="from" value="' + esc(r.from || '') + '"></label>' +
    '<label class="ck"><input type="checkbox" name="wife"' + (r.wife !== false ? ' checked' : '') + '> 아내</label><label class="ck"><input type="checkbox" name="husband"' + (r.husband !== false ? ' checked' : '') + '> 남편</label>' +
    '<label class="w2">메모<input name="note" maxlength="100" value="' + esc(r.note || '') + '"></label><button class="btn">저장</button></form>', '술 쉬기');
  return h;
}

/* ---------- 우리 ---------- 한마디 · 덕봇의 추천 · 같이 하고 싶은 것 → 날짜 → 일정 → 했어요 → 기록 */
function likes(){
  var T = ST.taste, o = [];
  T.foods.forEach(function(x){ var e = (x.eats || []).slice().sort().pop(); o.push({k:'foods', id:x.id, w:'먹기', t:x.name, s:[x.who === '둘 다' ? '' : x.who, x.note, e ? '지난번 ' + md(pd(e)) : ''], last:e || ''}); });
  T.wish.forEach(function(x){ if (!x.done) o.push({k:'wish', id:x.id, w:x.kind, t:x.title, s:[], url:x.url, last:''}); });
  T.videos.forEach(function(x){ if (!x.done) o.push({k:'videos', id:x.id, w:'보기', t:x.title, s:[], url:x.url, last:''}); });
  return o;
}
function like(k, id){ if (k === 'idea'){ var i0 = (PRIV.ideas || []).filter(function(z){ return z[0] === id; })[0]; return i0 ? {k:k, id:id, t:i0[2], x:i0} : null; } var x = pick(k, id); return x ? {k:k, id:id, t:x.name || x.title, x:x} : null; }
/* 이 항목으로 넣은 일정: 앞으로의 것 먼저, 없으면 2주 안에 지난 것 */
function planOf(y){
  var l = ST.events.filter(function(e){ return e.id.indexOf('us-' + y.id + '-') === 0; }).sort(byTime), f = l.filter(function(e){ return e.date >= T0; })[0];
  return f || l.filter(function(e){ return diff(TODAY, pd(e.date)) <= 14 && !(y.last && y.last >= e.date); }).pop() || null;
}
/* 덕봇의 추천: 두 분 목록 + 덕봇의 생각(PRIV.ideas). 그날 첫 추천은 두 휴대폰이 같고, 「다른 것」은 모두 볼 때까지 겹치지 않음 */
function hs(t){ var h = 7; for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13; return Math.imul(h, 3266489917) >>> 0; }
function sugst(){ var m = {}; try { m = JSON.parse(localStorage.getItem('bb-sug')) || {}; } catch (e) {} if (m.d !== T0) m = {d:T0, n:0, f:''}; return m; }
function sugset(n, f){ localStorage.setItem('bb-sug', JSON.stringify({d:T0, n:n, f:f})); }
function taken(id){ return ST.taste.foods.concat(ST.taste.wish, ST.taste.videos).some(function(x){ return x.id.indexOf('i-' + id + '-') === 0 && !(x.done && x.on && diff(TODAY, pd(x.on)) > 90); }); }
function ideaOk(x){
  var f = x[4], sg = stage(), o = our(), st = o ? ourStep() : null, m = TODAY.getMonth() + 1, r = x[5] ? x[5].split('-').map(Number) : null, w = TODAY.getDay();
  if (r && !(r[0] <= r[1] ? m >= r[0] && m <= r[1] : m >= r[0] || m <= r[1])) return false;
  if (f.indexOf('w') >= 0 && w > 0 && w < 5) return false;
  if (ST.taste.skip.some(function(z){ return z.id === x[0]; }) || taken(x[0])) return false;
  if (st && st.quiet) return f.indexOf('q') >= 0; if (sg === 'born') return f.indexOf('b') >= 0;
  if (f.indexOf('x') >= 0 && (sg === 'preg' || st && st.k !== 'a')) return false; if (f.indexOf('p') >= 0 && sg === 'preg') return false;
  return true;
}
/* 오늘 날씨: 공개 자료(open-meteo)에서 서울·화성·인천을 하루 몇 번만 받음. 못 받으면 날씨 없이 추천 */
var WXB = 0;
function wx(k){
  var m = null; try { m = JSON.parse(localStorage.getItem('bb-wx')); } catch (e) {} var ok = m && m.d === T0;
  if (!DEMO && PRIV.wx && !FIXED && (!ok || Date.now() - m.at > 3 * 36e5) && Date.now() - WXB > 6e5){ WXB = Date.now();
    fetch('https://api.open-meteo.com/v1/forecast?latitude=' + PRIV.wx.map(function(x){ return x[0]; }).join(',') + '&longitude=' + PRIV.wx.map(function(x){ return x[1]; }).join(',') + '&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,snowfall_sum&timezone=Asia%2FSeoul&forecast_days=2').then(function(r){ return r.json(); }).then(function(r){
      var a = [].concat(r).map(function(z){ return z.daily; }).filter(function(y){ return y && y.time[0] === T0; }); if (!a.length) return;
      var mid = function(k, i){ var v = a.map(function(y){ return y[k][i] || 0; }).sort(function(p, q){ return p - q; }); return v[Math.floor(v.length / 2)]; };      // 세 곳의 가운데 값
      var day = function(i){ return {hi:mid('temperature_2m_max', i), mm:mid('precipitation_sum', i), p:mid('precipitation_probability_max', i), sn:mid('snowfall_sum', i)}; }, o = day(0); o.d = T0; o.at = Date.now(); o.t = day(1);
      localStorage.setItem('bb-wx', JSON.stringify(o)); if (VIEW === 'taste' || VIEW === 'home') paint(); }).catch(function(){}); }
  if (!ok || k && !m.t) return ''; if (k) m = m.t; return m.sn >= .5 ? '눈 소식이 있습니다' : m.mm >= 1 && m.p >= 50 ? '비 소식이 있습니다' : m.hi <= 0 ? '많이 추운 날입니다' : m.hi >= 33 ? '많이 더운 날입니다' : '';
}
function suggest(){
  if (stage() === 'rest') return null;
  var s = sugst(), D = Math.floor((pd(T0) - pd('2026-01-01')) / 864e5 + .5), q = our() && ourStep().quiet, b = stage() === 'born', by = function(k){ return function(x, y){ return hs(k + (x.id || x[0])) - hs(k + (y.id || y[0])); }; };
  var hit = function(kind, out){ return !s.f || (s.f === 'eat' ? kind === '먹기' : s.f === 'out' ? out : !out); };
  var own = likes().filter(function(y){ var p = planOf(y); return !(p && p.date >= T0) && !(y.last && diff(TODAY, pd(y.last)) < 7) && !((q || b) && y.w !== '보기' && y.w !== '먹기') && Date.now() - (parseInt(y.id.slice(-12, -4), 36) || 0) > 2 * 864e5 && hit(y.w, y.w === '가기'); }).sort(by(T0));   // 방금 넣은 것은 이틀 뒤부터
  var id = (PRIV.ideas || []).filter(function(x){ return ideaOk(x) && hit(x[1], x[4].indexOf('o') >= 0); }).sort(by('k')), l = [];
  /* 좋아하는 곳은 사흘에 한 번 첫 추천, 그 뒤로도 세 가지마다 하나. 궂은 날은 집에서 할 것부터 */
  var bad = s.f === 'out' ? '' : wx(), isO = function(x){ return x[4].indexOf('o') >= 0; }, FV = PRIV.fav || [], fv = id.filter(function(x){ return FV.indexOf(x[0]) >= 0; }), et = id.filter(function(x){ return FV.indexOf(x[0]) < 0; });
  var turn = function(a, n){ var c = bad ? a.filter(function(x){ return !isO(x); }) : a; if (!c.length) c = a; var f = c[n % c.length]; a = a.filter(function(x){ return x !== f; }).sort(by(T0)); if (bad) a.sort(function(x, y){ return isO(x) - isO(y); }); return f ? [f].concat(a) : a; };
  fv = turn(fv, Math.floor(D / 3)); et = turn(et, D);
  if (D % 3 === 1 && own.length) l.push(own.shift()); else if (D % 3 === 2 && fv.length) l.push(fv.shift());
  while (et.length || fv.length || own.length){ l = l.concat(et.splice(0, 2)); if (fv.length) l.push(fv.shift()); if (own.length) l.push(own.shift()); }
  if (bad) l = l.filter(function(x){ return !(x.k ? x.w === '가기' : isO(x)); }).concat(l.filter(function(x){ return x.k ? x.w === '가기' : isO(x); }));
  var y = l.length ? l[s.n % l.length] : null; if (y && !y.k) y = {k:'idea', id:y[0], w:y[1], t:y[2], n:y[3], wk:y[4].indexOf('w') >= 0};
  return {y:y, n:l.length, f:s.f, h:bad && y ? bad + '. 이건 어떠십니까' : q ? '쉬면서, 이건 어떠십니까' : y && y.wk ? '이번 주말, 이건 어떠십니까' : '오늘은 이건 어떠십니까'};
}
function sugHtml(){
  var s = suggest(); if (!s || !s.n && !s.f) return ''; var y = s.y, k = y ? ' data-k="' + y.k + '" data-id="' + esc(y.id) + '"' : '', sk = ST.taste.skip.length;
  return '<section class="card sug"><div class="face"><img alt="덕봇" src="' + duckImg('생각').replace('.webp', '-face.webp') + '"></div><div class="t">' + (y ? '<p>' + s.h + '</p><h2>' + esc(y.t) + '</h2><p>' + (y.k === 'idea' ? esc(y.w + ' · ' + y.n) : '두 분 목록에서 · ' + esc(y.w)) + '</p>' : '<p>여기에 맞는 것이 지금은 없습니다. 다른 쪽을 골라 주십시오.</p>') + '</div>' +
    (y ? '<div class="acts"><button class="btn sm" data-act="like"' + k + '>날짜 정하기</button>' + (y.k === 'idea' ? '<button class="btn sm" data-act="sugadd"' + k + '>목록에 담기</button>' : '') + (s.n > 1 ? '<button class="btn sm" data-act="sugnext">다른 것</button>' : '') + '</div>' : '') +
    '<div class="chips2" role="group" aria-label="추천 고르기">' + [['','모두'],['in','집에서'],['out','밖으로'],['eat','먹기']].map(function(c){ return '<button data-act="sugf" data-id="' + c[0] + '" aria-pressed="' + (s.f === c[0]) + '">' + c[1] + '</button>'; }).join('') + '</div>' +
    (y && y.k === 'idea' || sk ? '<div class="subl">' + (y && y.k === 'idea' ? '<button class="tolink" data-act="sugskip"' + k + '>이건 추천에서 빼기</button>' : '') + (sk ? '<button class="tolink" data-act="sugback">뺀 추천 ' + sk + '개 되돌리기</button>' : '') + '</div>' : '') + '</section>';
}
/* 장소를 담은 주소(인스타·지도)는 가고 싶은 곳으로 */
function placeUrl(u){ return /^https?:\/\/([\w-]+\.)*(instagram\.com|instagr\.am|naver\.me|map\.naver\.com|kko\.to|map\.kakao\.com|maps\.app\.goo\.gl|catchtable\.co\.kr)\//i.test(u) || /^https?:\/\/(www\.)?google\.[a-z.]+\/maps/i.test(u); }
/* 덕봇의 생각을 두 분 목록으로. 번호 앞에 i-추천번호- 를 붙여 다시 권하지 않게 함 */
function addIdea(id){
  var y = like('idea', id), T = ST.taste, n = uid('i-' + id + '-'), w = y.x[1], k = w === '먹기' ? 'foods' : w === '보기' ? 'videos' : 'wish';
  T[k] = T[k].concat([k === 'foods' ? {id:n, name:y.t.slice(0, 30), who:'둘 다', note:y.t.slice(30, 110), eats:[]} : k === 'videos' ? {id:n, title:y.t, url:'', done:false} : {id:n, title:y.t.slice(0, 60), kind:w, done:false, on:''}]);
  save('taste'); return {k:k, id:n};
}
function likeRow(y){
  var p = planOf(y), s = [y.w].concat(y.s).filter(Boolean).map(esc); if (p) s.push('<b class="when">' + (p.date >= T0 ? mdw(p.date) + (p.time ? ' ' + esc(p.time) : '') : md(pd(p.date)) + ', 어떠셨어요?') + '</b>');
  return ed(y.k, y.id, '<div>' + (y.url ? '<a href="' + esc(y.url) + '" target="_blank" rel="noopener">' + esc(y.t) + '</a>' : esc(y.t)) + '</div><small>' + s.join(' · ') + '</small>', 'like') + '<button class="btn sm" data-act="did" data-k="' + y.k + '" data-id="' + esc(y.id) + '" aria-label="' + esc(y.t) + ' 했어요">했어요</button>';
}
/* 함께한 달: 「했어요」로 남긴 것만 모음. 병원·건강·다른 기록은 넣지 않음 */
var MONB = 0;
function together(m){
  var T = ST.taste, o = [], put = function(w, t, d){ if (d && d.slice(0, 7) === m) o.push({w:w, t:t, d:d}); };
  T.foods.forEach(function(x){ (x.eats || []).forEach(function(d){ put('먹은 것', x.name, d); }); }); T.wish.forEach(function(x){ if (x.done) put(x.kind === '하기' ? '한 것' : '간 곳', x.title, x.on); });
  T.weekend.forEach(function(x){ put('간 곳', x.place || x.kind, x.date); }); T.videos.forEach(function(x){ if (x.done) put('본 것', x.title, x.on); });
  return o.sort(function(a, b){ return a.d < b.d ? -1 : 1; });
}
function monthHtml(){
  var d = new Date(TODAY.getFullYear(), TODAY.getMonth() + MONB, 1), m = ymd(d).slice(0, 7), l = together(m), ph = []; if (stage() === 'rest' || !MONB && !l.length && !together(ymd(new Date(TODAY.getFullYear(), TODAY.getMonth() - 1, 1)).slice(0, 7)).length) return '';
  (ST.records || []).forEach(function(r){ if (/^us:/.test(r.link || '') && r.date.slice(0, 7) === m) (r.photos || []).forEach(function(p, i){ if (p.t) ph.push({t:p.t, r:r.id, i:i, a:r.text}); }); }); ph = ph.slice(-6);
  var need = ph.map(function(p){ return p.t; }).filter(function(t){ return !(t in IMG); }); if (need.length && !monthHtml.b && !(monthHtml.w > Date.now())){ monthHtml.b = true; api('imgs', {ids:need}).then(function(r){ monthHtml.b = false; if (!r || r.ok === false) throw 0; need.forEach(function(t){ IMG[t] = (r.imgs || {})[t] || ''; }); persistImg(); if (VIEW === 'taste') paint(); }).catch(function(){ monthHtml.b = false; monthHtml.w = Date.now() + 60000; }); }
  var c = ['먹은 것','간 곳','한 것','본 것'].map(function(w){ return [w, l.filter(function(x){ return x.w === w; }).length]; }).filter(function(x){ return x[1]; });
  return card((d.getFullYear() !== TODAY.getFullYear() ? d.getFullYear() + '년 ' : '') + (d.getMonth() + 1) + '월에 함께한 것', '<div class="mbar"><button data-act="tmon" data-n="-1" aria-label="이전 달">‹</button>' + (MONB < 0 ? '<button data-act="tmon" data-n="1" aria-label="다음 달">›</button>' : '') + '</div>' +
    (l.length ? '<div class="cnts">' + c.map(function(x){ return '<div><b>' + x[1] + '</b><span>' + x[0] + '</span></div>'; }).join('') + '</div>' + (ph.length ? '<div class="thumbs">' + ph.map(function(p){ return '<button class="th" data-act="photo" data-id="' + esc(p.r) + '" data-n="' + p.i + '" aria-label="' + esc(p.a) + ' 사진 크게 보기">' + (IMG[p.t] ? '<img alt="" src="' + IMG[p.t] + '">' : '<span class="file">사진</span>') + '</button>'; }).join('') + '</div>' : '') +
      '<ul class="list tog">' + l.slice(-(LIM.tog || 6)).map(function(x){ return '<li><div class="t">' + esc(x.t) + '</div><small>' + md(pd(x.d)) + '</small></li>'; }).join('') + '</ul>' + (l.length > (LIM.tog || 6) ? '<button class="btn ghost wide" data-act="morelist" data-id="tog" data-n="200">모두 보기 (' + l.length + ')</button>' : '') : empty('이 달에 남긴 것은 없습니다.')), '', 'tmonth');
}
function vTaste(){
  var sg = stage(), T = ST.taste, notes = (ST.note.items || []).slice().sort(function(a,b){ return b.at - a.at; }), l = likes(), h;
  l.sort(function(a, b){ var p = planOf(a), q = planOf(b); return (p ? p.date : '9') < (q ? q.date : '9') ? -1 : (p ? p.date : '9') > (q ? q.date : '9') ? 1 : 0; });
  h = card('한마디', (ME() ? '<form class="frm" data-form="note"><label class="w2">' + ME() + ' → ' + OTHER() + '<input name="text" maxlength="200" placeholder="한 줄로" required></label><div class="acts w2"><button class="btn">보내기</button><button class="btn ghost" value="ask">부탁하기</button></div></form>' : empty('「더보기 → 설정 → 이 휴대폰 사용자」를 먼저 고르세요.')) +
    (notes.length ? '<ul class="list">' + notes.slice(0, LIM.note || 3).map(function(x){ var tx = '<div class="pen">' + esc(x.text) + '</div><small>' + x.from + ' → ' + (x.from === '아내' ? '남편' : '아내') + (x.at ? ' · ' + md(new Date(x.at)) : '') + (x.ask ? ' · 부탁' + (x.ans === 'yes' ? ' · 할게요' : x.ans === 'no' ? ' · 오늘은 어려워요' : '') : '') + '</small>'; return '<li>' + (x.from === ME() ? ed('note', x.id, tx) : '<div class="t">' + tx + '</div>') + (x.from === ME() ? delBtn('ndel', x.id, x.text) : '') + '</li>'; }).join('') + '</ul>' + (notes.length > (LIM.note || 3) ? '<button class="btn ghost wide" data-act="morelist" data-id="note" data-n="' + ((LIM.note || 3) + 20) + '">지난 한마디 더 보기 (' + (notes.length - (LIM.note || 3)) + '건)</button>' : '') : ''));
  h += sugHtml();
  h += card('같이 하고 싶은 것', '<form class="frm one" data-form="want"><label class="w2">한 줄로 넣기<input name="title" maxlength="300" placeholder="예: 탕수육 · 호수정감 카페" required></label><label>무엇<select name="kind">' + ['먹기','가기','보기','하기'].concat(sg === 'rest' ? [] : ['언젠가 셋이서']).map(function(k){ return '<option>' + k + '</option>'; }).join('') + '</select></label><button class="btn">넣기</button></form>' +
    (l.length ? listOf(l.slice(0, LIM.like || 10), likeRow) + (l.length > (LIM.like || 10) ? '<button class="btn ghost wide" data-act="morelist" data-id="like" data-n="' + ((LIM.like || 10) + 20) + '">더 보기 (' + (l.length - (LIM.like || 10)) + '개)</button>' : '') + '<p class="fine">누르면 날짜를 정하거나 고칠 수 있습니다.</p>' : empty('하나 넣어 두면 덕봇이 골라 권해 드립니다.')), l.length ? l.length + '개' : '');
  var dr = T.dreams.filter(function(x){ return !x.done; });
  if (sg !== 'rest' && dr.length) h += card('언젠가 셋이서', listOf(dr, function(x){ return ed('dreams', x.id, '<div>' + esc(x.title) + '</div>') + '<button class="btn sm" data-act="did" data-k="dreams" data-id="' + esc(x.id) + '" aria-label="' + esc(x.title) + ' 이뤘어요">이뤘어요</button>' + delBtn('ddel', x.id, x.title); }));
  h += monthHtml();
  var dn = T.wish.filter(function(x){ return x.done; }).map(function(x){ return {k:'wish', id:x.id, t:x.title, d:x.on, a:'wsdel'}; }).concat(T.weekend.map(function(x){ return {k:'weekend', id:x.id, t:x.place || x.kind, d:x.date, s:x.kind, a:'wdel'}; })).sort(function(a, b){ return a.d < b.d ? 1 : -1; })
    .concat(T.videos.filter(function(x){ return x.done; }).map(function(x){ return {k:'videos', id:x.id, t:x.title, s:'보기', a:'vdel'}; }), sg === 'rest' ? [] : T.dreams.filter(function(x){ return x.done; }).map(function(x){ return {k:'dreams', id:x.id, t:x.title, s:'언젠가 셋이서', a:'ddel'}; }));
  if (dn.length) h += '<details class="card"' + (LIM['d_함께한 것'] ? ' open' : '') + '><summary>함께한 것 ' + dn.length + '가지</summary>' + listOf(dn.slice(0, LIM.didl || 20), function(x){ return ed(x.k, x.id, '<div>' + esc(x.t) + '</div><small>' + [x.d ? mdw(x.d) : '', esc(x.s)].filter(Boolean).join(' · ') + '</small>') + (x.k === 'weekend' ? '' : '<button class="btn sm" data-act="again" data-k="' + x.k + '" data-id="' + esc(x.id) + '">다시</button>') + delBtn(x.a, x.id, x.t); }) + moreBtn('didl', dn.length, 20) + '</details>';
  return h;
}
/* 항목 창: 날짜를 정하면 일정(가족 캘린더)에 들어감. 이미 정했으면 그 일정을 옮김 */
function openLike(k, id){
  var y = like(k, id), d = $('#sheet'); if (!y) return; var p = planOf({id:id}), n = p && p.date >= T0 ? p : null, sat = ymd(add(TODAY, (6 - TODAY.getDay()) % 7));
  d.innerHTML = '<form class="frm" data-like="' + k + '" data-id="' + esc(id) + '"><h2 class="u">' + esc(y.t) + '</h2>' + (n ? '<p class="w2">' + mdw(n.date) + '에 하기로 했습니다. 날짜를 바꾸면 일정도 바뀝니다.</p>' : '') +
    '<label>날짜<input type="date" name="date" value="' + (n ? n.date : sat) + '" min="' + T0 + '" required></label><label>시간(선택)<input type="time" name="time" value="' + esc(n ? n.time : '') + '"></label>' +
    '<button class="btn wide w2">' + (n ? '날짜 바꾸기' : '일정에 넣기') + '</button><div class="acts w2">' + (k === 'idea' ? '' : '<button type="button" class="btn ghost" data-act="edit" data-k="' + k + '" data-id="' + esc(id) + '">이름 고치기</button><button type="button" class="btn ghost" data-act="' + {foods:'fdel', wish:'wsdel', videos:'vdel'}[k] + '" data-id="' + esc(id) + '">지우기</button>') + '<button type="button" class="btn ghost" data-act="dlgclose">닫기</button></div></form>';
  openDlg(d);
}
function openDid(k, id){
  var y = like(k, id), d = $('#sheet'); if (!y) return; var p = planOf({id:id}), day = p && p.date <= T0 ? p.date : T0;
  d.innerHTML = '<form class="frm" data-did="' + k + '" data-id="' + esc(id) + '"><h2 class="u">' + esc(y.t) + ', 했어요</h2><label class="w2">날짜<input type="date" name="date" value="' + day + '" max="' + T0 + '" required></label><label class="w2">한 줄 남기기(선택)<textarea name="text" rows="2" maxlength="1500" placeholder="어땠는지"></textarea></label>' + fileBtns() +
    '<div class="acts w2"><button class="btn ghost" value="mark">표시만</button><button class="btn">저장</button></div></form>';
  openDlg(d);
}
function markDid(k, x, day){ if (k === 'foods') x.eats = (x.eats || []).filter(function(d){ return d !== day; }).concat([day]).sort(); else { x.done = true; if (k !== 'dreams') x.on = day; } save('taste'); }
document.addEventListener('submit', function(e){
  var f = e.target.closest('form[data-like],form[data-did]'); if (!f) return; e.preventDefault(); if (!ST || LOGIN || RECBUSY) return;
  var k = f.dataset.like || f.dataset.did, id = f.dataset.id, y = like(k, id), d = $('#sheet'), day = f.elements.date.value; if (!y){ toast('이미 지워진 내용입니다'); d.close(); return; } if (!isD(day)){ toast('날짜를 넣어 주세요'); return; }
  if (f.dataset.like){
    var p = planOf({id:id}), tm = f.elements.time.value, old = clone(ST.events), nw = k === 'idea' ? addIdea(id) : null, back = function(){ ST.events = old; save('events'); if (nw){ ST.taste[nw.k] = ST.taste[nw.k].filter(function(z){ return z.id !== nw.id; }); save('taste'); } render(); }; if (nw) id = nw.id;
    if (p && p.date >= T0){ p.date = day; p.time = tm; } else ST.events = ST.events.concat([{id:uid('us-' + id + '-'), title:y.t, date:day, time:tm, type:'우리', who:'함께', memo:'', by:ME(), at:Date.now()}]);
    save('events'); d.close(); render(); toast(mdw(day) + ' 일정에 넣었습니다', back); return;
  }
  var was = clone(y.x), only = e.submitter && e.submitter.value === 'mark', tx = f.elements.text.value.trim(), files = chosen(f), btn = $('.acts .btn:last-child', f);
  if (!f._done){ f._done = true; markDid(k, y.x, day); }
  if (only){ d.close(); render(); toast('함께한 것으로 표시했습니다', function(){ var z = pick(k, id); if (z){ Object.keys(z).forEach(function(n){ delete z[n]; }); Object.assign(z, was); } save('taste'); render(); }); return; }
  f._id = f._id || uid('r'); f._memo = f._memo || {ok:{}};
  busyUp(btn, upload({id:f._id, fresh:true, date:day, type:files.length ? '사진' : '메모', text:y.t + (tx ? '\n' + tx : ''), value:'', link:'us:' + id}, [], files, btn, f._memo), function(){ d.close(); render(); });
});
function listOf(arr, row){ arr = arr || []; return arr.length ? '<ul class="list">' + arr.map(function(x){ return '<li>' + row(x) + '</li>'; }).join('') + '</ul>' : empty('아직 없습니다.'); }

/* ---------- 일정 ---------- */
var CD = '', CM = '';                                        // 달력에서 고른 날 · 보고 있는 달
function calAt(d){ CD = d; CM = d.slice(0, 7); SUB.calv = 'grid'; }
function byTime(a, b){ return (a.date + (a.time || '')) < (b.date + (b.time || '')) ? -1 : 1; }
/* 그날의 것: 앱 일정 · 구글 일정 · 할 일 기한(임신 중·출산 후) */
function dayBox(from, to){
  var o = {}, put = function(d, k, x){ if (d < from || d > to) return; (o[d] = o[d] || {ev:[], due:[]})[k].push(x); };
  (ST.events || []).forEach(function(e){ put(e.date, 'ev', e); });
  GC.items.forEach(function(x){ if (x.end < from || x.date > to) return; for (var d = x.date < from ? from : x.date; d <= x.end && d <= to; d = ymd(add(pd(d), 1))) put(d, 'ev', gEv(x, d)); });
  calItems().forEach(function(x){ put(x.date, 'due', x); });
  return o;
}
/* 다음 생리 예정만. 가임기는 「준비」에서만 보임 */
function perDay(){
  if (stage() !== 'prep' || our() && ourStep().k !== 'a') return function(){ return false; }; var c = cycleInfo(); if (c.none || c.s.late) return function(){ return false; };
  var a = ymd(c.next), b = ymd(add(c.next, c.plen - 1)); return function(d){ return d >= a && d <= b; };
}
function vCal(){
  if (!CD) calAt(T0); var v = curTab('calv', 'grid'), h = tabs('calv', [['grid','달력'],['list','목록']]);
  return h + (v === 'list' ? calList() : calGrid());
}
function calGrid(){
  var y = +CM.slice(0,4), m = +CM.slice(5), n = new Date(y, m, 0).getDate(), lead = new Date(y, m - 1, 1).getDay(), last = CM + '-' + String(n).padStart(2,'0'); gcMonth(CM);
  var box = dayBox(CM + '-01', last), per = perDay(), g = '', anyPer = false, anyDue = false, anyG = false, i;
  for (i = 0; i < 7; i++) g += '<span class="wd" aria-hidden="true">' + WD[i] + '</span>';
  for (i = 0; i < lead; i++) g += '<span></span>';
  for (i = 1; i <= n; i++){
    var d = CM + '-' + String(i).padStart(2,'0'), b = box[d] || {ev:[], due:[]}, p = per(d), w = (lead + i - 1) % 7, dot = b.ev.slice().sort(byTime).map(function(e){ return e.g ? 'g' : e.type === '병원' ? 'h' : 'o'; }).concat(b.due.map(function(){ return 'u'; }));
    anyPer = anyPer || p; anyDue = anyDue || b.due.length; anyG = anyG || dot.indexOf('g') >= 0;
    g += '<button class="' + (p ? 'per ' : '') + (d === T0 ? 'tdy ' : '') + (w === 0 ? 'sun' : '') + '" data-act="day" data-id="' + d + '" aria-pressed="' + (d === CD) + '"' + (d === T0 ? ' aria-current="date"' : '') + ' aria-label="' + m + '월 ' + i + '일 ' + WD[w] + '요일' + (d === T0 ? ' 오늘' : '') + (b.ev.length ? ', 일정 ' + b.ev.length + '개' : '') + (b.due.length ? ', 할 일 기한 ' + b.due.length + '개' : '') + (p ? ', 생리 예정' : '') + '">' + i +
      '<span class="dots">' + dot.slice(0, 3).map(function(x){ return '<i class="' + x + '"></i>'; }).join('') + (dot.length > 3 ? '<em>+</em>' : '') + '</span></button>';
  }
  var B = box[CD] || (CD.slice(0,7) === CM ? null : dayBox(CD, CD)[CD]) || {ev:[], due:[]}, ev = B.ev.slice().sort(byTime), hasG = ev.some(function(e){ return e.g; }), c = CD.split('-').map(Number);
  return card(y + '년 ' + m + '월', '<div class="mbar"><button data-act="mon" data-n="-1" aria-label="이전 달">‹</button>' + (CD === T0 && CM === T0.slice(0,7) ? '' : '<button data-act="day" data-id="' + T0 + '">오늘</button>') + '<button data-act="mon" data-n="1" aria-label="다음 달">›</button></div>' +
      '<div class="mon" role="group" aria-label="' + y + '년 ' + m + '월 달력">' + g + '</div><div class="legend"><span><b class="h"></b>병원</span><span><b class="o"></b>다른 일정</span>' + (anyG ? '<span><b class="g"></b>구글</span>' : '') + (anyDue ? '<span><b class="u"></b>할 일 기한</span>' : '') + (anyPer ? '<span><b class="lg-per"></b>생리 예정</span>' : '') + '</div>', '', 'mcal') +
    card(mdw(CD), (ev.length || B.due.length ? '<ul class="list">' + ev.map(function(e){ return evLi(e, true); }).join('') + B.due.map(function(x){ return '<li class="ev"><div class="d"><small>기한</small></div><div class="t"><div>' + esc(x.title.replace(/^\[할 일\] /, '')) + '</div>' + (x.desc ? '<small>' + esc(x.desc) + '</small>' : '') + '</div></li>'; }).join('') + '</ul>' : empty('이 날은 일정이 없습니다.')) +
      (hasG ? '<p class="fine">「구글」 일정은 <a href="https://calendar.google.com/calendar/r/day/' + c.join('/') + '" target="_blank" rel="noopener">구글 캘린더</a>에서 고칩니다.</p>' : '') +
      '<button class="btn wide" data-act="evnew" data-id="' + CD + '">이 날에 일정 넣기</button>', CD === T0 ? '오늘' : '');
}
function calList(){
  var past = curTab('calp', 'next') === 'past', all = (ST.events || []).concat(past ? GC.items.filter(function(x){ return x.end < T0; }).map(function(x){ return gEv(x); }) : gUp(T0)).sort(byTime);
  var list = all.filter(function(e){ return past ? e.date < T0 : e.date >= T0; }); if (past) list.reverse();
  var groups = {}, order = [];
  list.slice(0, LIM.cal || 60).forEach(function(e){ var k = e.date.slice(0, 7); if (!groups[k]){ groups[k] = []; order.push(k); } groups[k].push(e); });
  return '<button class="btn wide" data-act="evnew" data-id="' + T0 + '">일정 넣기</button>' + tabs('calp', [['next','다가오는 일정'],['past','지난 일정']]) +
    (order.length ? order.map(function(k){ return card(+k.slice(0,4) + '년 ' + (+k.slice(5)) + '월', '<ul class="list">' + groups[k].map(function(e){ return evLi(e, true); }).join('') + '</ul>'); }).join('') + moreBtn('cal', list.length, 60) : card(past ? '지난 일정' : '다가오는 일정', emptyArt('cal', '덕봇이 일정표를 비워 두고 기다리는 중입니다.')));
}
function openNew(d){
  var s = $('#sheet'); s.innerHTML = '<form class="frm" data-form="event"><h2>일정 넣기</h2><label class="w2">제목<input name="title" maxlength="120" required placeholder="예: 산부인과 진료"></label>' +
    '<label>날짜<input type="date" name="date" value="' + d + '" required></label><label>시간<input type="time" name="time"></label>' +
    '<label>누구' + whoSel('who', '함께', ['함께','아내','남편']) + '</label><label>종류<select name="type"><option>병원</option><option>행정</option><option>준비</option><option>우리</option><option>기타</option></select></label>' +
    '<p class="fine w2">가족 구글 캘린더에도 함께 들어갑니다.</p><div class="acts w2"><button type="button" class="btn ghost" data-act="dlgclose">취소</button><button class="btn">저장</button></div></form>';
  openDlg(s);
}
function monStep(n){ var d = new Date(+CM.slice(0,4), +CM.slice(5) - 1 + n, 1); CM = ymd(d).slice(0, 7); CD = CM === T0.slice(0,7) ? T0 : CM + '-01'; render(); }
(function(){ var x = null, y; document.addEventListener('touchstart', function(e){ var t = e.touches; x = t.length === 1 && e.target.closest && e.target.closest('.mon') ? t[0].clientX : null; y = t[0].clientY; }, {passive:true});
  document.addEventListener('touchend', function(e){ if (x === null) return; var t = e.changedTouches[0], a = t.clientX - x; x = null; if (Math.abs(a) > 60 && Math.abs(a) > 2 * Math.abs(t.clientY - y)) monStep(a < 0 ? 1 : -1); }); })();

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
    fileBtns() + '<button class="btn">저장</button></form>', '사진은 가족 드라이브에 저장');
  h += card('우리 기록', recs.length ? '<ul class="list recs">' + recs.map(function(r){
    var th = (r.photos || []).map(function(p, i){ return '<button class="th" data-act="photo" data-id="' + esc(r.id) + '" data-n="' + i + '" aria-label="' + (p.p || p.t ? '사진 크게 보기' : esc(p.n || '파일')) + '">' + (p.t && IMG[p.t] ? '<img alt="" src="' + IMG[p.t] + '">' : '<span class="file">' + esc(p.n || '사진') + '</span>') + '</button>'; }).join('');
    return '<li><div class="t">' + ed('rec', r.id, '<div>' + (r.value ? '<b>' + esc(r.value) + '</b>' + (r.text ? ' · ' : '') : '') + esc(r.text || (r.value ? '' : r.type)) + '</div><small>' + mdw(r.date) + ' · ' + esc(r.type) + (r.by ? ' · ' + esc(r.by) : '') + '</small>') + (th ? '<div class="thumbs">' + th + '</div>' : '') + '</div>' + delBtn('rdel', r.id, md(pd(r.date)) + ' ' + (r.text || r.type)) + '</li>'; }).join('') + '</ul>' + moreBtn('rec', all.length, 40) : emptyArt('album', '첫 기록을 남기면 덕봇이 앨범에 정리해 둡니다.'), all.length + '건');
  return h;
}

/* ---------- 더보기 ---------- */
function vMore(){
  var t = curTab('more', 'aid'), s = ST.settings, sg0 = stage(), h = tabs('more', [['aid','지원 제도'],['set','설정'],['old','보관'],['info','앱 정보']]);
  if (t === 'aid'){ h += vAid();
  } else if (t === 'set'){
    h += card('이 휴대폰', '<form class="frm" data-form="local"><label>누구의 휴대폰' + (ME() ? whoSel('me', ME()) : whoSel('me', '고르기', ['고르기','아내','남편'])) + '</label>' +
      '<label>밝기<select name="theme"><option value="auto">휴대폰 설정 따름</option><option value="paper">항상 낮</option><option value="night">항상 밤</option></select></label><label>글자 크기<select name="fs"><option value="100">보통</option><option value="112">크게</option><option value="125">아주 크게</option></select></label><label>화면 방향<select name="turn"><option value="auto">휴대폰 설정 따름</option><option value="lock">고정</option></select></label><button class="btn">저장</button></form>' + (localStorage.getItem('bb-m2') ? '' : '<p class="fine">예전에 설치한 앱이라 지금은 화면 방향을 고정해 두었습니다. 홈 화면의 쀼베이비를 지우고 다시 설치하면 휴대폰의 자동 회전 설정을 따릅니다.</p>'), '이 휴대폰에만 저장');
    h += card('테마', [['day','낮'],['nite','밤']].map(function(x, i){ var cur = skinOf('bb-' + x[0]); return '<h3 id="sk-' + x[0] + '">' + x[1] + '에 쓸 테마</h3><div class="skins" role="group" aria-labelledby="sk-' + x[0] + '">' + Object.keys(SKINS).map(function(k){ var sc = thumb(k, !!i); return '<button data-act="skin" data-n="' + x[0] + '" data-id="' + k + '" aria-pressed="' + (cur === k) + '"><i style="background-color:' + SKINS[k].bg[i] + (sc ? ';background-image:url(' + sc + ')' : '') + '"></i>' + SKINS[k].n + '</button>'; }).join('') + '</div>'; }).join('') + '<p class="fine">지금은 ' + (isNight() ? '밤' : '낮') + ' 화면입니다. 낮과 밤은 위의 「밝기」를 따릅니다.' + (sg0 === 'rest' ? ' 쉬어 가기에서는 종이로 보입니다.' : '') + '</p>', '이 휴대폰에만 저장');
    var sg = stage(), preg = s.stage === 'preg';
    h += card('지금 화면', '<p class="now">' + STAGES[sg] + '</p>' +
      (sg === 'prep' || sg === 'rest' ? '<button class="btn ghost wide" data-act="stage" data-id="preg">임신을 확인했어요</button>' : '') + (sg === 'preg' ? '<button class="btn ghost wide" data-act="stage" data-id="born">만났어요</button>' : '') +
      (sg === 'rest' ? '<button class="btn ghost wide" data-act="stage" data-id="prep">준비 화면으로 돌아가기</button>' : '') + (sg === 'prep' && PRIV.our ? '<button class="btn ghost wide" data-act="ouron">「' + esc(PRIV.our.name) + '」 ' + (our() ? '끄고 주기 화면 보기' : '켜기') + '</button>' : '') + (sg === 'prep' ? '<button class="lnk" data-act="stage" data-id="rest">잠시 쉬어 가기</button>' : ''), '부부 공유');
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
    if (sg0 === 'prep' && PRIV.recovery) h += '<details class="card"' + (LIM.recd ? ' open' : '') + '><summary data-act="recd">지난 기록</summary><div class="past">' + recCard() + '</div></details>';
    h += butler('옛 화면은 닫아 두었습니다. 넣어 두신 자료는 가족 시트에 그대로 있습니다.', '기본');
    h += card('시트에 보관만 하는 것', '<ul class="list">' + [['조리원 후보 점수·후기','가족 시트의 「조리원」 「조리원점수」 「우리후기」'],['옛 체크리스트·휴직 계산값','새 화면은 이번 주 할 일과 날짜 3개로 대신함']]
      .map(function(x){ return '<li><div class="t"><div>' + x[0] + '</div><small>' + x[1] + '</small></div></li>'; }).join('') + '</ul>');
  } else {
    h += logHtml(); if (logKey() && PRIV.log[0][0] === CFG.ver) localStorage.setItem('bb-log', logKey());
    h += card('앱 정보', '<p class="fine">쀼베이비 새 원본 ' + esc(CFG.ver || '13.2') + '판(' + esc(CFG.build || '') + ') · 그림: Gemini 생성(두리) · 덕봇 그림: 직접 제작<br>저장: 가족 구글 시트 · 사진: 가족 드라이브 · 건강 기록은 가족 시트에만 저장<br>글꼴: 고운돋움·주아·나눔손글씨 펜 (SIL 오픈 폰트 라이선스)</p>');
    var bk = ST.backup;
    h += card('백업과 되살리기', '<p class="fine">' + (bk && bk.at ? '마지막 백업 ' + mdw(ymd(new Date(bk.at))) + ' · 사진 ' + bk.photos + '장 확인' + (bk.miss ? ' · <b>드라이브에서 찾지 못한 사진 ' + bk.miss + '장</b>' : '') : '가족 시트를 매주 한 번 자동으로 복사합니다. 사진 점검 결과는 다음 백업 뒤에 보입니다.') + '</p>' +
      '<details><summary>자료가 사라졌을 때</summary><ul class="list"><li><div class="t"><div>글·일정·기록</div><small>가족 드라이브 「쀼베이비 → 백업」에서 날짜가 붙은 시트를 열어 필요한 줄을 지금 시트에 복사</small></div></li><li><div class="t"><div>사진</div><small>가족 드라이브 휴지통에서 30일 안에 복원. 휴지통까지 비운 사진은 되살릴 수 없음</small></div></li></ul></details>');
  }
  return h;
}

/* ---------- 지원 제도 ---------- [언제, 이름, 얼마, 어디서·조건, 근거 주소, 다시 볼 날] · 확인일 2026-12-26 · 정부·지자체 원문만 */
var HS1 = 'https://www.hscity.go.kr/www/partInfo/femaleFamily/Welfare1/Welfare1_1.jsp', HS2 = 'https://www.hscity.go.kr/www/partInfo/femaleFamily/Welfare1/Welfare1_2.jsp',
  CAP = 'https://www.law.go.kr/%ED%96%89%EC%A0%95%EA%B7%9C%EC%B9%99/%EC%B6%9C%EC%82%B0%EC%A0%84%ED%9B%84%ED%9C%B4%EA%B0%80%EA%B8%89%EC%97%AC%EB%93%B1%EC%83%81%ED%95%9C%EC%95%A1%EA%B3%A0%EC%8B%9C';
var AID = [['임신 중', [
  ['임신 확인 뒤','임신·출산 진료비','100만원','국민행복카드 바우처 · 카드사·건강보험공단', HS1, '2027-02-01'],
  ['11주 6일까지 · 16주부터','엽산제 · 철분제','무료','동탄구보건소 · 정부24', HS1, '2027-02-01'],
  ['6~12주 전 · 34주부터','기초 검사 · 막달 검사','보건소 검사','동탄구보건소 · 임신확인서와 신분증', HS1, '2027-02-01'],
  ['11~18주 검사','태아 검사비','최대 10만원','검사 뒤 6개월 안 · 국민행복카드와 함께 받을 수 없음', HS1, '2027-02-01'],
  ['9월 21일~4월 30일','독감 예방접종','무료','지정 의료기관 · 주수와 관계없이', 'https://nip.kdca.go.kr/irhp/mngm/goVcntMngm.do?menuLv=3&menuCd=333', '2027-05-01'],
  ['분만 뒤 6개월 안','고위험 임산부 의료비','최대 300만원','보건소 · e보건소', HS1, '2027-02-01']]],
 ['태어난 뒤', [
  ['태어난 뒤 1년, 4번','아이맞이지원금(첫째)','1,000만원','2027년 1월 1일 출생아부터 · 7월 시행 · 예산 확정, 법 공포는 확인 전', 'https://www.korea.kr/news/policyNewsView.do?newsId=148977274', '2027-07-01'],
  ['13세 전까지','아동기본수당','월 20만원','0~1세 가정보육은 월 30만원 추가 · 예산 확정, 법 공포는 확인 전', 'https://www.korea.kr/news/policyNewsView.do?newsId=148977274', '2027-07-01'],
  ['태어난 뒤 1년 안','화성시 출산지원금(첫째)','100만원','부모 중 한 명이 180일 전부터 화성시 거주 · 행정복지센터·정부24', HS2, '2027-02-01'],
  ['예정일 40일 전~출산 뒤 60일','방문형 산후관리','일부 본인 부담','기준중위소득 150% 이하 · 출산 뒤 90일 안에 사용 · 보건소·복지로', HS2, '2027-02-01']]],
 ['회사 · 고용보험', [
  ['12주 안 · 32주 뒤','임신기 근로시간 단축','하루 2시간','임금 그대로 · 회사에 신청', 'https://www.law.go.kr/법령/근로기준법', '2027-07-01'],
  ['출산 앞뒤 90일','출산전후휴가 급여(아내)','90일 최대 660만원','고용24', CAP, '2027-01-01'],
  ['예정일 50일 전~출산 뒤 120일','배우자 휴가(남편)','20일 유급','정부 급여는 최대 168만 4,210원 · 고용24', CAP, '2027-01-01'],
  ['휴직 1~3개월째','육아휴직 급여','월 최대 250만원','4~6개월째 월 최대 200만원 · 부모가 함께 쓰면 달라짐 · 고용24', 'https://law.go.kr/lsLinkCommonInfo.do?lsJoLnkSeq=1024031967', '2027-02-01']]]];
function vAid(){
  var o = 0, box = function(t, l, src, sub){ return card(t, '<ul class="list aid">' + l.map(function(x){ var old = T0 >= x[5]; if (old) o++;
    return '<li' + (old ? ' class="old"' : '') + '><div class="t"><small>' + esc(x[0]) + '</small><div>' + esc(x[1]) + ' <b>' + esc(x[2]) + '</b></div><small>' + esc(x[3]) + (old ? ' · <em>다시 확인 필요</em>' : '') + ' · <a href="' + esc(x[4]) + '" target="_blank" rel="noopener">' + src + '</a></small></div></li>'; }).join('') + '</ul>', sub); };
  var g = (our() ? box(our().name, our().aid, '근거') : '') + AID.map(function(g){ return box(g[0], g[1], '근거'); }).join('') + (PRIV.co ? box('남편 회사', PRIV.co, '회사 안내', '회사 로그인 필요') : '');
  return '<p class="fine">2026년 12월 26일에 정부·화성시 원문' + (PRIV.co ? '과 회사 안내로' : '으로') + ' 확인한 내용입니다.' + (o ? ' 흐리게 보이는 ' + o + '가지는 기준이 바뀔 때가 지나 다시 확인해야 합니다.' : '') + ' 신청 전에 링크에서 최신 내용을 확인하세요.</p>' + g;
}

/* ---------- 그리기 ---------- */
/* 넓은 화면(폴드8 펼침): 왼쪽 입력 · 오른쪽 목록 2열. 좁은 화면은 순서 그대로 한 줄 */
var ADDF = 'form[data-form="rec"],form[data-form="health"],form[data-form="coffee"],form[data-form="want"],form[data-form="note"]';
function cols(h){
  var t = document.createElement('template'); t.innerHTML = h; var k = [].slice.call(t.content.children), i = 0, isC = function(e){ return e.classList.contains('card'); };
  while (k[i] && !isC(k[i])) i++;
  var rest = k.slice(i), cs = rest.filter(isC); if (cs.length < 2) return '<div class="page one">' + h + '</div>';
  var cutAt = $(ADDF, cs[0]) ? rest[1] : cs[Math.ceil(cs.length / 2)], j = rest.indexOf(cutAt), s = function(a){ return a.map(function(e){ return e.outerHTML; }).join(''); };
  return '<div class="page">' + s(k.slice(0, i)) + '<div class="two"><div>' + s(rest.slice(0, j)) + '</div><div>' + s(rest.slice(j)) + '</div></div></div>';
}
var VIEWS = {home:vHome, prep:vPrep, taste:vTaste, cal:vCal, rec:vRec, more:vMore};
function keep(){ $$('#view form[data-form]').forEach(function(f){ if (f._ed) DRAFT[f.dataset.form] = f; }); }
function render(){
  if (!ST || LOGIN) return;
  if (QUICK){ QUICK = false; var qs = stage(); VIEW = qs === 'born' ? 'rec' : 'prep'; if (qs !== 'born') SUB.prep = qs === 'prep' ? 'cycle' : 'health'; }      // 아이콘 바로 가기 「빠른 기록」
  if (SUB.more === 'note'){ if (VIEW === 'more') VIEW = 'taste'; SUB.more = 'aid'; }
  keep(); theme(); document.body.dataset.v = VIEW; document.body.classList.toggle('sc', !!scene()); document.body.style.setProperty('--sc', scene() ? 'url(' + scene() + ')' : 'none');
  var y = scrollY, act = document.activeElement, at = act && act.closest('#view') && !act.form ? ['act','id','go','tab','n','k'].map(function(k){ return act.dataset[k] === undefined ? '' : '[data-' + k + '=' + JSON.stringify(act.dataset[k]) + ']'; }).join('') : '', tb = $('#view .tabs'), tx = tb ? tb.scrollLeft : 0;
  $('#view').innerHTML = VIEW === 'home' ? VIEWS[VIEW]() : cols(VIEWS[VIEW]());
  $$('.nav button').forEach(function(b){ b.setAttribute('aria-current', b.dataset.view === VIEW ? 'page' : 'false'); if (b.dataset.view === 'prep') b.lastChild.textContent = stage() === 'prep' ? '준비' : '건강'; });
  var sk = VIEW === 'cal' ? 'cal' : VIEW === 'rec' ? 'rec' : VIEW === 'taste' ? 'note' : VIEW === 'prep' && SUB.prep === 'health' ? 'health' : ''; if (sk && !document.hidden) markSeen(sk);
  var nw = news(); $$('.nav button').forEach(function(b){ var on = nw.some(function(x){ return x.v === b.dataset.view; }); b.classList.toggle('dot', on); if (on) b.title = '새 소식'; else b.removeAttribute('title'); });
  var th = $('select[name="theme"]'); if (th){ th.value = localStorage.getItem('bb-theme') || 'auto'; $('select[name="fs"]').value = localStorage.getItem('bb-fs') || '100'; $('select[name="turn"]').value = localStorage.getItem('bb-turn') || 'auto'; }
  if (SHARE) openShare();
  $$('#view form[data-form]').forEach(function(f){ var d = DRAFT[f.dataset.form]; if (d) f.replaceWith(d); });
  if (act && act !== document.body && document.contains(act) && act.closest('#view')) act.focus({preventScroll:true}); else if (at){ var ae = $('#view ' + at); if (ae) ae.focus({preventScroll:true}); }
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
  if (e.target.name === 'kind') $$('[data-when]', f).forEach(function(l){ l.hidden = l.dataset.when !== e.target.value; });
}); });
document.addEventListener('change', function(e){ if (e.target.type !== 'file' || !e.target.closest('.picks')) return; var f = e.target.form, n = chosen(f), p = $('.picked', f); p.hidden = !n.length; p.textContent = n.length ? '고른 파일 ' + n.length + '개: ' + n.map(function(x){ return x.name; }).join(', ').slice(0, 80) : ''; });
document.addEventListener('toggle', function(e){ var m = e.target.matches && e.target.matches('#view details.card') && $('summary', e.target).textContent.match(/^(.+) \d+가지$/); if (m) LIM['d_' + m[1]] = e.target.open; }, true);
function sent(f){ f._ed = false; delete DRAFT[f.dataset.form]; }
function go(v, sub){ if (LOGIN || !ST) return; tick(); keep(); var from = VIEW; VIEW = v; if (v === 'cal' && from !== 'cal') calAt(T0); if (sub){ var a = sub.split(':'); SUB[a[0] === v ? v : a[0]] = a[1]; } hist(from); render(); scrollTo(0, 0); }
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
function openDlg(d){ if (d.open){ d.scrollTop = 0; return; } d._pop = false; history.pushState({v:VIEW, s:SUB[VIEW] || '', h:(history.state || {}).h, d:1}, ''); d.showModal(); }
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
  wish: {t:'이름 고치기', key:'taste', list:function(){ return ST.taste.wish; }, f:[['title','이름',inp('maxlength="60" required'),1],['kind','무엇',opt(['가기','하기'])]]},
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
    (k === 'rec' ? ((x.photos || []).length ? '<div class="w2 pics">' + x.photos.map(function(p){ return '<label class="ck">' + (p.t && IMG[p.t] ? '<img alt="" src="' + IMG[p.t] + '">' : '<span class="file">' + esc(p.n || '파일') + '</span>') + '<input type="checkbox" name="cut" value="' + esc(p.o) + '"> 빼기</label>'; }).join('') + '</div>' : '') + fileBtns() : '') +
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
  if (RECBUSY) return; var ph = $('#sheet')._was.photos || [], cut = $$('[name=cut]:checked', f).map(function(e){ return e.value; }), btn = $('.acts .btn:last-child', f); f._memo = f._memo || {ok:{}};
  busyUp(btn, upload({id:x.id, date:n.date, type:n.type, text:n.text, value:n.value, metric:x.metric, cat:x.cat, link:x.link, known:ph.map(function(p){ return p.o; })}, ph.filter(function(p){ return cut.indexOf(p.o) < 0; }).map(function(p){ return {o:p.o}; }), chosen(f), btn, f._memo), function(){ $('#sheet').close(); render(); });
}
/* ---------- 사진 올리기: 한 장씩 보내고 몇 장째인지 보임. 끊기면 이미 올린 장은 건너뛰고 이어서 보냄 */
function chosen(f){ return [].concat.apply([], ['cam','files'].map(function(n){ return f.elements[n] ? [].slice.call(f.elements[n].files) : []; })).slice(0, 10); }
function fkey(f){ return [f.name, f.size, f.lastModified].join('|').slice(-80); }
var NOPREV = 0;
function pack(f){
  if (f.size > 25 * 1048576) return Promise.reject({say:'「' + f.name + '」이 25MB보다 큽니다. 더 작은 파일로 골라 주세요.'});
  var isImg = /^image\//.test(f.type) || /\.(heic|heif)$/i.test(f.name);
  return b64(f).then(function(b){ return (isImg ? decode(f) : Promise.resolve(null)).then(function(im){ if (isImg && !im) NOPREV++; return {name:f.name, mime:f.type, b64:b, k:fkey(f), prev:im ? draw(im, 1024) : '', thumb:im ? draw(im, 240) : ''}; }); });
}
function upload(rec, keep, files, btn, memo){
  var todo = files.filter(function(f){ return !memo.ok[fkey(f)]; }), n = files.length; NOPREV = 0;
  var step = function(){
    var f = todo.shift(), k = f && fkey(f), t = f ? '사진 ' + (n - todo.length) + '/' + n + ' 올리는 중…' : '저장 중…'; if (btn) btn.textContent = t; setSync(t);
    return (f ? pack(f) : Promise.resolve(null)).then(function(x){
      var o = memo.r, r = Object.assign({}, rec); if (o){ r.fresh = false; r.known = o.photos.map(function(p){ return p.o; }); }
      return api('recSave', {rec:r, keep:o ? o.photos.map(function(p){ return {o:p.o}; }) : keep, add:x ? [x] : [], by:ME()});
    }).then(function(r){
      if (!r || !r.records) throw {say:r && r.message};
      memo.r = r.rec; RECSEQ++; seen(r); ST.records = r.records; persist();
      if (f){ if (memo.ok['+' + k] || r.rec.photos.some(function(p){ return p.k === k; })) memo.ok[k] = 1; else { memo.ok['+' + k] = 1; todo.unshift(f); } }
      return todo.length ? step() : r;
    });
  };
  return step();
}
function busyUp(btn, job, ok){
  RECBUSY = true; btn.disabled = true;
  var end = function(t){ RECBUSY = false; btn.disabled = false; btn.textContent = '저장'; idle(); toast(t); };
  return job.then(function(){ end(NOPREV ? '저장했습니다. ' + NOPREV + '장은 미리보기를 만들 수 없는 형식이라 원본만 드라이브에 있습니다. 카메라 설정에서 「고효율 사진」을 끄면 다음부터 보입니다.' : '저장했습니다'); ok(); if (STALE) check(); })
    .catch(function(e){ end(e && e.say ? e.say : e && e.message === 'file' ? '사진을 읽지 못했습니다. 다시 골라 주세요.' : '연결이 끊겼습니다. 이 화면을 그대로 두고 다시 누르면 이어서 보냅니다.'); });
}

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
var DELS = {evdel:'events', hdel:'health', cdel:'coffee', fdel:'foods', wdel:'weekend', vdel:'videos', wsdel:'wish', ddel:'dreams', ndel:'note'}, PENDEL = {};
function dropItem(a, id){
  var c = EDITS[DELS[a]], x = pick(DELS[a], id), l = c.list(), i = l.indexOf(x); if (!x) return;
  l.splice(i, 1); save(c.key); render();
  toast('「' + String(x.title || x.name || x.place || x.bean || x.text || '커피').slice(0, 14) + '」을(를) 지웠습니다', function(){ var m = c.list(); if (!m.some(function(y){ return y.id === id; })) m.splice(Math.min(i, m.length), 0, x); save(c.key); render(); });
}
/* 기록은 사진까지 지워지므로 되돌릴 시간이 지난 뒤에 실제로 지움 */
function dropRec(id){
  var run = function(quick){ var p = PENDEL[id]; if (!p || p.sent) return; p.sent = true; clearTimeout(p.t);
    api('recDel', {id:id}, quick).then(function(r){ if (!r || !r.records) throw 0; RECSEQ++; seen(r); ST.records = r.records; delete PENDEL[id]; persist(); if (VIEW === 'rec') paint(); })
      .catch(function(){ delete PENDEL[id]; if (VIEW === 'rec') paint(); toast('기록을 지우지 못했습니다. 연결을 확인하고 다시 눌러 주세요.'); }); };
  PENDEL[id] = {run:run, t:setTimeout(run, 7200)}; render();
  toast('기록을 지웠습니다', function(){ var p = PENDEL[id]; if (p && !p.sent){ clearTimeout(p.t); delete PENDEL[id]; render(); } });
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
  tick();
  if (a === 'undo'){ var u = UNDO; UNDO = null; $('#toast').classList.remove('on', 'act'); if (u) u(); return; }
  if (a === 'dlgclose'){ b.closest('dialog').close(); return; }
  if (a === 'stage'){ openStage(id); return; }
  if (a === 'recd'){ LIM.recd = !LIM.recd; return; }
  if (a === 'askadd'){ var ta = b.form.elements.ask; ta.value = [ta.value.trim()].concat(asksLeft(ta.value)).filter(Boolean).join('\n'); if (b.nextElementSibling && b.nextElementSibling.matches('.fine')) b.nextElementSibling.remove(); b.remove(); return; }
  if (a === 'ouron'){ if (our()) ST.plan.our.off = true; else delete ST.plan.our.off; save('plan'); render(); toast(our() ? '「' + our().name + '」를 켰습니다' : '주기 화면으로 바꿨습니다'); return; }
  if (a === 'meddel' || a === 'ouragain'){
    var o0 = clone({plan:ST.plan, prep:ST.prep, events:ST.events}), ks0 = a === 'meddel' ? ['plan'] : ['plan','prep','events'];
    if (a === 'meddel') ST.plan.our.meds = ST.plan.our.meds.filter(function(m){ return m.id !== id; }); else ourClear(true);
    delete DRAFT.our; ks0.forEach(save); $$('#view form[data-form=our]').forEach(function(f){ f._ed = false; }); render(); if (a === 'ouragain') scrollTo(0, 0);
    toast(a === 'meddel' ? '약 시간을 지웠습니다' : '처음 단계로 바꿨습니다', function(){ ks0.forEach(function(k){ ST[k] = o0[k]; save(k); }); render(); }); return; }
  if (a === 'reload'){ location.reload(); return; }
  if (a === 'edit'){ openEdit(b.dataset.k, id); return; }
  if (a === 'visit'){ openVisit(id); return; }
  if (a === 'hush'){ duckHush(id); render(); duckToast(id === 'one' ? '기본' : '기쁨', id === 'one' ? '내일 다시 말씀드리겠습니다.' : '잘 챙기셨습니다.'); return; }
  if (a === 'skin'){ localStorage.setItem('bb-' + b.dataset.n, id); theme(); render(); toast(SKINS[id].n + ' 테마로 바꿨습니다'); return; }
  if (a === 'day'){ calAt(id); render(); return; }
  if (a === 'mon'){ monStep(+b.dataset.n); return; }
  if (a === 'evnew'){ openNew(id); return; }
  if (a === 'ans'){ var q0 = pick('note', id); if (q0){ q0.ans = b.dataset.n; save('note'); render(); toast('답을 전했습니다', function(){ q0 = pick('note', id); if (q0) q0.ans = ''; save('note'); render(); }); } return; }
  if (a === 'photo'){ openPhoto(id, +b.dataset.n); return; }
  if (a === 'pv'){ stepPhoto(+b.dataset.n); return; }
  if (a === 'morelist'){ LIM[id] = +b.dataset.n; render(); return; }
  if (DELS[a]){ var dg = b.closest('dialog'); if (dg) dg.close(); dropItem(a, id); return; }
  if (a === 'like'){ openLike(b.dataset.k, id); return; }
  if (a === 'did'){ openDid(b.dataset.k, id); return; }
  if (a === 'sugnext'){ var sn = sugst(); sugset(sn.n + 1, sn.f); render(); return; }
  if (a === 'tmon'){ MONB = Math.min(0, MONB + +b.dataset.n); LIM.tog = 0; render(); return; }
  if (a === 'sugf'){ sugset(0, id); render(); return; }
  if (a === 'sugadd'){ var ni = addIdea(id); render(); toast('목록에 담았습니다', function(){ ST.taste[ni.k] = ST.taste[ni.k].filter(function(z){ return z.id !== ni.id; }); save('taste'); render(); }); return; }
  if (a === 'sugskip' || a === 'sugback'){ var s0 = clone(ST.taste.skip); ST.taste.skip = a === 'sugback' ? [] : s0.concat([{id:id}]); save('taste'); render(); toast(a === 'sugback' ? '뺀 추천을 되돌렸습니다' : '앞으로 권하지 않겠습니다', function(){ ST.taste.skip = s0; save('taste'); render(); }); return; }
  if (a === 'again'){ var ag = pick(b.dataset.k, id); if (ag){ ag.done = false; if (b.dataset.k !== 'dreams') ag.on = ''; save('taste'); render(); toast('목록으로 되돌렸습니다'); } return; }
  if (a === 'rdel'){ dropRec(id); return; }
  if (a === 'retry'){ retryAll(); return; }
  if (a === 'discard'){ if (window.confirm('저장하지 못한 변경을 버리고 마지막으로 저장된 내용으로 돌아갈까요?')){ Object.keys(FAIL).forEach(function(k){ ST[k] = clone(BASE[k]); delete DIRTY[k]; delete FAIL[k]; clearTimeout(SAVE_T[k]); }); norm(); bar(); idle(); render(); STALE = true; check(); } return; }
  if (a === 'startnow'){ addStart(T0); return; }
  var untodo = function(){ delete ST.prep.todo[id]; save('prep'); render(); };
  if (a === 'todo'){ ST.prep.todo = ST.prep.todo || {}; if (ST.prep.todo[id]) delete ST.prep.todo[id]; else { ST.prep.todo[id] = true; if (todoSet().length && todoSet()[0][1].some(function(t){ return t[0] === id; })) duckToast('기쁨', '하나 마쳤습니다.', untodo); else toast('확인했습니다', untodo); } save('prep'); render(); return; }
  if (a === 'logout'){ if ((Object.keys(DIRTY).length || Object.keys(BUSY).length) && !window.confirm('아직 저장하지 못한 내용이 있습니다. 그래도 로그아웃할까요?')) return; var out = function(){ NOKEEP = true; wipe(); localStorage.removeItem('bb-seen'); localStorage.removeItem('bb-sug'); localStorage.removeItem('bb-wx'); localStorage.removeItem('bb-log'); localStorage.removeItem('bb-duck'); localStorage.removeItem('bb-calclean'); localStorage.removeItem('bb-token'); location.reload(); }; api('logout').then(out, out); return; }
  if (a === 'startdel'){ ST.prep.starts = (ST.prep.starts || []).filter(function(d){ return d !== id; }); save('prep'); render(); toast(mdw(id) + ' 기록을 지웠습니다', function(){ if (ST.prep.starts.indexOf(id) < 0) ST.prep.starts = ST.prep.starts.concat([id]).sort(); save('prep'); render(); }); return; }
  render();
});
function addStart(d){
  var s = (ST.prep.starts || []).filter(isD);
  if (d > T0){ toast('아직 오지 않은 날짜입니다. 날짜를 확인해 주세요.'); return false; }
  if (s.indexOf(d) >= 0){ toast('이미 기록한 날짜입니다'); return true; }
  var near = s.filter(function(x){ return Math.abs(diff(pd(x), pd(d))) < 15; })[0];
  if (near && !window.confirm(mdw(near) + ' 기록과 ' + Math.abs(diff(pd(near), pd(d))) + '일 차이입니다. 이 날짜로 바꿀까요?')) return false;
  ST.prep.starts = s.filter(function(x){ return x !== near; }).concat([d]).sort(); save('prep'); render(); toast('시작일을 기록했습니다'); return true;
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
  if (to === 'preg' && our()){ txt = our().preg; f = '<label>병원에서 들은 예정일<input type="date" name="dueFix" min="' + T0 + '"></label><label>다음 진료 날짜(선택)<input type="date" name="visit" min="' + T0 + '"></label>'; }
  else if (to === 'preg'){}
  else if (to === 'born'){ t = '만났어요'; txt = '날짜만 넣어도 됩니다. 나머지는 나중에 기록에서 고칠 수 있습니다.'; ok = '저장';
    f = '<label>태어난 날<input type="date" name="birth" value="' + T0 + '" max="' + T0 + '" required></label><label>시각<input type="time" name="time"></label><label>몸무게<input name="kg" inputmode="decimal" maxlength="8" placeholder="예: 3.2"></label><label>이름·태명<input name="nick" maxlength="20" value="' + esc(ST.settings.nick) + '"></label><label class="w2">첫 사진(선택)<input type="file" name="files" accept="image/*"></label>'; }
  else if (to === 'rest' && ST.settings.stage === 'preg'){ t = '이번은 여기까지'; txt = '화면을 쉬어 가기로 바꿉니다. 태명과 날짜는 「보관」으로 옮기고, 앱이 가족 캘린더에 넣은 앞으로의 기한은 지웁니다. 두 분이 직접 넣은 일정은 그대로 둡니다.';
    if (PRIV.recKey) f = '<label class="w2">' + esc(L[0] || '기준일') + '(선택)<input type="date" name="d0" max="' + T0 + '"></label><p class="fine w2">넣으면 신청 기한이 가까울 때 알려 드립니다. 나중에 넣어도 됩니다.</p>'; }
  else if (to === 'rest'){ t = our() ? '이번에는 쉬기' : '잠시 쉬어 가기'; txt = our() ? our().rest : '다음 일정과 한마디만 보입니다. 넣어 둔 내용은 그대로 있고, 언제든 돌아올 수 있습니다.'; }
  else { t = '준비 화면으로 돌아가기'; txt = '주기와 할 일이 다시 보입니다.'; }
  d.innerHTML = '<form class="frm" data-stage="' + to + '"><h2>' + t + '</h2><p class="w2">' + txt + '</p>' + f + '<div class="acts w2"><button type="button" class="btn ghost" data-act="dlgclose">취소</button><button class="btn">' + ok + '</button></div></form>';
  openDlg(d);
}
document.addEventListener('submit', function(e){
  var f = e.target.closest('form[data-stage]'); if (!f) return; e.preventDefault(); if (!ST || LOGIN) return;
  tick(); var to = f.dataset.stage, v = {}; [].slice.call(f.elements).forEach(function(x){ if (x.name) v[x.name] = x.type === 'file' ? [].slice.call(x.files) : x.value.trim(); });
  var s = ST.settings, viaOur = our(), err = to === 'preg' ? (viaOur ? (v.dueFix ? dateErr({dueOn:true, dueFix:v.dueFix}, 28) : '') : dateErr(v, s.cycle || 28)) : to === 'born' && (!isD(v.birth) || v.birth > T0) ? '태어난 날을 확인해 주세요.' : v.d0 > T0 ? '날짜를 확인해 주세요.' : ''; if (err){ toast(err); return; }
  var old = clone({settings:s, prep:ST.prep, health:ST.health, story:ST.story, plan:ST.plan, events:ST.events}), was = s.stage, ending = to === 'rest' && was === 'preg', say, vid = '';
  if (to === 'preg'){ keepPast(); ['nick','dueFix','birth'].forEach(function(k){ s[k] = ''; }); s.dueOn = false; s.lmp = v.lmp || ''; if (viaOur && v.dueFix){ s.dueFix = v.dueFix; s.dueOn = true; } if (viaOur) ourClear(false); s.stage = 'preg'; s.due = dueDate(); say = '화면을 바꿨습니다. 천천히 하셔도 됩니다.';
    if (isD(v.visit)){ vid = uid('e'); ST.events = ST.events.concat([{id:vid, title: viaOur ? '병원 약속' : '첫 진료', date:v.visit, time:'', type:'병원', who:'함께', memo:'', by:ME(), at:Date.now()}]); save('events'); } }
  else if (to === 'born'){ s.birth = v.birth; if (v.nick) s.nick = v.nick; say = '만난 날을 저장했습니다.'; }
  else if (ending){ keepPast(); ['nick','lmp','dueFix','birth','due'].forEach(function(k){ s[k] = ''; }); s.dueOn = false; s.stage = 'rest'; if (PRIV.recKey && v.d0){ ST.health[PRIV.recKey] = v.d0; } say = '화면을 바꿨습니다.'; }
  else { if (viaOur && to === 'rest') ourClear(true); s.stage = to; say = '화면을 바꿨습니다.'; }
  var ks = to === 'preg' || ending ? ['settings','prep','health','story','plan'] : viaOur ? ['settings','prep','plan'] : ['settings']; if (viaOur) ks.push('events'); STAGED = Date.now(); ks.forEach(save); if (ending) localStorage.setItem('bb-calclean', String(Date.now() + 8000));
  $('#sheet').close(); VIEW = 'home'; history.replaceState({v:'home', s:'', h:(history.state || {}).h}, ''); render(); scrollTo(0, 0); setTimeout(calClean, 8500);
  toast(say, function(){ ks.forEach(function(k){ ST[k] = old[k]; save(k); }); if (vid && !viaOur){ ST.events = ST.events.filter(function(x){ return x.id !== vid; }); save('events'); } localStorage.removeItem('bb-calclean'); render(); });
  if (to === 'born' && (v.time || v.kg || v.files.length)){
    var kg = v.kg ? v.kg.replace(',', '.').replace(/kg$/i, '').trim() + 'kg' : '', rid = uid('r');
    upload({id:rid, fresh:true, date:v.birth, type:v.files.length ? '사진' : '메모', text:'두리를 만난 날' + (v.time ? ' · ' + v.time : ''), value:kg}, [], v.files, null, {ok:{}})
      .then(function(){ idle(); paint(); }).catch(function(){ idle(); toast('시각·몸무게·사진은 저장하지 못했습니다. 「기록」에서 다시 남겨 주세요.'); });
  }
});
/* 지난 기록을 「보관」으로 옮기고 비움 → 다음에 섞이지 않음 */
function keepPast(){
  var s = ST.settings, H = ST.health, L = PRIV.recLabels || [], b = privDate(), p = []; ST.plan.lv = {};
  if (s.stage === 'preg'){ if (s.nick) p.push('태명 ' + s.nick); if (dueDate()) p.push('예정일 ' + dueDate()); }
  if (b) p.push((L[0] || '기준일') + ' ' + b); if (H.tryFrom) p.push((L[1] || '가능일') + ' ' + H.tryFrom); privDues().forEach(function(x){ if (x.left > 0 && !x.done) p.push(x.t + ' ' + ymd(x.d) + '까지'); });
  if (p.length){ var from = s.stage === 'preg' && isD(s.lmp) ? s.lmp : b && b < T0 ? b : T0; ST.story.chapters = (ST.story.chapters || []).concat([{id:uid('ch-'), title:'지난 기록', from:from, to:T0, note:p.join(' · ')}]); }
  if (PRIV.recKey) H[PRIV.recKey] = ''; H.tryFrom = ''; H.recDone = false;
  privTodo().concat((PRIV.our || {}).todo || [], TODO_PREG[0][1], TODO_BORN[0][1], (PRIV.coTodo || {}).preg || [], (PRIV.coTodo || {}).born || []).forEach(function(t){ delete (ST.prep.todo || {})[t[0]]; });
}
/* 「이번은 여기까지」 뒤 가족 캘린더의 앞으로 자동 기한 지우기. 실패하면 다음에 다시 */
var CALB = false;
function calClean(){ var t = +localStorage.getItem('bb-calclean'); if (DEMO || !t || t > Date.now() || CALB || LOGIN) return; CALB = true;
  api('calSync', {items:[], hash:'none', force:true}).then(function(r){ CALB = false; if (!r || r.ok === false) return; localStorage.removeItem('bb-calclean'); ST.calHash = 'none'; if (r.removed) toast('캘린더의 앞으로 기한도 정리했습니다.'); }).catch(function(){ CALB = false; }); }

/* 임신 중·출산 후의 중요한 기한을 가족 캘린더에 맞춰 둠. 두 휴대폰이 같은 목록이면 서버가 한 번만 처리 */
var STAGED = 0;
function calAuto(){
  if (DEMO || LOGIN || CALB || !ST || working() || STALE || Date.now() - AT > 120000 || Date.now() - STAGED < 15000 || localStorage.getItem('bb-calclean')) return;
  var it = calItems().concat(medItems()), j = JSON.stringify(it), h = 0, i; for (i = 0; i < j.length; i++) h = (h * 31 + j.charCodeAt(i)) >>> 0;
  h = it.length ? 'n5-' + h : 'none'; if (h === (ST.calHash || 'none') || h === 'none' && !/^n5-/.test(ST.calHash)) return;
  CALB = true; api('calSync', {items:it, hash:h, force:h === 'none'}).then(function(r){ CALB = false; if (r && r.ok !== false){ ST.calHash = h; persist(); } }).catch(function(){ CALB = false; });
}

/* ---------- 다른 앱에서 「공유」로 받기 ---------- 사진은 기록으로, 글·주소는 고른 곳으로. 받은 것은 저장하거나 닫을 때까지만 휴대폰에 보관 */
var SHARE = /[?&]share=1/.test(location.search);
function openShare(){
  SHARE = false; if (!window.caches) return;
  caches.open('bb-share').then(function(c){ return c.match('meta').then(function(m){ return m ? m.json() : null; }).then(function(m){ if (!m) return; return Promise.all(m.files.map(function(x, i){ return c.match('f' + i).then(function(r){ return r.blob(); }).then(function(b){ return new File([b], x.name, {type:x.type, lastModified:x.at}); }); })).then(function(fs){ drawShare(m, fs); }); }); }).catch(function(){ toast('공유한 내용을 받지 못했습니다. 다시 공유해 주세요.'); });
}
function clearShare(){ if (window.caches) caches.delete('bb-share'); }
function drawShare(m, files){
  var d = $('#sheet'), all = [m.title, m.text, m.url].filter(Boolean).join(' '), u = (all.match(/https?:\/\/\S+/) || [''])[0], t = (m.title || m.text || '').replace(u, '').replace(/\s+/g, ' ').trim();
  var to = files.length ? ['기록'] : ['기록','같이 볼 영상','먹고 싶은 것','가고 싶은 곳','일정'].concat(stage() === 'rest' ? [] : ['언젠가 셋이서']);
  d.innerHTML = '<form class="frm" data-share="1"><h2>받은 내용 넣기</h2>' + (files.length ? '<p class="w2">사진·파일 ' + files.length + '개</p>' : '') + '<label>어디에<select name="to">' + to.map(function(x){ return '<option' + (u && x === (placeUrl(u) ? '가고 싶은 곳' : '같이 볼 영상') ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label><label>날짜<input type="date" name="date" value="' + T0 + '" required></label>' +
    '<label class="w2">내용<textarea name="text" rows="3" maxlength="2000">' + esc(t) + '</textarea></label>' + (u ? '<label class="w2">주소<input name="url" inputmode="url" maxlength="300" value="' + esc(u) + '"></label>' : '') + '<div class="acts w2"><button type="button" class="btn ghost" data-act="dlgclose">취소</button><button class="btn">저장</button></div></form>';
  d._files = files; openDlg(d); d.addEventListener('close', clearShare, {once:true});
}
document.addEventListener('submit', function(e){
  var f = e.target.closest('form[data-share]'); if (!f) return; e.preventDefault(); if (!ST || LOGIN || RECBUSY) return;
  var d = $('#sheet'), to = f.elements.to.value, tx = f.elements.text.value.trim(), dt = f.elements.date.value, u = f.elements.url ? link(f.elements.url.value.trim()) || '' : '', T = ST.taste, one = tx.replace(/\s+/g, ' ') || u;
  if (to === '기록'){ if (!tx && !u && !d._files.length){ toast('내용을 넣어 주세요'); return; } f._id = f._id || uid('r'); f._memo = f._memo || {ok:{}}; var btn = $('.acts .btn:last-child', f);
    busyUp(btn, upload({id:f._id, fresh:true, date:dt, type:d._files.length ? '사진' : '메모', text:[tx, u].filter(Boolean).join('\n'), value:''}, [], d._files.slice(0, 10), btn, f._memo), function(){ d.close(); go('rec'); }); return; }
  if (!one){ toast('내용을 넣어 주세요'); return; }
  if (to === '일정'){ ST.events = ST.events.concat([{id:uid('e'), title:one.slice(0, 120), date:dt, time:'', type:'기타', who:'함께', memo:u && tx ? u : '', by:ME(), at:Date.now()}]); save('events'); }
  else { if (to === '가고 싶은 곳') T.wish = T.wish.concat([{id:uid('g'), title:(tx ? one : '링크로 담은 곳').slice(0, 60), kind:'가기', done:false, on:'', url:u}]); else if (to === '같이 볼 영상') T.videos = T.videos.concat([{id:uid('v'), title:one.slice(0, 80), url:u, done:false}]); else if (to === '먹고 싶은 것') T.foods = T.foods.concat([{id:uid('f'), name:one.slice(0, 30), who:'둘 다', note:(one.length > 30 ? one.slice(30) + ' ' : '').slice(0, 80) || u.slice(0, 80), eats:[]}]); else T.dreams = T.dreams.concat([{id:uid('d'), title:one.slice(0, 60), done:false}]); save('taste'); }
  d.close(); if (to === '일정'){ go('cal'); calAt(dt); render(); } else go('taste'); toast('「' + to + '」에 넣었습니다');
});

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
  else if (k === 'health'){ n = num(v.val); if (n === null){ toast('수치는 숫자로 넣어 주세요. 혈압은 120/80처럼 적습니다.'); return; } ST.health.items = (ST.health.items || []).concat([{id:uid('h'), who:v.who, date:v.date, kind:v.kind, title:v.title, val: n, unit:v.unit, memo:v.memo, rec:false, by:by, at:Date.now()}]); save('health'); toast('저장했습니다'); }
  else if (k === 'recovery'){ if (PRIV.recKey) ST.health[PRIV.recKey] = v.d0; ST.health.tryFrom = v.tryFrom; ST.health.recDone = v.recDone; save('health'); toast('저장했습니다'); }
  else if (k === 'coffee'){ T.coffee = (T.coffee || []).concat([{id:uid('c'), date:T0, who:v.who, bean:v.bean, cups: +v.cups || 1, decaf:v.decaf, mg: T.cupMg || 100}]); save('taste'); toast('저장했습니다'); }
  else if (k === 'rest'){ T.rest = {from:v.from, wife:v.wife, husband:v.husband, note:v.note}; save('taste'); toast('저장했습니다'); }
  else if (k === 'want'){
    var ur = (v.title.match(/https?:\/\/\S+|[\w-]+(?:\.[\w-]+)+\/\S+/) || [''])[0], ti = v.title.replace(ur, '').replace(/\s+/g, ' ').trim(); if (ur && link(ur) === null){ toast('주소를 확인해 주세요'); return; }
    if (ur && (v.kind === '가기' || v.kind === '하기' || v.kind === '먹기' && placeUrl(link(ur)))) T.wish = T.wish.concat([{id:uid('g'), title:(ti || '링크로 담은 곳').slice(0, 60), kind:v.kind === '하기' ? '하기' : '가기', done:false, on:'', url:link(ur)}]);
    else if (ur || v.kind === '보기') T.videos = T.videos.concat([{id:uid('v'), title:(ti || ur.replace(/^https?:\/\/(www\.)?/, '')).slice(0, 80), url:link(ur), done:false}]);
    else if (v.kind === '먹기') T.foods = T.foods.concat([{id:uid('f'), name:ti.slice(0, 30), who:'둘 다', note:ti.slice(30, 110), eats:[]}]);
    else if (v.kind === '언젠가 셋이서') T.dreams = T.dreams.concat([{id:uid('d'), title:ti.slice(0, 60), done:false}]);
    else T.wish = T.wish.concat([{id:uid('g'), title:ti.slice(0, 60), kind:v.kind, done:false, on:''}]);
    save('taste'); toast('넣었습니다'); }
  else if (k === 'tel'){ if ([v.t1, v.t2].some(function(x){ return x && !/^\+?[0-9][0-9\- ]{2,}$/.test(x); })){ toast('전화번호는 숫자로 넣어 주세요'); return; } ['n1','t1','n2','t2'].forEach(function(x){ var y = /^t/.test(x) ? v[x].replace(/ /g, '-') : v[x]; if (y) ST.plan.tel[x] = y; else delete ST.plan.tel[x]; }); save('plan'); toast('저장했습니다'); }
  else if (k === 'our'){
    var u = ST.plan.our, ds = ['b','c','d','e'].map(function(x){ return v[x]; }).filter(isD); if (ds.some(function(x, i){ return i && x < ds[i-1]; })){ toast('날짜 순서를 확인해 주세요'); return; }
    var ev0 = JSON.stringify(ST.events); u.d = {}; if (v.memo) u.memo = v.memo; else delete u.memo;
    ['b','c','d','e'].forEach(function(x){ var id = 'our-' + x, e0 = pick('events', id); if (isD(v[x])) u.d[x] = v[x]; if (x === 'b') return;
      if (!isD(v[x])) ST.events = ST.events.filter(function(e){ return e.id !== id; }); else if (e0) e0.date = v[x]; else if (v.cal && v[x] >= T0) ST.events = ST.events.concat([{id:id, title:'병원 약속', date:v[x], time:'', type:'병원', who:'함께', memo:'', by:by, at:Date.now()}]); });
    save('plan'); if (JSON.stringify(ST.events) !== ev0) save('events'); toast('저장했습니다'); }
  else if (k === 'med'){ if (!/^\d\d:\d\d$/.test(v.time) || !isD(v.from) || !isD(v.to) || v.to < v.from){ toast('시간과 날짜를 확인해 주세요'); return; } if (ST.plan.our.meds.length >= 12){ toast('약 시간은 12개까지 넣을 수 있습니다'); return; } ST.plan.our.meds = ST.plan.our.meds.concat([{id:uid('m'), name:v.name, time:v.time, from:v.from, to:v.to}]); save('plan'); toast('약 시간을 넣었습니다'); }
  else if (k === 'lv'){ ST.plan.lv = {}; if (isD(v.from)) ST.plan.lv.from = v.from; if (+v.months) ST.plan.lv.months = Math.min(18, Math.max(1, Math.round(+v.months))); save('plan'); toast('저장했습니다'); }
  else if (k === 'event'){ if (!v.title || !isD(v.date)){ toast('제목과 날짜를 넣어 주세요'); return; } ST.events = (ST.events || []).concat([{id:uid('e'), title:v.title, date:v.date, time:v.time, type:v.type, who:v.who, memo:'', by:by, at:Date.now()}]); save('events'); if (isD(v.date)){ CD = v.date; CM = CD.slice(0, 7); } $('#sheet').close(); toast('일정을 넣었습니다'); }
  else if (k === 'note'){ ST.note.items = (ST.note.items || []).concat([{id:uid('n'), from:by, text:v.text, at:Date.now(), ask:!!(e.submitter && e.submitter.value === 'ask')}]); save('note'); toast(e.submitter && e.submitter.value === 'ask' ? '덕봇이 전하겠습니다' : '한마디를 남겼습니다'); }
  else if (k === 'local'){ if (!/^(아내|남편)$/.test(v.me)){ toast('누구의 휴대폰인지 골라 주세요'); return; } localStorage.setItem('bb-me', v.me); localStorage.setItem('bb-theme', v.theme); localStorage.setItem('bb-fs', v.fs); localStorage.setItem('bb-turn', v.turn); TURN = ''; hold(); theme(); toast('저장했습니다'); }
  else if (k === 'settings'){ if (!saveDates(v)) return; toast('저장했습니다'); }
  else if (k === 'rec'){ saveRecord(v, f); return; }
  sent(f); render();
});

/* 휴대폰에서 미리보기(1024px)·작은 그림(240px)을 만들어 원본과 함께 보냄 */
function decode(file){ return new Promise(function(ok){ var im = new Image(), u = URL.createObjectURL(file); im.onload = function(){ URL.revokeObjectURL(u); ok(im); }; im.onerror = function(){ URL.revokeObjectURL(u); ok(null); }; im.src = u; }); }
function draw(im, max){ var s = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width*s); c.height = Math.round(im.height*s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .82); }
function b64(file){ return new Promise(function(ok, no){ var r = new FileReader(); r.onload = function(){ ok(r.result); }; r.onerror = function(){ no(new Error('file')); }; r.readAsDataURL(file); }); }
var RECBUSY = false, RECSEQ = 0;
function saveRecord(v, f){
  if (RECBUSY) return;
  var files = chosen(f), btn = $('button.btn', f);
  if (!v.text && !files.length && !(v.type === '수치' && v.value)){ toast('내용이나 사진을 넣어 주세요'); return; }
  f._ed = true; f._id = f._id || uid('r'); f._memo = f._memo || {ok:{}};                         // 같은 번호로 다시 보내면 서버가 한 번만 저장
  busyUp(btn, upload({id:f._id, fresh:true, date:v.date, type: files.length && v.type === '메모' ? '사진' : v.type, text:v.text, value: v.type === '수치' ? v.value : ''}, [], files, btn, f._memo), function(){
    sent(f); f._id = ''; f._memo = null; if ($('#view form[data-form="rec"]') === f){ f.reset(); $('.picked', f).hidden = true; } render(); });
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
    taste:{coffee:[{id:'c1', date:t(0), who:'남편', bean:'에티오피아 핸드드립', cups:1, decaf:false, mg:100}], foods:[{id:'f1', name:'탕수육', who:'둘 다', note:'부먹', eats:[t(-5)]}], weekend:[], videos:[], wish:[{id:'g1', title:'호수정감 카페', kind:'가기', done:false, on:''}], dreams:[{id:'d1', title:'뉴욕 맨해튼 산책', done:false}], rest:{from:t(-11), wife:true, husband:true}, car:{}, cupMg:100},
    health:{items:[], tryFrom:'', recDone:false}, story:{chapters:[]}, records:[]};
  if (fn === 'state' || fn === 'hello') return clone(DEMO_ST);
  if (fn === 'rev') return {ok:true, rev:DEMO_ST.rev};
  if (fn === 'put'){ DEMO_ST[a.key] = clone(a.value); DEMO_ST.rev++; return {ok:true, rev:DEMO_ST.rev}; }
  if (fn === 'recSave'){ DEMO_ST.records.push({id:uid('r'), date:a.rec.date, type:a.rec.type, text:a.rec.text, photos:[], by:a.by, at:Date.now()}); return {ok:true, rec:clone(DEMO_ST.records[DEMO_ST.records.length-1]), records:clone(DEMO_ST.records)}; }
  if (fn === 'recDel'){ DEMO_ST.records = DEMO_ST.records.filter(function(r){ return r.id !== a.id; }); return {ok:true, records:clone(DEMO_ST.records)}; }
  return {ok:true, imgs:{}};
}

/* ---------- 시작 ---------- */
/* 화면 방향: 설치할 때 박힌 설정은 앱이 읽을 수 없어, 새 설치본만 여는 주소(m=2)로 구분.
   새 설치본 = 휴대폰의 자동 회전 설정을 따름. 예전 설치본(회전 잠금을 무시)·「고정」을 고른 휴대폰 = 앱이 잡아 둠. 폴드 펼침은 펼친 그때의 방향 */
if (/[?&]m=2/.test(location.search)) localStorage.setItem('bb-m2', '1');
var TURN = '', TURN_T;
function hold(){
  var o = screen.orientation, big = Math.min(screen.width, screen.height) >= 600, free = localStorage.getItem('bb-m2') && localStorage.getItem('bb-turn') !== 'lock', k = free ? 'free' : big ? 'big' : 'portrait';
  if (!o || !o.lock || k === TURN) return; TURN = k;
  try { if (free){ o.unlock(); return; } if (big) o.unlock(); Promise.resolve(o.lock(big ? o.type : k)).catch(function(){}); } catch (e) {}
}
hold(); window.addEventListener('resize', function(){ clearTimeout(TURN_T); TURN_T = setTimeout(hold, 250); }); document.addEventListener('visibilitychange', function(){ if (!document.hidden){ TURN = ''; hold(); } });
/* 테마: 밝기(bb-theme 자동·낮·밤)와 별개로 낮(bb-day)·밤(bb-nite) 테마를 휴대폰마다 고름. 색·모양은 app.css 의 data-skin, 장면 그림은 CFG.art.scene */
function isNight(){ var p = localStorage.getItem('bb-theme') || 'auto'; return /[?&]night=1/.test(location.search) || p === 'night' || p === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches; }
function skinOf(k){ var x = localStorage.getItem(k); return SKINS[x] ? x : 'paper'; }
function theme(){
  var night = isNight(), sk = ST && stage() === 'rest' ? 'paper' : skinOf(night ? 'bb-nite' : 'bb-day'), d = document.documentElement;
  d.dataset.theme = night ? 'night' : 'paper'; d.dataset.skin = SKIN = sk; d.style.background = ''; localStorage.setItem('bb-bg', JSON.stringify([SKINS[skinOf('bb-day')].bg[0], SKINS[skinOf('bb-nite')].bg[1]]));
  d.style.fontSize = (+localStorage.getItem('bb-fs') || 100) + '%';
  var m = $('meta[name="theme-color"]'); if (m) m.content = SKINS[sk].bg[night ? 1 : 0];
}
function thumb(k, night){ var a = CFG.art && CFG.art.thumb && CFG.art.thumb[k]; return a ? a[night ? 1 : 0] : ''; }
function scene(k, night){ var a = CFG.art && CFG.art.scene && CFG.art.scene[k || SKIN]; return a ? a[(night === undefined ? isNight() : night) ? 1 : 0] : ''; }
theme();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function(){ theme(); if (ST && !LOGIN) paint(); });
var q = location.search.match(/[?&]view=(\w+)(?::(\w+))?/), QUICK = q && q[1] === 'quick'; if (q && VIEWS[q[1]]){ VIEW = q[1]; if (q[2]) SUB[q[1]] = q[2]; }
if (!q && history.state && VIEWS[history.state.v]){ VIEW = history.state.v; if (history.state.s) SUB[VIEW] = history.state.s; }
history.replaceState({v:VIEW, s:SUB[VIEW] || '', h:(history.state || {}).h}, '', !DEMO && /[?&](view|share|m)=/.test(location.search) ? location.pathname : undefined);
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
