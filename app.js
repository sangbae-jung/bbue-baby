/* 쀼베이비 새 원본 1판 — 화면 코드 (깃허브 주소 · 저장 = 가족 Apps Script 창구 doPost) */
(function(){
'use strict';
var CFG = window.BB_CFG || {};
var EXEC = CFG.exec || '';
var OLD = CFG.old || '';                  // 옛 앱(16판) 주소 — 조리원·지원금·휴직·체크리스트 보관용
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
function mdw(s){ var d = pd(s); return md(d) + ' (' + WD[d.getDay()] + ')'; }
var TODAY = (function(){ var m = location.search.match(/[?&]today=(\d{4}-\d{2}-\d{2})/); return m ? pd(m[1]) : pd(ymd(new Date())); })();
var T0 = ymd(TODAY);

/* ---------- 상태 ---------- */
var ST = null, BASE = {}, VIEW = 'home', SUB = {}, PENDING = 0;
var ME = function(){ return localStorage.getItem('bb-me') || ''; };
var OTHER = function(){ return ME() === '아내' ? '남편' : '아내'; };
var SYNC_KEYS = ['settings','events','prep','health','story','taste','note','checklist','leave','requests'];

/* ---------- 저장 창구 ---------- */
function api(fn, args){
  if (DEMO) return Promise.resolve(demoApi(fn, args || {}));
  return fetch(EXEC, {method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'},
    body: JSON.stringify({fn:fn, args:args || {}, token: localStorage.getItem('bb-token') || ''})})
    .then(function(r){ return r.json(); })
    .then(function(r){ if (r && r.code === 'auth'){ localStorage.removeItem('bb-token'); showLogin(); throw new Error('auth'); } return r; });
}
function duckToast(mood, text){ var e = $('#toast'), img = duckImg(mood); e.innerHTML = (img ? '<img alt="" src="' + img.replace('.webp', '-face.webp') + '">' : '') + '<span>' + esc(text) + '</span>'; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(function(){ e.classList.remove('on'); }, 2400); }
function toast(t){ var e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(function(){ e.classList.remove('on'); }, 2200); }
function setSync(t){ var e = $('#sync'); if (e) e.textContent = t; }
/* 한 묶음 저장: 지금 값 + 마지막으로 받은 값(base) → 서버가 항목 단위로 합침 */
var SAVE_T = {};
function save(key){
  clearTimeout(SAVE_T[key]); PENDING++; setSync('저장 중…');
  SAVE_T[key] = setTimeout(function(){
    api('put', {key:key, value: clone(ST[key]), by: ME(), base: clone(BASE[key])}).then(function(r){
      PENDING--;
      if (!r || r.ok === false){ setSync('저장 실패 · 다시 시도'); duckToast('미안', '죄송합니다, 저장하지 못했습니다. ' + (r && r.message || '')); return; }
      if (r.merged !== undefined){ ST[key] = r.merged; }
      BASE[key] = clone(ST[key]); ST.rev = r.rev; setSync('저장됨'); render();
    }).catch(function(){ PENDING--; setSync('연결 끊김 · 자동 재시도'); duckToast('미안', '연결이 끊겼습니다. 잠시 뒤 다시 저장합니다.'); setTimeout(function(){ save(key); }, 8000); });
  }, 600);
}
function load(){
  return api('state').then(function(st){
    if (!st || st.ok === false) return;
    ST = st; BASE = {}; SYNC_KEYS.forEach(function(k){ BASE[k] = clone(st[k]); });
    ST.taste = ST.taste || {}; ['coffee','foods','weekend','videos','dreams'].forEach(function(k){ ST.taste[k] = ST.taste[k] || []; });
    ST.taste.rest = ST.taste.rest || {}; ST.taste.car = ST.taste.car || {};
    ST.note = ST.note || {items:[]}; ST.health = ST.health || {items:[]}; ST.story = ST.story || {chapters:[]};
    ST.prep = ST.prep || {starts:[], plen:5, todo:{}}; ST.events = ST.events || [];
    render(); setSync('최신');
    if (!DEMO && !PRIV.todo) api('content').then(function(r){ if (r && r.content){ applyPriv(r.content); render(); } }).catch(function(){});
  });
}
setInterval(function(){
  if (!ST || PENDING || document.hidden || $('.sheet.on') || document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
  api('rev').then(function(r){ if (r && r.rev && r.rev !== ST.rev) load(); }).catch(function(){});
}, 30000);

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
  ['p14','아내','난임치료휴가','연 6일 · 최초 2일 유급 · 고용24 급여'],
  ['p15','부부','화성시 한방 난임치료','3개월 한약 · 180만원 한도 · 양방 지원과 6개월 중복 불가']]]];
var TODO_FLAT = [].concat.apply([], TODO.map(function(g){ return g[1]; }));
var PRIV = {};   // 로그인 뒤 가족 저장 창구에서 받는 비공개 내용(공개 저장소에 올리지 않음)
function applyPriv(c){ PRIV = c || {}; if (PRIV.todo){ TODO = PRIV.todo.concat(TODO.filter(function(g){ return !PRIV.todo.some(function(h){ return h[0] === g[0]; }); })); TODO_FLAT = [].concat.apply([], TODO.map(function(g){ return g[1]; })); } }

/* ---------- 주기 ---------- */
function cycleInfo(){
  var starts = (ST.prep.starts || []).slice().sort(), plen = ST.prep.plen || 5, cyc = ST.settings.cycle || 28;
  if (starts.length >= 3){
    var g = [], s = starts.slice(-4);
    for (var i=1;i<s.length;i++) g.push(diff(pd(s[i]), pd(s[i-1])));
    var avg = Math.round(g.reduce(function(a,b){return a+b;},0)/g.length);
    if (avg >= 21 && avg <= 45) cyc = avg;
  }
  if (!starts.length) return {none:true, cyc:cyc};
  var last = pd(starts[starts.length-1]);
  while (diff(TODAY, add(last, cyc)) >= 0) last = add(last, cyc);
  var next = add(last, cyc), ov = add(next, -14), fs = add(ov, -5), fe = add(ov, 1);
  var day = diff(TODAY, last) + 1, s2;
  if (day <= plen) s2 = {big:'생리', lbl:'생리 ' + day + '일째'};
  else if (diff(TODAY, fs) >= 0 && diff(fe, TODAY) >= 0) s2 = {big: diff(TODAY, ov) === 0 ? '배란' : '가임', lbl: diff(TODAY, ov) === 0 ? '오늘 배란 예정일' : '가임기 ' + (diff(TODAY, fs)+1) + '일째', fer:true};
  else if (diff(fs, TODAY) > 0) s2 = {big:'D-' + diff(fs, TODAY), lbl:'가임기 시작까지'};
  else s2 = {big:'D-' + diff(next, TODAY), lbl:'다음 생리 예정까지'};
  return {last:last, next:next, ov:ov, fs:fs, fe:fe, plen:plen, cyc:cyc, s:s2};
}
function stripHtml(cy, n){
  var h = '';
  for (var i=0;i<n;i++){
    var d = add(TODAY, i), c = '';
    var inPer = diff(d, cy.last) >= 0 && diff(d, cy.last) < cy.plen || diff(d, cy.next) >= 0 && diff(d, cy.next) < cy.plen;
    if (inPer) c = 'per'; else if (diff(d, cy.ov) === 0) c = 'ov'; else if (diff(d, cy.fs) >= 0 && diff(cy.fe, d) >= 0) c = 'fer';
    h += '<i class="' + c + (i === 0 ? ' today' : '') + '" title="' + md(d) + '">' + d.getDate() + '</i>';
  }
  return '<div class="strip" aria-label="앞으로 ' + n + '일">' + h + '</div>' +
    '<div class="legend"><span><b class="lg-per"></b>생리</span><span><b class="lg-fer"></b>가임기</span><span><b class="lg-ov"></b>배란 예정</span><span>테두리 = 오늘</span></div>';
}

/* ---------- 단계 · 두리 성장 ---------- */
function dueDate(){
  var s = ST.settings;
  if (s.dueOn && s.dueFix) return s.dueFix;
  if (s.lmp) return ymd(add(pd(s.lmp), 280 + ((s.cycle || 28) - 28)));
  return s.due || '';
}
function growth(){
  var s = ST.settings, art = (CFG.art && CFG.art.grow) || [];
  var pick = function(i, t, sub){ return {src: art[i-1] || '', title: t, sub: sub}; };
  if (s.birth){
    var days = diff(TODAY, pd(s.birth));
    if (days < 0) return pick(7, '곧 만나요', '');
    if (days < 30) return pick(8, '두리를 만난 날', '태어난 지 ' + (days+1) + '일');
    var m = Math.min(12, Math.floor(days / 30.44));
    var names = ['','쿨쿨 잠꾸러기','첫 웃음','고개 들기','뒤집기','손 뻗어 잡기','첫 이유식','혼자 앉기','기어가기','잡고 서기','짝짜꿍','한 발 떼기','첫돌'];
    return pick(8 + m, names[m], '생후 ' + m + '개월 · 아기마다 달라요');
  }
  if (s.stage === 'preg' && dueDate()){
    var w = Math.floor((280 - diff(pd(dueDate()), TODAY)) / 7), mon = Math.max(1, Math.ceil((w + 1) / 4.35));
    var map = [[2,2,'새싹 두리'],[3,3,'꽃 두리'],[5,4,'풋두리'],[7,5,'자라는 두리'],[9,6,'익어 가는 두리'],[99,7,'잘 익은 두리']];
    for (var k=0;k<map.length;k++) if (mon <= map[k][0]) return pick(map[k][1], map[k][2], (ST.settings.nick ? ST.settings.nick + ' · ' : '') + '임신 ' + w + '주');
  }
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

/* ---------- 홈 ---------- */
function vHome(){
  var cy = cycleInfo(), g = growth(), done = ST.prep.todo || {};
  var todos = TODO_FLAT.filter(function(t){ return !done[t[0]]; }).slice(0, 3);
  var doneN = TODO_FLAT.filter(function(t){ return done[t[0]]; }).length;
  var evs = upcoming(14).slice(0, 4);
  var note = (ST.note.items || []).filter(function(x){ return ME() ? x.from === OTHER() : true; }).sort(function(a,b){ return b.at - a.at; })[0];
  var cups = todayCups();
  var bl = evs.length && evs[0].date === T0 ? '오늘 「' + evs[0].title + '」 일정이 있습니다.'
    : cy.s && cy.s.fer ? '가임기입니다. 무리한 일정은 덜어 두었습니다.'
    : todos.length ? '오늘 챙길 일이 ' + todos.length + '가지 있습니다.' : '오늘은 챙길 일이 없습니다. 편히 쉬세요.';
  var cycBody = cy.none ? empty('「준비 → 주기」에서 생리 시작일을 넣으면 여기에 보입니다.')
    : '<div class="cyc"><div class="big">' + esc(cy.s.big) + '</div><div class="lbl">' + esc(cy.s.lbl) + '</div>' +
      '<div class="lbl2">다음 생리 ' + md(cy.next) + ' · 배란 예정 ' + md(cy.ov) + ' · 주기 ' + cy.cyc + '일</div></div>' + stripHtml(cy, 14);
  return '<div class="home"><div class="colA">' +
    '<figure class="cover">' + (g.src ? '<img alt="' + esc(g.title) + ' 그림" src="' + g.src + '">' : '') +
      '<figcaption class="cap"><b>' + esc(g.title) + '</b><span>' + esc(g.sub) + '</span></figcaption></figure>' +
    '<div class="credit">그림: Gemini 생성</div>' +
    card('주기 상태', cycBody, md(TODAY) + ' ' + WD[TODAY.getDay()] + '요일') +
  '</div><div class="colB">' +
    card('오늘 할 일 · 일정',
      (todos.length ? '<ul class="list">' + todos.map(todoLi).join('') + '</ul>' : empty('남은 준비 할 일이 없습니다.')) +
      '<h3>다가오는 일정<small>2주</small></h3>' + (evs.length ? '<ul class="list">' + evs.map(evLi).join('') + '</ul>' : empty('2주 안에 일정이 없습니다.')),
      '할 일 ' + doneN + '/' + TODO_FLAT.length) +
    butler(bl, evs.length && evs[0].date === T0 ? '놀람' : cy.s && cy.s.fer ? '생각' : !todos.length ? '졸림' : '기본') +
    (note ? '<button class="note" data-go="more:note"><q>' + esc(note.text) + '</q><small>' + note.from + ' → ' + (note.from === '아내' ? '남편' : '아내') + '</small></button>' : '') +
    '<div class="row2">' +
      '<button class="card mini" data-go="taste:coffee"><span>오늘의 한 잔</span><b>' + cups.n + '잔</b><span>' + (cups.mg ? '카페인 약 ' + cups.mg + 'mg' : '디카페인 제외') + '</span></button>' +
      '<button class="card mini" data-go="prep:todo"><span>' + ripe(doneN).name + '</span><b>' + doneN + ' / ' + TODO_FLAT.length + '</b><div class="grow"><i style="width:' + Math.round(doneN / TODO_FLAT.length * 100) + '%"></i></div></button>' +
    '</div>' +
  '</div></div>';
}
function ripe(n){ return n <= 3 ? {name:'풋두리'} : n <= 6 ? {name:'두리가 자라는 중'} : n <= 10 ? {name:'두리가 익는 중'} : n <= 14 ? {name:'잘 익은 두리'} : {name:'말랑 두리'}; }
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
    '<div class="t"><div>' + esc(e.title) + '</div><small>' + (e.time ? esc(e.time) + ' · ' : '종일 · ') + esc(e.who || '함께') + (e.type && e.type !== '기타' ? ' · ' + esc(e.type) : '') + '</small></div>' + (del ? delBtn('evdel', e.id) : '') + '</li>';
}
function todayCups(){
  var n = 0, mg = 0;
  (ST.taste.coffee || []).forEach(function(c){ if (c.date === T0 && !c.decaf){ n += c.cups; mg += c.cups * (c.mg || ST.taste.cupMg || 100); } });
  return {n:n, mg:mg};
}

/* ---------- 준비 ---------- */
function vPrep(){
  var t = curTab('prep', 'cycle'), h = tabs('prep', [['cycle','주기'],['todo','할 일'],['health','건강 기록']].concat(PRIV.recovery ? [['rec','회복']] : []));
  if (t === 'cycle'){
    var cy = cycleInfo(), st = (ST.prep.starts || []).slice().sort().reverse();
    h += card('주기 상태', cy.none ? empty('생리 시작일을 넣어 주세요.') :
      '<div class="cyc"><div class="big">' + esc(cy.s.big) + '</div><div class="lbl">' + esc(cy.s.lbl) + '</div><div class="lbl2">다음 생리 ' + md(cy.next) + ' · 배란 예정 ' + md(cy.ov) + ' · 가임기 ' + md(cy.fs) + '~' + md(cy.fe) + '</div></div>' + stripHtml(cy, 28));
    h += card('생리 시작일 기록',
      '<form class="frm" data-form="start"><label>시작일<input type="date" name="d" value="' + T0 + '" required></label><button class="btn">추가</button></form>' +
      '<form class="frm" data-form="plen"><label>생리 기간(일)<input type="number" name="v" min="2" max="10" value="' + (ST.prep.plen || 5) + '"></label><label>기본 주기(일)<input type="number" name="c" min="21" max="45" value="' + (ST.settings.cycle || 28) + '"></label><button class="btn ghost">저장</button></form>' +
      (st.length ? '<ul class="list">' + st.map(function(d, i){ var nx = st[i-1]; return '<li><div class="t"><div>' + mdw(d) + '</div>' + (i < st.length - 1 ? '<small>이전 주기 ' + diff(pd(d), pd(st[i+1])) + '일</small>' : '') + '</div>' + delBtn('startdel', d) + '</li>'; }).join('') + '</ul>' : empty('기록 없음')),
      '최근 3회 평균으로 주기 계산');
    h += '<p class="fine">가임기·배란 예정일은 생리 시작일로 계산한 추정치. 정확한 판단은 진료 기준.</p>';
  } else if (t === 'todo'){
    var done = ST.prep.todo || {}; SUB.full = true;
    h += butler('부부가 함께 볼 준비 목록입니다. 누르면 완료로 표시됩니다.', '기본');
    TODO.forEach(function(g){ h += card(g[0], '<ul class="list">' + g[1].map(todoLi).join('') + '</ul>', g[1].filter(function(t){ return done[t[0]]; }).length + '/' + g[1].length); });
    SUB.full = false;
  } else if (t === 'health'){
    var items = (ST.health.items || []).slice().sort(function(a,b){ return a.date < b.date ? 1 : -1; });
    h += card('기록 추가',
      '<form class="frm" data-form="health"><label>누구<select name="who"><option>아내</option><option>남편</option></select></label>' +
      '<label>날짜<input type="date" name="date" value="' + T0 + '" required></label>' +
      '<label>종류<select name="kind"><option>진료</option><option>검사</option><option>수치</option><option>복약</option><option>메모</option></select></label>' +
      '<label class="w2">제목<input name="title" maxlength="80" placeholder="예: 추적 진료" required></label>' +
      '<label>수치<input name="val" inputmode="decimal" placeholder="선택"></label><label>단위<input name="unit" maxlength="12" placeholder="선택"></label>' +
      '<label class="w2">메모<input name="memo" maxlength="300"></label><button class="btn">추가</button></form>', '가족 시트에만 저장');
    h += card('건강 기록', items.length ? '<ul class="list">' + items.map(function(x){
      return '<li><div class="t"><div>' + esc(x.title) + (x.val !== '' ? ' · <b>' + esc(x.val) + esc(x.unit) + '</b>' : '') + '</div><small>' + mdw(x.date) + ' · ' + esc(x.kind) + (x.memo ? ' · ' + esc(x.memo) : '') + '</small></div><span class="who">' + x.who + '</span>' + delBtn('hdel', x.id) + '</li>'; }).join('') + '</ul>' : empty('기록 없음'), items.length + '건');
  } else {
    var H = ST.health;
    h += card(PRIV.recTitle || '회복', '<form class="frm" data-form="recovery">' +
      '<label>기준일<input type="date" name="lossDate" value="' + esc(H.lossDate || '') + '"></label>' +
      '<label>다시 시도 가능일<input type="date" name="tryFrom" value="' + esc(H.tryFrom || '') + '"></label>' +
      '<label class="ck"><input type="checkbox" name="recDone"' + (H.recDone ? ' checked' : '') + '> 회복 진료 마침</label><button class="btn">저장</button></form>' +
      (H.lossDate && PRIV.recDue ? '<ul class="list">' + PRIV.recDue.map(function(r){ return '<li><div class="t"><div>' + esc(r[0]) + '</div><small>' + mdw(ymd(add(pd(H.lossDate), r[1]))) + '까지</small></div></li>'; }).join('') + '</ul>' : ''));
    h += card('제도 안내', '<p class="fine">' + esc(PRIV.recInfo || '정부 원문 기준 제도 안내는 옛 앱 「임신 준비 → 제도」에 보관 중.') + '</p>' + oldLink());
  }
  return h;
}
function oldLink(){ return OLD ? '<a class="btn ghost" href="' + esc(OLD) + '" target="_blank" rel="noopener">옛 앱에서 열기</a>' : ''; }

/* ---------- 취향 ---------- */
function vTaste(){
  var t = curTab('taste', 'coffee'), T = ST.taste, h = tabs('taste', [['coffee','한 잔'],['rest','함께 쉬기'],['food','먹고 싶은 것'],['weekend','주말'],['more','영상·언젠가']]);
  if (t === 'coffee'){
    var c = todayCups(), list = (T.coffee || []).slice().sort(function(a,b){ return a.date < b.date ? 1 : -1; }).slice(0, 20);
    h += card('오늘의 한 잔', '<div class="mini"><b>' + c.n + '잔</b><span>카페인 약 ' + c.mg + 'mg' + (ST.settings.stage === 'preg' ? ' · 임신 중 하루 300mg 이하 권고(식약처)' : '') + '</span></div>' +
      '<form class="frm" data-form="coffee"><label>누구' + whoSel('who', ME() || '아내') + '</label><label>잔<input type="number" name="cups" min="1" max="10" value="1"></label>' +
      '<label class="w2">원두·메뉴<input name="bean" maxlength="40" placeholder="예: 에티오피아 핸드드립"></label><label class="ck"><input type="checkbox" name="decaf"> 디카페인</label><button class="btn">기록</button></form>');
    h += card('최근 기록', list.length ? '<ul class="list">' + list.map(function(x){ return '<li><div class="t"><div>' + esc(x.bean || '커피') + ' · ' + x.cups + '잔' + (x.decaf ? ' (디카페인)' : '') + '</div><small>' + mdw(x.date) + '</small></div><span class="who">' + x.who + '</span>' + delBtn('cdel', x.id) + '</li>'; }).join('') + '</ul>' : empty('기록 없음'));
  } else if (t === 'rest'){
    var r = T.rest || {}, days = r.from ? diff(TODAY, pd(r.from)) + 1 : 0;
    h += card('함께 쉬는 날', (r.from ? '<div class="mini"><b>' + days + '일째</b><span>' + mdw(r.from) + '부터 · 술 쉬기</span></div>' : empty('시작일을 넣으면 함께 쉰 날을 셉니다.')) +
      '<form class="frm" data-form="rest"><label>시작일<input type="date" name="from" value="' + esc(r.from || '') + '"></label>' +
      '<label class="ck"><input type="checkbox" name="wife"' + (r.wife !== false ? ' checked' : '') + '> 아내</label><label class="ck"><input type="checkbox" name="husband"' + (r.husband !== false ? ' checked' : '') + '> 남편</label>' +
      '<label class="w2">메모<input name="note" maxlength="100" value="' + esc(r.note || '') + '"></label><button class="btn">저장</button></form>', '할 일 「생활습관 점검」과 연결');
  } else if (t === 'food'){
    h += card('먹고 싶은 것', '<form class="frm" data-form="food"><label class="w2">이름<input name="name" maxlength="30" placeholder="예: 탕수육" required></label><label>누구' + whoSel('who', '둘 다', ['둘 다','아내','남편']) + '</label><label class="w2">메모<input name="note" maxlength="80" placeholder="예: 부먹"></label><button class="btn">추가</button></form>' +
      listOf(T.foods, function(x){ return '<div class="t"><div>' + esc(x.name) + '</div><small>' + esc(x.who) + (x.note ? ' · ' + esc(x.note) : '') + (x.eats && x.eats.length ? ' · 먹은 날 ' + x.eats.length + '번 · 최근 ' + md(pd(x.eats[x.eats.length-1])) : '') + '</small></div><button class="btn sm" data-act="ate" data-id="' + x.id + '">오늘 먹음</button>' + delBtn('fdel', x.id); }));
  } else if (t === 'weekend'){
    h += card('주말의 우리', '<form class="frm" data-form="weekend"><label>날짜<input type="date" name="date" value="' + T0 + '"></label><label>종류<select name="kind"><option>산책</option><option>등산</option><option>테니스</option><option>카페</option><option>드라이브</option><option>기타</option></select></label><label class="w2">장소<input name="place" maxlength="40" placeholder="예: 호수정감 카페"></label><label class="ck"><input type="checkbox" name="plan"> 일정에도 넣기</label><button class="btn">추가</button></form>' +
      listOf((T.weekend || []).slice().sort(function(a,b){ return a.date < b.date ? 1 : -1; }), function(x){ return '<div class="t"><div>' + esc(x.place || x.kind) + '</div><small>' + mdw(x.date) + ' · ' + esc(x.kind) + '</small></div>' + delBtn('wdel', x.id); }));
  } else {
    h += card('같이 볼 영상', '<form class="frm" data-form="video"><label class="w2">제목<input name="title" maxlength="80" required></label><label class="w2">주소<input name="url" type="url" placeholder="https://"></label><button class="btn">추가</button></form>' +
      listOf(T.videos, function(x){ return '<button class="chk" aria-pressed="' + !!x.done + '" aria-label="다 봄" data-act="vdone" data-id="' + x.id + '"></button><div class="t"><div' + (x.done ? ' class="done"' : '') + '>' + (x.url ? '<a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.title) + '</a>' : esc(x.title)) + '</div></div>' + delBtn('vdel', x.id); }));
    h += card('언젠가 셋이서', '<form class="frm" data-form="dream"><label class="w2">하고 싶은 것<input name="title" maxlength="60" placeholder="예: 뉴욕 맨해튼 산책" required></label><button class="btn">추가</button></form>' +
      listOf(T.dreams, function(x){ return '<button class="chk" aria-pressed="' + !!x.done + '" aria-label="이룸" data-act="ddone" data-id="' + x.id + '"></button><div class="t"><div' + (x.done ? ' class="done"' : '') + '>' + esc(x.title) + '</div></div>' + delBtn('ddel', x.id); }));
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
  list.slice(0, 80).forEach(function(e){ var k = e.date.slice(0, 7); if (!groups[k]){ groups[k] = []; order.push(k); } groups[k].push(e); });
  var h = card('일정 추가', '<form class="frm" data-form="event"><label class="w2">제목<input name="title" maxlength="120" required placeholder="예: 산부인과 진료"></label>' +
    '<label>날짜<input type="date" name="date" value="' + T0 + '" required></label><label>시간<input type="time" name="time"></label>' +
    '<label>누구' + whoSel('who', '함께', ['함께','아내','남편']) + '</label><label>종류<select name="type"><option>병원</option><option>행정</option><option>준비</option><option>우리</option><option>기타</option></select></label>' +
    '<button class="btn">추가</button></form>', '가족 캘린더에 함께 등록');
  h += tabs('calp', [['next','다가오는 일정'],['past','지난 일정']]);
  h += order.length ? order.map(function(k){ return card(+k.slice(0,4) + '년 ' + (+k.slice(5)) + '월', '<ul class="list">' + groups[k].map(function(e){ return evLi(e, true); }).join('') + '</ul>'); }).join('') : card(past ? '지난 일정' : '다가오는 일정', emptyArt('cal', '덕봇이 일정표를 비워 두고 기다리는 중입니다.'));
  return h;
}

/* ---------- 기록 ---------- */
var IMG = {};
function vRec(){
  var recs = (ST.records || []).slice().sort(function(a,b){ return (b.date + b.at) > (a.date + a.at) ? 1 : -1; }).slice(0, 60);
  var need = [];
  recs.forEach(function(r){ (r.photos || []).forEach(function(p){ if (p.t && !IMG[p.t]) need.push(p.t); }); });
  if (need.length && !vRec.busy){ vRec.busy = true; api('imgs', {ids: need.slice(0, 30)}).then(function(r){ vRec.busy = false; Object.assign(IMG, r && r.imgs || {}); if (VIEW === 'rec') render(); }).catch(function(){ vRec.busy = false; }); }
  var h = card('기록 남기기', '<form class="frm" data-form="rec"><label>날짜<input type="date" name="date" value="' + T0 + '"></label>' +
    '<label>종류<select name="type"><option>메모</option><option>사진</option><option>서류</option><option>수치</option></select></label>' +
    '<label class="w2">내용<textarea name="text" maxlength="2000" rows="3" placeholder="오늘의 우리"></textarea></label>' +
    '<label class="w2">사진·파일<input type="file" name="files" multiple accept="image/*,application/pdf"></label><button class="btn">저장</button></form>', '사진은 가족 드라이브에 저장');
  h += card('우리 기록', recs.length ? '<ul class="list recs">' + recs.map(function(r){
    var th = (r.photos || []).map(function(p){ return p.t && IMG[p.t] ? '<img alt="" src="' + IMG[p.t] + '">' : p.n ? '<span class="file">' + esc(p.n) + '</span>' : ''; }).join('');
    return '<li><div class="t"><div>' + esc(r.text || r.type) + '</div><small>' + mdw(r.date) + ' · ' + esc(r.type) + (r.by ? ' · ' + esc(r.by) : '') + '</small>' + (th ? '<div class="thumbs">' + th + '</div>' : '') + '</div>' + delBtn('rdel', r.id) + '</li>'; }).join('') + '</ul>' : emptyArt('album', '첫 기록을 남기면 덕봇이 앨범에 정리해 둡니다.'), recs.length + '건');
  return h;
}

/* ---------- 더보기 ---------- */
function vMore(){
  var t = curTab('more', 'note'), s = ST.settings, h = tabs('more', [['note','한마디'],['set','설정'],['old','옛 기능'],['info','앱 정보']]);
  if (t === 'note'){
    var items = (ST.note.items || []).slice().sort(function(a,b){ return b.at - a.at; });
    h += card('서로에게 한마디', ME() ? '<form class="frm" data-form="note"><label class="w2">' + ME() + ' → ' + OTHER() + '<input name="text" maxlength="200" placeholder="한 줄로" required></label><button class="btn">보내기</button></form>' : empty('「설정 → 이 휴대폰 사용자」를 먼저 고르세요.'));
    h += card('지난 한마디', items.length ? '<ul class="list">' + items.slice(0, 30).map(function(x){ return '<li><div class="t"><div class="pen">' + esc(x.text) + '</div><small>' + x.from + ' → ' + (x.from === '아내' ? '남편' : '아내') + (x.at ? ' · ' + md(new Date(x.at)) : '') + '</small></div>' + (x.from === ME() ? delBtn('ndel', x.id) : '') + '</li>'; }).join('') + '</ul>' : empty('아직 없음'));
  } else if (t === 'set'){
    h += card('이 휴대폰', '<form class="frm" data-form="local"><label>사용자' + whoSel('me', ME() || '아내') + '</label>' +
      '<label>화면 색<select name="theme"><option value="auto">휴대폰 설정 따름</option><option value="paper">종이</option><option value="night">밤</option></select></label><button class="btn">저장</button></form>', '이 휴대폰에만 저장');
    h += card('우리 가족', '<form class="frm" data-form="settings">' +
      '<label>지금 단계<select name="stage"><option value="prep"' + (s.stage !== 'preg' ? ' selected' : '') + '>임신 준비</option><option value="preg"' + (s.stage === 'preg' ? ' selected' : '') + '>임신 중 · 출산 후</option></select></label>' +
      '<label>태명<input name="nick" maxlength="20" value="' + esc(s.nick) + '"></label>' +
      '<label>마지막 생리 시작일<input type="date" name="lmp" value="' + esc(s.lmp) + '"></label><label>생리 주기(일)<input type="number" name="cycle" min="21" max="45" value="' + (s.cycle || 28) + '"></label>' +
      '<label class="ck"><input type="checkbox" name="dueOn"' + (s.dueOn ? ' checked' : '') + '> 병원 확정 예정일 사용</label><label>병원 확정 예정일<input type="date" name="dueFix" value="' + esc(s.dueFix) + '"></label>' +
      '<label>출생일<input type="date" name="birth" value="' + esc(s.birth) + '"></label><button class="btn">저장</button></form>' +
      (dueDate() ? '<p class="fine">적용 출산 예정일 ' + mdw(dueDate()) + (s.dueOn ? ' (병원 확정)' : ' (생리일 계산: +280일 + 주기 차이)') + '</p>' : ''), '부부 공유');
    h += card('연결', '<p class="fine">' + (DEMO ? '예시 자료 화면 (저장 창구 연결 전)' : '가족 저장 창구 연결됨 · 상태 ' + esc($('#sync') ? $('#sync').textContent : '')) + '</p>' + (DEMO ? '' : '<button class="btn ghost" data-act="logout">이 휴대폰 로그아웃</button>'));
  } else if (t === 'old'){
    h += butler('조리원 선택·지원금·휴직 계획·체크리스트·유의사항은 옛 앱에 그대로 보관되어 있습니다. 1월 중 새 화면으로 옮깁니다.', '기본');
    h += card('옛 기능 (16판)', '<ul class="list">' + [['조리원 선택','순위·점수·후기·계약'],['지원금','현행·개편안 비교'],['휴직 계획','날짜 시뮬레이션'],['체크리스트','임신 중·출산 후'],['유의사항','시기별 산모·신생아·배우자'],['보관함','첫 번째 임신 기록']]
      .map(function(x){ return '<li><div class="t"><div>' + x[0] + '</div><small>' + x[1] + '</small></div></li>'; }).join('') + '</ul>' + oldLink());
  } else {
    h += card('앱 정보', '<p class="fine">쀼베이비 새 원본 ' + esc(CFG.ver || '1') + '판 · 그림: Gemini 생성(두리) · 덕봇 그림: 직접 제작<br>저장: 가족 구글 시트 · 사진: 가족 드라이브 · 건강 기록은 가족 시트에만 저장</p>');
  }
  return h;
}

/* ---------- 그리기 ---------- */
var VIEWS = {home:vHome, prep:vPrep, taste:vTaste, cal:vCal, rec:vRec, more:vMore};
function render(){
  if (!ST) return;
  var y = scrollY;
  $('#view').innerHTML = VIEW === 'home' ? VIEWS[VIEW]() : '<div class="page">' + VIEWS[VIEW]() + '</div>';
  $$('.nav button').forEach(function(b){ b.setAttribute('aria-current', b.dataset.view === VIEW ? 'page' : 'false'); });
  var th = $('select[name="theme"]'); if (th) th.value = localStorage.getItem('bb-theme') || 'auto';
  scrollTo(0, y);
}
function go(v, sub){ VIEW = v; if (sub){ var a = sub.split(':'); SUB[a[0] === v ? v : a[0]] = a[1]; } render(); scrollTo(0, 0); }

/* ---------- 손동작 ---------- */
document.addEventListener('click', function(e){
  var b = e.target.closest('[data-view],[data-go],[data-tab],[data-act]'); if (!b) return;
  if (b.dataset.view){ go(b.dataset.view); return; }
  if (b.dataset.go){ var g = b.dataset.go.split(':'); SUB[g[0]] = g[1]; go(g[0]); return; }
  if (b.dataset.tab){ var t = b.dataset.tab.split(':'); SUB[t[0]] = t[1]; render(); return; }
  var id = b.dataset.id, T = ST.taste, a = b.dataset.act;
  var drop = function(arr){ return (arr || []).filter(function(x){ return x.id !== id; }); };
  if (a === 'todo'){ ST.prep.todo = ST.prep.todo || {}; if (ST.prep.todo[id]) delete ST.prep.todo[id]; else { ST.prep.todo[id] = true; duckToast('기쁨', '해냈습니다! 하나 더 끝냈어요.'); } save('prep'); render(); return; }
  if (a === 'logout'){ api('logout').then(function(){ localStorage.removeItem('bb-token'); location.reload(); }); return; }
  if (!confirmDel(a)) return;
  if (a === 'evdel'){ ST.events = drop(ST.events); save('events'); }
  else if (a === 'startdel'){ ST.prep.starts = (ST.prep.starts || []).filter(function(d){ return d !== id; }); save('prep'); }
  else if (a === 'hdel'){ ST.health.items = drop(ST.health.items); save('health'); }
  else if (a === 'cdel'){ T.coffee = drop(T.coffee); save('taste'); }
  else if (a === 'fdel'){ T.foods = drop(T.foods); save('taste'); }
  else if (a === 'wdel'){ T.weekend = drop(T.weekend); save('taste'); }
  else if (a === 'vdel'){ T.videos = drop(T.videos); save('taste'); }
  else if (a === 'ddel'){ T.dreams = drop(T.dreams); save('taste'); }
  else if (a === 'ndel'){ ST.note.items = drop(ST.note.items); save('note'); }
  else if (a === 'ate'){ T.foods.forEach(function(x){ if (x.id === id){ x.eats = (x.eats || []).filter(function(d){ return d !== T0; }).concat([T0]); } }); save('taste'); toast('오늘 먹은 날로 기록'); }
  else if (a === 'vdone'){ T.videos.forEach(function(x){ if (x.id === id) x.done = !x.done; }); save('taste'); }
  else if (a === 'ddone'){ T.dreams.forEach(function(x){ if (x.id === id) x.done = !x.done; }); save('taste'); }
  else if (a === 'rdel'){ api('recDel', {id:id}).then(function(r){ if (r && r.records) ST.records = r.records; render(); toast('삭제함'); }); return; }
  render();
});
function confirmDel(a){ return !/del$/.test(a) || window.confirm('삭제할까요?'); }

document.addEventListener('submit', function(e){
  var f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault();
  var v = {}; [].slice.call(f.elements).forEach(function(el){ if (el.name) v[el.name] = el.type === 'checkbox' ? el.checked : el.type === 'file' ? el.files : el.value.trim(); });
  var T = ST.taste, k = f.dataset.form, by = ME();
  if (k === 'start'){ if (!v.d) return; ST.prep.starts = (ST.prep.starts || []).filter(function(d){ return d !== v.d; }).concat([v.d]).sort(); save('prep'); toast('생리 시작일 기록'); }
  else if (k === 'plen'){ ST.prep.plen = Math.min(10, Math.max(2, +v.v || 5)); ST.settings.cycle = Math.min(45, Math.max(21, +v.c || 28)); save('prep'); save('settings'); toast('저장함'); }
  else if (k === 'health'){ ST.health.items = (ST.health.items || []).concat([{id:uid('h'), who:v.who, date:v.date, kind:v.kind, title:v.title, val: v.val === '' ? '' : +v.val, unit:v.unit, memo:v.memo, rec:false, by:by, at:Date.now()}]); save('health'); toast('기록함'); }
  else if (k === 'recovery'){ ST.health.lossDate = v.lossDate; ST.health.tryFrom = v.tryFrom; ST.health.recDone = v.recDone; save('health'); toast('저장함'); }
  else if (k === 'coffee'){ T.coffee = (T.coffee || []).concat([{id:uid('c'), date:T0, who:v.who, bean:v.bean, cups: +v.cups || 1, decaf:v.decaf, mg: T.cupMg || 100}]); save('taste'); toast('한 잔 기록'); }
  else if (k === 'rest'){ T.rest = {from:v.from, wife:v.wife, husband:v.husband, note:v.note}; save('taste'); toast('저장함'); }
  else if (k === 'food'){ T.foods = (T.foods || []).concat([{id:uid('f'), name:v.name, who:v.who, note:v.note, eats:[]}]); save('taste'); }
  else if (k === 'weekend'){
    T.weekend = (T.weekend || []).concat([{id:uid('w'), date:v.date, kind:v.kind, place:v.place, memo:'', by:by}]); save('taste');
    if (v.plan){ ST.events = (ST.events || []).concat([{id:uid('wk-'), title:(v.place || v.kind), date:v.date, time:'', type:'우리', who:'함께', memo:'', by:by, at:Date.now()}]); save('events'); }
  }
  else if (k === 'video'){ T.videos = (T.videos || []).concat([{id:uid('v'), title:v.title, url:v.url, done:false}]); save('taste'); }
  else if (k === 'dream'){ T.dreams = (T.dreams || []).concat([{id:uid('d'), title:v.title, done:false}]); save('taste'); }
  else if (k === 'event'){ ST.events = (ST.events || []).concat([{id:uid('e'), title:v.title, date:v.date, time:v.time, type:v.type, who:v.who, memo:'', by:by, at:Date.now()}]); save('events'); toast('일정 추가 · 가족 캘린더에도 등록'); }
  else if (k === 'note'){ ST.note.items = (ST.note.items || []).concat([{id:uid('n'), from:by, text:v.text, at:Date.now()}]); save('note'); toast(OTHER() + '에게 보냄'); }
  else if (k === 'local'){ localStorage.setItem('bb-me', v.me); localStorage.setItem('bb-theme', v.theme); theme(); toast('이 휴대폰 설정 저장'); }
  else if (k === 'settings'){ ['stage','nick','lmp','dueFix','birth'].forEach(function(x){ ST.settings[x] = v[x]; }); ST.settings.cycle = +v.cycle || 28; ST.settings.dueOn = v.dueOn; ST.settings.due = dueDate() || ST.settings.due; save('settings'); toast('저장함'); }
  else if (k === 'rec'){ saveRecord(v, f); return; }
  render();
});

/* 기록 저장: 사진은 휴대폰에서 미리보기(1024px)·작은 그림(240px) 만들어 함께 보냄 */
function shrink(file, max){
  return new Promise(function(ok){
    if (!/^image\//.test(file.type)) return ok('');
    var im = new Image(); im.onload = function(){ var s = Math.min(1, max / Math.max(im.width, im.height)); var c = document.createElement('canvas'); c.width = Math.round(im.width*s); c.height = Math.round(im.height*s); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', .82)); URL.revokeObjectURL(im.src); };
    im.onerror = function(){ ok(''); }; im.src = URL.createObjectURL(file);
  });
}
function b64(file){ return new Promise(function(ok){ var r = new FileReader(); r.onload = function(){ ok(r.result); }; r.readAsDataURL(file); }); }
function saveRecord(v, f){
  var files = [].slice.call(v.files || []).slice(0, 10);
  if (!v.text && !files.length){ toast('내용이나 사진을 넣어 주세요'); return; }
  toast('저장 중…');
  Promise.all(files.map(function(fl){ return Promise.all([b64(fl), shrink(fl, 1024), shrink(fl, 240)]).then(function(x){ return {name:fl.name, mime:fl.type, b64:x[0], prev:x[1], thumb:x[2]}; }); }))
    .then(function(add){ return api('recSave', {rec:{date:v.date, type: files.length && v.type === '메모' ? '사진' : v.type, text:v.text}, keep:[], add:add, by:ME()}); })
    .then(function(r){ if (r && r.records){ ST.records = r.records; f.reset(); toast('기록 저장'); render(); } else toast(r && r.message || '저장하지 못함'); });
}

/* ---------- 로그인 ---------- */
function showLogin(msg){
  $('#view').innerHTML = '<section class="card login"><h2>가족 PIN</h2><p class="fine">숫자 6자리 · 이 휴대폰은 180일 동안 유지</p>' +
    '<form class="frm" data-login="1"><label class="w2">PIN<input name="pin" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" required></label><button class="btn">들어가기</button></form>' +
    (msg ? '<p class="err">' + esc(msg) + '</p>' : '') + '</section>';
}
document.addEventListener('submit', function(e){
  var f = e.target.closest('form[data-login]'); if (!f) return; e.preventDefault();
  api('login', {pin: f.pin.value}).then(function(r){
    if (r && r.ok && r.token){ localStorage.setItem('bb-token', r.token); load(); }
    else showLogin(r && r.message || '들어가지 못함');
  });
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
    health:{items:[], lossDate:'', tryFrom:'', recDone:false}, story:{chapters:[]}, records:[]};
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
var q = location.search.match(/[?&]view=(\w+)(?::(\w+))?/); if (q && VIEWS[q[1]]){ VIEW = q[1]; if (q[2]) SUB[q[1]] = q[2]; }
if (DEMO || localStorage.getItem('bb-token')) load().catch(function(){}); else showLogin();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function(){});
})();
