/* ───────── 루체테 원장 In-Tray · 원장용 화면 ───────── */
const C = window.LUCETE_CFG;
const KEY = "lucete-intray-v1";
const $app = document.getElementById("app");
const $gauge = document.getElementById("gauge");
const $stage = document.getElementById("stage");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const byId = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
const KN = Object.fromEntries(KPIS.map((k) => [k.k, k]));
const RN = Object.fromEntries(REASONS.map((r) => [r.k, r]));
const MONTHS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2];
const POINTS = ["3월", "5월 말", "8월 말", "11월 말", "2월 말"];

const fresh = () => ({ v: 1, step: "start", info: {}, act: 1, usual: {}, chosen: {}, reasons: {}, preds: {}, cur: null, pick: {}, revealed: false, kpiTab: "e", admin: {}, support: null, extra: "", reflect: ["", "", ""], submitted: false, startedAt: new Date().toISOString() });
let S = fresh();
try { const x = JSON.parse(localStorage.getItem(KEY) || "null"); if (x && x.v === 1) S = Object.assign(fresh(), x); } catch (e) {}
/* 다시 열면 항상 첫 화면부터: 마지막 화면은 기억만 해 둔다 */
let resumeStep = S.step; S.step = "start";
const hasRecord = () => resumeStep !== "start" || Object.keys(S.chosen).length > 0;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

/* ───── 시뮬레이션 ───── */
const clamp = (x) => Math.max(0, Math.min(100, x));
function startVals() { const t = TYPES.find((x) => x.k === S.info.type) || TYPES[0]; return { ...t.start }; }
function addFx(v, fx) { for (const k in fx || {}) v[k] = clamp(v[k] + fx[k]); }
/* choices: {id: optIndex}. upto: 마지막으로 반영할 막(1~4), final: 한 해 뒤 결과까지 */
function simulate(choices, upto = 4, final = true) {
  const v = startVals(); const pts = [{ ...v }]; const events = [];
  for (let a = 1; a <= upto; a++) {
    ITEMS.forEach((it) => { const o = it.opts[choices[it.id]]; if (o && o.later && o.later.act === a && it.act < a) { addFx(v, o.later.fx); events.push({ act: a, id: it.id, ...o.later }); } });
    ITEMS.filter((it) => it.act === a).forEach((it) => { const o = it.opts[choices[it.id]]; if (o) addFx(v, o.now); });
    if (choices.__chain !== false) { if (v.t < 40) v.p = clamp(v.p - 2); if (v.p < 40) v.e = clamp(v.e - 2); }
    if (a === 4 && final) ITEMS.forEach((it) => { const o = it.opts[choices[it.id]]; if (o && o.later && o.later.act === 5) { addFx(v, o.later.fx); events.push({ act: 5, id: it.id, ...o.later }); } });
    pts.push({ ...v });
  }
  return { v, pts, events };
}
/* 진행 중 계기판: 지금까지 결정한 것만 반영 (현재 막은 막 끝 연쇄 효과 없이) */
function liveVals() {
  const v = startVals();
  for (let a = 1; a <= S.act; a++) {
    ITEMS.forEach((it) => { const o = it.opts[S.chosen[it.id]]; if (o && o.later && o.later.act === a && it.act < a) addFx(v, o.later.fx); });
    ITEMS.filter((it) => it.act === a).forEach((it) => { const o = it.opts[S.chosen[it.id]]; if (o) addFx(v, o.now); });
    if (a < S.act || S.step === "actEnd") { if (v.t < 40) v.p = clamp(v.p - 2); if (v.p < 40) v.e = clamp(v.e - 2); }
  }
  if (S.step === "result" || S.step === "done") return simulate(S.chosen).v;
  return v;
}
let lastVals = null;
function renderGauge(flash) {
  if (["start", "brief"].includes(S.step)) { $gauge.hidden = true; return; }
  $gauge.hidden = false;
  const v = liveVals();
  $gauge.innerHTML = `<div class="g-in">${KPIS.map((k) => {
    const d = lastVals && flash ? v[k.k] - lastVals[k.k] : 0;
    return `<div class="g ${d > 0 ? "fu" : d < 0 ? "fd" : ""}" title="${esc(k.name)}"><span class="gl">${esc(k.short)}${d > 0 ? ' <b class="up">▲</b>' : d < 0 ? ' <b class="dn">▼</b>' : ""}</span><span class="gb"><i style="width:${v[k.k]}%" class="${v[k.k] < 35 ? "low" : ""}"></i></span></div>`;
  }).join("")}</div>`;
  lastVals = v;
}
const slotsLeft = (a) => ACTS[a - 1].slots - ITEMS.filter((it) => it.act === a && S.chosen[it.id] !== undefined && it.opts[S.chosen[it.id]].kind === "do").length;
const sitText = (it) => (it.tt && it.tt[S.info.type]) || it.msg;
const monthLabel = (m) => `${m}월`;

/* ───── 화면 ───── */
function vStart() {
  const i = S.info; const has = hasRecord(); const finished = ["result", "done"].includes(resumeStep);
  const seg = (name, list, cur) => `<div class="seg">${list.map((x) => `<button type="button" class="pill ${cur === x.k ? "on" : ""}" data-set="${name}" data-v="${esc(x.k)}">${esc(x.name)}${x.hint ? `<small>${esc(x.hint)}</small>` : ""}</button>`).join("")}</div>`;
  return `<div class="stack">
    <div class="hero stack-s"><p class="eyebrow">LUCETE · 원장 In-Tray</p><h1>원장실의 1년</h1>
      <p class="lead">3월부터 다음 해 2월까지, 원장실 책상과 메신저에 올라오는 안건 ${ITEMS.length}개를 처리합니다. 중간에 나가도 이 기기에서 이어서 할 수 있습니다.</p></div>
    <div class="greet"><div><img class="ph" src="director.jpg" alt="이선희 총괄이사" width="120" height="120"><p class="who"><b>이선희</b>루체테어학원 총괄이사</p></div>
      <div class="say"><p>원장님, 안녕하세요.</p><p>루체테어학원 총괄이사 이선희입니다. 바쁘신 중에 이 시간을 내 주셔서 고맙습니다. 저는 원장님의 성공을 진심으로 바랍니다.</p><p>학원을 오래 하다 보면 익숙함에 기대어 매너리즘에 빠지기 쉽고, 경험이 아직 많지 않으면 무엇부터 해야 할지 막막할 때가 있습니다. 누구에게나 오는 순간입니다.</p><p>오늘은 원장실의 1년을 따라가며 평소의 운영을 하나하나 다시 짚어 보려 합니다. 정답도 점수도 없습니다. 새로운 마음으로 체크해 보시고, 필요한 것은 본사에 편하게 말씀해 주세요.</p><p>우리 학원이 지역 1타 학원이 될 때까지, 본사가 곁에서 함께 실행하겠습니다.</p><p class="sign">이선희 드림</p></div></div>
    ${has ? `<div class="sheet stack-s"><p><b>${finished ? "지난 결과가 있습니다." : "하던 기록이 있습니다."}</b> ${esc(i.campus || "")} · ${finished ? "한 해의 결과" : ACTS[S.act - 1].name}</p><div class="actions"><button class="btn primary" data-act="resume">${finished ? "지난 결과 다시 보기" : "이어서 하기"}</button><button class="btn" data-act="reset">처음부터 새로 하기</button></div></div>` : ""}
    <form class="sheet stack" id="startForm">
      <h3>시작 전에 캠퍼스를 알려 주세요</h3>
      <div class="two"><div class="field"><label for="campus">캠퍼스 이름</label><input type="text" id="campus" value="${esc(i.campus)}" placeholder="예: 하남감일" required></div>
      <div class="field"><label for="director">원장 이름</label><input type="text" id="director" value="${esc(i.director)}" placeholder="예: 김루체"></div></div>
      <div class="field"><span class="flabel">우리 캠퍼스와 가장 가까운 유형</span>${seg("type", TYPES, i.type)}</div>
      <div class="field"><span class="flabel">루체테 운영 기간</span>${seg("years", [{ k: "1년 미만", name: "1년 미만" }, { k: "1~3년", name: "1~3년" }, { k: "3~5년", name: "3~5년" }, { k: "5년 이상", name: "5년 이상" }], i.years)}</div>
      <div class="two"><div class="field"><label for="students">재원생 수</label><input type="number" inputmode="numeric" id="students" value="${esc(i.students)}" placeholder="명"></div>
      <div class="field"><label for="teachers">교사 수</label><input type="number" inputmode="numeric" id="teachers" value="${esc(i.teachers)}" placeholder="명"></div></div>
      <div class="field"><span class="flabel">지역</span>${seg("region", [{ k: "수도권", name: "수도권" }, { k: "비수도권", name: "비수도권" }], i.region)}</div>
      <p class="flag" id="startErr" hidden></p>
      <button class="btn red block" type="submit">브리핑 읽기</button>
    </form>
    <p class="muted center">점수나 등급은 없습니다. 결과는 본사 담당자가 캠퍼스 지원을 준비하는 데 쓰입니다.</p>
  </div>`;
}
function vBrief() {
  return `<div class="stack">
    <button class="link" data-act="toStart">← 처음 화면</button>
    <div class="letter stack">
      <p class="eyebrow">브리핑</p>
      <h2>루체테어학원 ${esc(S.info.campus)}캠퍼스</h2>
      <p>3월, 새 학기가 시작됐습니다. ${esc(TYPE_LINE[S.info.type])}</p>
      <p>올해 본사와 함께 세운 목표는 두 가지입니다. <b>재원생 유지율 95% 이상</b>, 그리고 <b>신규 등록 전년 대비 30% 증가</b>.</p>
      <p>앞으로 1년 동안 원장실 책상과 메신저에는 교사의 면담 요청, 학부모의 전화, 본사 공지, 교육청 안내가 쉬지 않고 올라옵니다. 모든 일을 직접 챙길 수는 없습니다. 무엇을 직접 챙기고, 무엇을 교사에게 맡기고, 무엇을 미룰지는 원장님이 정합니다.</p>
      <p>안건마다 두 번 묻습니다. 먼저 <b>"평소의 나라면?"</b>을 고르고, 그다음 <b>"이번에는?"</b>을 정하세요. 정답은 없습니다. 이 기록은 점수가 아니라, 본사 담당자가 캠퍼스를 찾아갈 때 무엇을 함께 준비할지 정하는 자료가 됩니다.</p>
    </div>
    <div class="sheet stack-s"><h3>진행 방법</h3>
      <div class="steps"><div><b>1</b><span>계절마다 안건 6~9개가 도착합니다. 그중 직접 챙길 수 있는 일은 3~5개뿐입니다.</span></div>
      <div><b>2</b><span>위쪽 계기판 다섯 개가 캠퍼스 상황입니다. 결정할 때마다 ▲▼로 움직입니다.</span></div>
      <div><b>3</b><span>어떤 결정은 몇 달 뒤에 결과로 돌아옵니다.</span></div>
      <div><b>4</b><span>한 해가 끝나면 1년의 흐름과 놓친 업무, 필요한 지원을 함께 봅니다.</span></div></div></div>
    <button class="btn red block" data-act="begin">3월, 원장실 문을 엽니다</button>
  </div>`;
}
function vAct() {
  const A = ACTS[S.act - 1]; const list = ITEMS.filter((it) => it.act === S.act).sort((x, y) => x.month - y.month || x.id - y.id);
  const back = simulate(S.chosen, S.act, false).events.filter((e) => e.act === S.act);
  const done = list.every((it) => S.chosen[it.id] !== undefined); const left = slotsLeft(S.act);
  return `<div class="stack">
    <div class="act-head stack-s"><p class="eyebrow">${esc(A.months)}</p><h2>${esc(A.name)}</h2><p class="lead">${esc(A.intro)}</p></div>
    ${back.length ? `<div class="sheet returns stack-s"><h3>지난 결정이 돌아왔습니다</h3>${back.map((e) => `<div class="ret"><p>${esc(e.msg)}</p><p class="why">이 선택 때문 · ${esc(e.why)} ${fxTags(e.fx)}</p></div>`).join("")}</div>` : ""}
    <div class="slots"><span>직접 챙길 수 있는 일</span>${Array.from({ length: A.slots }, (_, i) => `<i class="${i < A.slots - left ? "used" : ""}"></i>`).join("")}<b>${left}칸 남음</b></div>
    <div class="inbox">${list.map((it) => { const c = S.chosen[it.id]; const o = c !== undefined ? it.opts[c] : null;
      return `<button class="mail ${o ? "done" : ""}" style="--i:${list.indexOf(it)}" data-open="${it.id}"><span class="mfrom">${esc(it.from)}<em>${monthLabel(it.month)}</em></span><span class="mt">${esc(it.title)}</span>${o ? `<span class="mstate k-${o.kind}">${o.kind === "do" ? "직접 챙김" : o.kind === "dlg" ? "맡김·절충" : "미룸·안 함"}</span>` : `<span class="mstate new">새 안건</span>`}</button>`; }).join("")}</div>
    ${done ? `<button class="btn red block" data-act="endAct">${esc(A.name)} 마무리하기</button>` : `<p class="muted center">안건을 모두 처리하면 이 계절을 마무리할 수 있습니다.</p>`}
  </div>`;
}
const fxTags = (fx) => Object.keys(fx || {}).filter((k) => fx[k]).map((k) => `<span class="tag ${fx[k] > 0 ? "up" : "dn"}">${esc(KN[k].short)} ${fx[k] > 0 ? "▲" : "▼"}</span>`).join("");
function vItem() {
  const it = byId[S.cur]; const P = S.pick; const confirmed = S.chosen[it.id] !== undefined; const left = slotsLeft(it.act);
  const usualO = P.usual !== undefined ? it.opts[P.usual] : null;
  const opt = (name, i, o) => {
    const on = P[name] === i; const lock = name === "this" && o.kind === "do" && left <= 0 && !on;
    return `<button type="button" class="opt ${on ? "on" : ""}" data-pick="${name}" data-i="${i}" ${lock || confirmed ? "disabled" : ""}><span class="ok">${"ABC"[i]}</span><span>${esc(o.t)}${name === "this" && o.kind === "do" ? `<em class="cost">직접 · 1칸</em>` : ""}${lock ? `<em class="cost">이번 계절 직접 칸을 다 썼습니다</em>` : ""}</span></button>`;
  };
  const step2 = P.usual !== undefined && (usualO.kind !== "skip" || P.reason);
  const ready = step2 && P.this !== undefined && (!it.predict || P.pred);
  return `<div class="stack">
    <button class="link" data-act="inbox">← ${esc(ACTS[it.act - 1].name)} 안건함</button>
    <div class="chat stack-s"><p class="cmeta">${esc(it.from)} · ${monthLabel(it.month)} · 관련 업무 ${esc(it.tasks)}</p>
      <div class="bubble">${esc(sitText(it))}</div><h3 class="ctitle">${esc(it.title)}</h3></div>
    <section class="stack-s"><p class="q"><b>①</b> 평소의 나라면 어떻게 했을까요?</p>${it.opts.map((o, i) => opt("usual", i, o)).join("")}</section>
    ${usualO && usualO.kind === "skip" ? `<section class="stack-s"><p class="q sub">평소에 이 일을 미루거나 하지 않는 이유에 가장 가까운 것은요?</p><div class="chips">${REASONS.map((r) => `<button type="button" class="chip ${P.reason === r.k ? "on" : ""}" data-pick="reason" data-v="${r.k}" ${confirmed ? "disabled" : ""}>${esc(r.name)}</button>`).join("")}</div></section>` : ""}
    ${step2 ? `<section class="stack-s"><p class="q"><b>②</b> 이번에는 어떻게 하시겠습니까?</p>${it.opts.map((o, i) => opt("this", i, o)).join("")}</section>` : ""}
    ${step2 && it.predict && P.this !== undefined ? `<section class="stack-s"><p class="q sub">결정하기 전에 예측해 보세요. 이 결정으로 가장 크게 움직일 지표는 무엇일까요?</p><div class="chips">${KPIS.map((k) => `<button type="button" class="chip ${P.pred === k.k ? "on" : ""}" data-pick="pred" data-v="${k.k}" ${confirmed ? "disabled" : ""}>${esc(k.name)}</button>`).join("")}</div></section>` : ""}
    ${confirmed ? vFeedback(it) : `<button class="btn red block" data-act="confirm" ${ready ? "" : "disabled"}>이렇게 결정합니다</button>`}
  </div>`;
}
/* 같은 계절에서 아직 처리하지 않은 다음 안건 (안건함 순서 기준, 끝까지 가면 앞에서부터) */
function nextOpen(it) {
  const list = ITEMS.filter((x) => x.act === it.act).sort((x, y) => x.month - y.month || x.id - y.id);
  const i = list.indexOf(it); const order = [...list.slice(i + 1), ...list.slice(0, i)];
  return order.find((x) => S.chosen[x.id] === undefined) || null;
}
function openItem(id) { S.cur = id; S.pick = S.chosen[id] !== undefined ? { usual: S.usual[id], this: S.chosen[id], reason: S.reasons[id], pred: S.preds[id] } : {}; go("item"); }
function vFeedback(it) {
  const o = it.opts[S.chosen[it.id]];
  return `<div class="fb stack-s"><p class="eyebrow">결정 결과</p><p>${esc(o.fb)}</p><p class="why">${fxTags(o.now) || '<span class="tag">당장은 변화 없음</span>'}</p>${o.later ? `<p class="muted">이 결정은 몇 달 뒤에 다시 돌아올 수 있습니다.</p>` : ""}
    <button class="btn block" data-act="redo">다시 고르기</button>
    <div class="actions navrow"><button class="btn" data-act="inbox">← 안건함으로</button>${nextOpen(it) ? `<button class="btn gold-next" data-act="next"><span>다음 안건 →</span><small>${esc(nextOpen(it).title.length > 11 ? nextOpen(it).title.slice(0, 11) + "…" : nextOpen(it).title)}</small></button>` : `<button class="btn gold-next" data-act="endAct"><span>마무리하기 →</span><small>이 계절 안건을 모두 처리했습니다</small></button>`}</div>
    <p class="muted">이 계절을 마무리하기 전까지는 다시 고를 수 있습니다.</p></div>`;
}
function vActEnd() {
  const A = ACTS[S.act - 1]; const r = simulate(S.chosen, S.act, false); const a = r.pts[S.act - 1], b = r.pts[S.act];
  const pause = S.act === 2;
  return `<div class="stack">
    <button class="link" data-act="inbox">← ${esc(A.name)} 안건함으로 돌아가기</button>
    <div class="act-head stack-s"><p class="eyebrow">${esc(A.months)} 마무리</p><h2>${esc(A.name)}이 지나갔습니다</h2></div>
    <div class="sheet stack-s"><h3>이번 계절의 변화</h3>${KPIS.map((k) => { const d = b[k.k] - a[k.k]; return `<div class="chg"><span>${esc(k.name)}</span><b class="${d > 0 ? "up" : d < 0 ? "dn" : ""}">${d > 0 ? "▲ 올랐습니다" : d < 0 ? "▼ 내려갔습니다" : "그대로입니다"}</b></div>`; }).join("")}</div>
    ${S.act === 1 ? `<div class="sheet stack-s"><h3>이번 학기 행정 체크</h3><p class="muted">이미 해 두신 것에 체크만 해 주세요. 체크하지 않은 항목은 결과의 본사 지원 목록에 함께 올라갑니다.</p>
      ${ADMIN_CHECK.map((x) => `<label class="sup ${S.admin[x.k] ? "on" : ""}"><input type="checkbox" data-adm="${x.k}" ${S.admin[x.k] ? "checked" : ""}><span><b>${esc(x.name)}</b><small>원장 업무 진단 ${esc(x.task)}</small></span></label>`).join("")}</div>` : ""}
    ${pause ? `<div class="sheet note stack-s"><h3>워크숍에서는 여기서 잠시 멈춥니다</h3><p>피드백 세션에서 1·2막의 결정을 함께 돌아본 뒤 이어서 하세요. 이 기기에 기록이 저장되어 있어, 창을 닫아도 이어서 할 수 있습니다.</p></div>` : ""}
    <button class="btn red block" data-act="nextAct">${S.act < 4 ? `${esc(ACTS[S.act].name)}으로` : "한 해를 마무리하고 결과 보기"}</button>
  </div>`;
}

/* ───── 결과 ───── */
function contributions() {
  /* 항목별로 평소 선택과 이번 선택이 각 지표에 만든 차이 (평소 − 이번) */
  return ITEMS.map((it) => {
    const u = it.opts[S.usual[it.id]], c = it.opts[S.chosen[it.id]]; const d = {};
    KPIS.forEach((k) => { const tot = (o) => ((o.now || {})[k.k] || 0) + (((o.later || {}).fx || {})[k.k] || 0); d[k.k] = u && c ? tot(u) - tot(c) : 0; });
    return { it, d, same: S.usual[it.id] === S.chosen[it.id] };
  });
}
function habit() {
  const kinds = { do: 0, dlg: 0, skip: 0 }; ITEMS.forEach((it) => { const o = it.opts[S.usual[it.id]]; if (o) kinds[o.kind]++; });
  const rc = {}; Object.values(S.reasons).forEach((k) => (rc[k] = (rc[k] || 0) + 1));
  const topR = Object.keys(rc).sort((a, b) => rc[b] - rc[a])[0];
  let name, desc;
  if (kinds.skip >= 10) { name = "급한 일 먼저 운영"; desc = "눈앞의 급한 일을 먼저 처리하고, 시기가 정해진 일은 뒤로 미루는 습관이 보입니다. 미룬 일은 몇 달 뒤 한꺼번에 돌아옵니다."; }
  else if (kinds.do >= 16) { name = "직접 챙기는 운영"; desc = "많은 일을 원장이 직접 챙깁니다. 캠퍼스는 안정적이지만, 원장의 시간이 모자라 다른 일이 밀리기 쉽습니다. 맡길 수 있는 구조가 필요합니다."; }
  else if (kinds.dlg >= 13) { name = "맡기는 운영"; desc = "교사에게 맡기는 습관이 자리 잡혀 있습니다. 맡긴 일을 확인하는 점검 루틴이 함께 있을 때 힘을 발휘합니다."; }
  else { name = "고르게 나누는 운영"; desc = "직접 챙길 일과 맡길 일을 고르게 나눕니다. 어떤 영역에서 미루는지 놓친 업무 달력으로 살펴보세요."; }
  return { name, desc, kinds, rc, topR };
}
function supportList() {
  const scored = ITEMS.map((it) => {
    const u = it.opts[S.usual[it.id]], c = it.opts[S.chosen[it.id]]; let s = 0;
    if (u && u.kind === "skip") s += 3 + (["know", "own"].includes(S.reasons[it.id]) ? 1 : 0);
    if (u && u.kind === "dlg") s += 1; if (c && c.kind === "skip") s += 2;
    return { it, s };
  }).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || a.it.id - b.it.id);
  return scored.slice(0, 5).map((x) => x.it.id);
}
const adminGaps = () => (Object.keys(S.admin).length || S.act > 1 || S.step === "result" ? ADMIN_CHECK.filter((x) => !S.admin[x.k]) : []);
function chartSVG(k, showUsual) {
  const W = 640, H = 230, L = 34, R = 18, T = 16, B = 34;
  const me = simulate(S.chosen).pts, us = simulate(S.usual).pts;
  const x = (i) => L + (i * (W - L - R)) / (POINTS.length - 1), all = [...me, ...us].map((p) => p[k]), lo = Math.max(0, Math.min(...all) - 12), hi = Math.min(100, Math.max(...all) + 12), y = (v) => T + ((hi - v) * (H - T - B)) / Math.max(1, hi - lo);
  const path = (pts) => pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join(" ");
  const grid = [0.25, 0.5, 0.75].map((f) => lo + (hi - lo) * f).map((g) => `<line x1="${L}" x2="${W - R}" y1="${y(g)}" y2="${y(g)}" class="gr"/>`).join("");
  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="${esc(KN[k].name)} 1년 흐름">
    ${grid}<text x="${L - 6}" y="${y(hi - (hi - lo) * 0.08)}" class="ax" text-anchor="end">높음</text><text x="${L - 6}" y="${y(lo + (hi - lo) * 0.08)}" class="ax" text-anchor="end">낮음</text>
    ${POINTS.map((p, i) => `<text x="${x(i)}" y="${H - 10}" class="ax" text-anchor="middle">${p}</text>`).join("")}
    <defs><linearGradient id="meFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--navy)" stop-opacity=".18"/><stop offset="1" stop-color="var(--navy)" stop-opacity="0"/></linearGradient>
      <mask id="usMask"><path d="${path(us)}" pathLength="1" class="mk"/></mask></defs>
    <path d="${path(me)} L${x(me.length - 1)},${H - B} L${x(0)},${H - B} Z" fill="url(#meFill)" class="mearea"/>
    ${showUsual ? `<path d="${path(me)} ${us.slice().reverse().map((p, j) => `L${x(us.length - 1 - j).toFixed(1)},${y(p[k]).toFixed(1)}`).join(" ")} Z" class="gaparea"/>
      <path d="${path(us)}" class="ln us" mask="url(#usMask)"/>${us.map((p, i) => `<circle cx="${x(i)}" cy="${y(p[k])}" r="3.5" class="dt us" style="--d:${0.4 + i * 0.6}s"/>`).join("")}` : ""}
    <path d="${path(me)}" class="ln me" pathLength="1"/>${me.map((p, i) => `<circle cx="${x(i)}" cy="${y(p[k])}" r="4.5" class="dt me" style="--d:${0.2 + i * 0.25}s"/>`).join("")}
  </svg>`;
}
function vResult() {
  const me = simulate(S.chosen), us = simulate(S.usual); const H = habit(); const con = contributions();
  if (!S.support) { S.support = supportList().slice(0, 3); save(); }
  const cand = supportList(); const k = S.kpiTab;
  /* 평소 선택이 가장 크게 청구한 비용 */
  const gaps = KPIS.map((x) => ({ k: x.k, g: us.v[x.k] - me.v[x.k] })).sort((a, b) => a.g - b.g);
  const worst = gaps[0];
  const culprits = con.filter((c) => !c.same && c.d[worst.k] < 0).sort((a, b) => a.d[worst.k] - b.d[worst.k]).slice(0, 3);
  const cal = MONTHS.map((m) => ({ m, list: ITEMS.filter((it) => it.month === m) }));
  return `<div class="stack">
    <div class="act-head stack-s"><p class="eyebrow">한 해가 끝났습니다</p><h2>${esc(S.info.campus)}캠퍼스의 1년</h2><p class="lead">점수가 아니라 흐름입니다. 다섯 지표를 하나씩 눌러 보세요.</p></div>
    <div class="sheet stack">
      <div class="tabs">${KPIS.map((x) => `<button class="pill ${k === x.k ? "on" : ""}" data-tab="${x.k}">${esc(x.name)}</button>`).join("")}</div>
      <div class="chartbox">${chartSVG(k, S.revealed)}</div>
      <div class="legend"><span><i class="me"></i>이번 선택의 1년</span>${S.revealed ? `<span><i class="us"></i>평소대로 했을 때의 1년</span>` : ""}</div>
      ${S.revealed ? `<div class="reveal stack-s">${worst.g < 0 ? `<p class="big">평소의 선택이 가장 크게 청구한 비용은 <b>${esc(KN[worst.k].name)}</b>입니다.</p>
          <p>${culprits.length ? culprits.map((c) => `<span class="tag dn">${c.it.id}번 ${esc(c.it.title.length > 22 ? c.it.title.slice(0, 22) + "…" : c.it.title)}</span>`).join(" ") : ""}</p>
          <p class="muted">이 간극은 실패의 증거가 아니라, 무엇을 바꾸고 어떤 지원을 받을지 정하는 재료입니다.</p>` : `<p class="big">이번 선택과 평소의 선택이 거의 같은 1년을 만들었습니다.</p><p class="muted">평소 습관이 이미 이번 결정과 가깝다는 뜻입니다. 놓친 업무 달력에서 남은 빈칸을 살펴보세요.</p>`}</div>`
      : `<button class="btn red block reveal-btn" data-act="reveal">평소의 나였다면, 이 1년은 어땠을까요?</button>`}
    </div>
    ${S.revealed ? `
    <div class="sheet stack-s"><h3>놓친 업무 달력</h3><p class="muted">✓ 직접 챙김 · ◐ 맡김·절충 · ✕ 이번에 미룬 일 · ● 평소엔 미루던 일</p>
      <div class="cal">${cal.map((c) => `<div class="cm"><b>${c.m}월</b>${c.list.map((it) => { const o = it.opts[S.chosen[it.id]], u = it.opts[S.usual[it.id]];
        return `<span class="ci ${o && o.kind === "skip" ? "miss" : o && o.kind === "dlg" ? "half" : "ok"}"><span>${o && o.kind === "skip" ? "✕" : o && o.kind === "dlg" ? "◐" : "✓"} ${it.id}번${u && u.kind === "skip" ? ' <em class="dot">● 평소 미룸</em>' : ""}</span><small>${esc(it.support.name)}</small></span>`; }).join("") || '<span class="ci none">·</span>'}</div>`).join("")}</div></div>
    <div class="sheet stack-s"><h3>지표가 움직인 이유</h3>${me.events.map((e) => `<div class="ret"><p>${esc(e.msg)}</p><p class="why">${e.act === 5 ? "한 해 뒤" : ACTS[e.act - 1].name} · 이 선택 때문 · ${esc(e.why)} ${fxTags(e.fx)}</p></div>`).join("") || '<p class="muted">몇 달 뒤 돌아온 결과가 없습니다.</p>'}
      ${Object.keys(S.preds).length ? `<p class="muted">예측 칩: ${Object.keys(S.preds).map((id) => `${id}번 ${esc(KN[S.preds[id]].short)}`).join(" · ")}</p>` : ""}</div>
    <div class="sheet stack-s"><p class="eyebrow">운영 습관</p><h3>${esc(H.name)}</h3><p>${esc(H.desc)}</p>
      <div class="kinds"><span>평소 직접 ${H.kinds.do}</span><span>맡김 ${H.kinds.dlg}</span><span>미룸 ${H.kinds.skip}</span></div>
      ${H.topR ? `<p>미루는 이유로 가장 많이 고른 것은 <b>"${esc(RN[H.topR].name)}"</b>입니다. 필요한 것은 <b>${esc(RN[H.topR].need)}</b>에 가깝습니다.</p>` : ""}</div>
    <div class="sheet stack-s"><h3>본사에 요청할 지원 (3~5개)</h3><p class="muted">평소에 미루던 일을 중심으로 골랐습니다. 빼거나 더할 수 있습니다.</p>
      ${[...new Set([...cand, ...S.support])].map((id) => { const it = byId[id]; const on = S.support.includes(id);
        return `<label class="sup ${on ? "on" : ""}"><input type="checkbox" data-sup="${id}" ${on ? "checked" : ""}><span><b>${esc(it.support.name)}</b><small class="todo">이번 주 할 일 · ${esc(it.support.todo)}</small><small>${esc(it.support.res)}</small>${it.support.gap ? `<small class="gap">본사 준비 중 · ${esc(it.support.gap)}</small>` : ""}</span></label>`; }).join("")}
      <details><summary>다른 안건의 지원 더 보기</summary>${ITEMS.filter((it) => !cand.includes(it.id) && !S.support.includes(it.id)).map((it) => `<label class="sup"><input type="checkbox" data-sup="${it.id}"><span><b>${esc(it.support.name)}</b><small class="todo">이번 주 할 일 · ${esc(it.support.todo)}</small><small>${it.id}번 · ${esc(it.support.res)}</small></span></label>`).join("")}</details>
      ${adminGaps().length ? `<div class="stack-s"><p class="flabel">행정 체크에서 비어 있던 항목 (함께 요청됩니다)</p>${adminGaps().map((x) => `<p class="tag dn">${esc(x.name)}</p>`).join(" ")}</div>` : ""}
      <div class="field"><label for="extra">그 밖에 필요한 지원</label><textarea id="extra" rows="2">${esc(S.extra)}</textarea></div></div>
    <div class="sheet stack-s"><h3>돌아보기</h3><p class="muted">본사 담당자와 방문 컨설팅 때 함께 이야기합니다.</p>
      ${REFLECT.map((q, i) => `<div class="field"><label for="rf${i}">${esc(q)}</label><textarea id="rf${i}" data-rf="${i}" rows="2">${esc(S.reflect[i])}</textarea></div>`).join("")}</div>
    ${S.submitted ? `<div class="sheet note"><p><b>본사에 제출했습니다.</b> 본사 담당자가 다음 방문 때 이 화면을 함께 봅니다.</p></div>` : `<p class="flag" id="subErr" hidden></p><button class="btn red block" data-act="submit">본사에 제출하기</button>`}
    <div class="sheet stack-s"><p class="muted">다른 선택으로 다시 해 보고 싶으시면 처음부터 새로 할 수 있습니다. 본사에 제출한 결과는 지워지지 않고, 이 기기에 남은 기록만 지워집니다.</p><button class="btn block" data-act="reset">처음부터 새로 하기</button></div>
    ` : ""}
  </div>`;
}

/* ───── 제출 ───── */
async function submit() {
  const btn = $app.querySelector('[data-act="submit"]'); const err = document.getElementById("subErr");
  if (S.support.length < 1) { err.hidden = false; err.textContent = "요청할 지원을 하나 이상 골라 주세요."; return; }
  btn.disabled = true; btn.textContent = "제출하는 중…";
  const me = simulate(S.chosen), us = simulate(S.usual), H = habit();
  const body = {
    campus: S.info.campus, director: S.info.director, ctype: S.info.type, years: S.info.years,
    students: Number(S.info.students) || null, teachers: Number(S.info.teachers) || null, region: S.info.region, version: C.version,
    usual: S.usual, chosen: S.chosen, reasons: S.reasons, predictions: S.preds,
    curves: { me: me.pts, usual: us.pts }, habit: H.name,
    support: [...S.support.map((id) => ({ id, name: byId[id].support.name, todo: byId[id].support.todo, gap: byId[id].support.gap || null })), ...adminGaps().map((x) => ({ id: "admin-" + x.k, name: "행정 체크: " + x.name, gap: null }))], extra: S.extra, reflections: S.reflect,
  };
  try {
    const r = await fetch(`${C.url}/rest/v1/${C.table}`, { method: "POST", headers: { apikey: C.key, "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
    S.submitted = true; save(); render();
  } catch (e) {
    btn.disabled = false; btn.textContent = "다시 제출하기"; err.hidden = false;
    err.textContent = `제출하지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요. 기록은 이 기기에 남아 있습니다. (${String(e.message).slice(0, 120)})`;
  }
}

/* ───── 렌더·이벤트 ───── */
function render(flash, anim) {
  const m = { start: vStart, brief: vBrief, act: vAct, item: vItem, actEnd: vActEnd, result: vResult, done: vResult };
  $app.innerHTML = (m[S.step] || vStart)();
  $stage.textContent = S.step === "start" ? "원장 In-Tray" : S.step === "brief" ? "브리핑" : ["result", "done"].includes(S.step) ? "한 해의 결과" : ACTS[S.act - 1].name;
  const prog = S.step === "result" ? 100 : (Object.keys(S.chosen).length / ITEMS.length) * 100;
  document.getElementById("bar").style.width = prog + "%";
  renderGauge(flash);
  $app.classList.remove("anim"); if (anim && !RM) { void $app.offsetWidth; $app.classList.add("anim"); }
}
const RM = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function season(a, then) {
  const A = ACTS[a - 1]; const el = document.createElement("div"); el.className = `season s${a}`;
  el.innerHTML = `<div class="season-in"><p class="eyebrow">${esc(A.months)}</p><h2>${esc(A.name)}</h2><p>${esc(A.intro)}</p><span class="skip">눌러서 넘기기</span></div>`;
  document.body.appendChild(el); then();
  if (RM) { el.remove(); return; }
  const close = () => { el.classList.add("out"); setTimeout(() => el.remove(), 600); };
  const t = setTimeout(close, 2600); el.addEventListener("click", () => { clearTimeout(t); close(); });
}
function go(step, flash) { S.step = step; if (step !== "start") resumeStep = "start"; save(); render(flash, true); window.scrollTo(0, 0); }

$app.addEventListener("submit", (e) => {
  e.preventDefault(); const g = (id) => document.getElementById(id).value.trim();
  Object.assign(S.info, { campus: g("campus"), director: g("director"), students: g("students"), teachers: g("teachers") });
  const err = document.getElementById("startErr");
  if (!S.info.campus || !S.info.type) { err.hidden = false; err.textContent = "캠퍼스 이름과 유형을 골라 주세요."; return; }
  go("brief");
});
$app.addEventListener("input", (e) => {
  if (e.target.id === "extra") { S.extra = e.target.value; save(); }
  if (e.target.dataset.rf !== undefined) { S.reflect[+e.target.dataset.rf] = e.target.value; save(); }
  if (["campus", "director", "students", "teachers"].includes(e.target.id)) { S.info[e.target.id] = e.target.value; save(); }
});
$app.addEventListener("change", (e) => {
  const ak = e.target.dataset.adm; if (ak) { if (e.target.checked) S.admin[ak] = true; else delete S.admin[ak]; save(); e.target.closest(".sup").classList.toggle("on", e.target.checked); return; }
  const id = e.target.dataset.sup; if (!id) return; const n = +id;
  if (e.target.checked) { if (S.support.length >= 5) { e.target.checked = false; alertInline("지원은 다섯 개까지 고를 수 있습니다."); return; } S.support.push(n); }
  else S.support = S.support.filter((x) => x !== n);
  save(); render();
});
function alertInline(t) { const el = document.getElementById("subErr"); if (el) { el.hidden = false; el.textContent = t; } }
$app.addEventListener("click", (e) => {
  const set = e.target.closest("[data-set]");
  if (set) { S.info[set.dataset.set] = set.dataset.v; save(); render(); return; }
  const op = e.target.closest("[data-open]");
  if (op) { openItem(+op.dataset.open); return; }
  const pk = e.target.closest("[data-pick]");
  if (pk && !pk.disabled) {
    const n = pk.dataset.pick;
    if (n === "usual" || n === "this") S.pick[n] = +pk.dataset.i; else S.pick[n] = pk.dataset.v;
    if (n === "usual" && byId[S.cur].opts[S.pick.usual].kind !== "skip") delete S.pick.reason;
    save(); render(); return;
  }
  const tab = e.target.closest("[data-tab]"); if (tab) { S.kpiTab = tab.dataset.tab; save(); render(); $app.classList.add("retab"); return; }
  const a = e.target.closest("[data-act]")?.dataset.act; if (!a) return;
  if (a === "resume") { S.step = resumeStep === "start" ? "act" : resumeStep; resumeStep = "start"; go(S.step); }
  else if (a === "reset") { if (!hasRecord() && S.step === "start" || confirmReset()) { S = fresh(); resumeStep = "start"; resetArmed = false; save(); lastVals = null; go("start"); } }
  else if (a === "begin") { S.act = 1; lastVals = null; season(1, () => go("act")); }
  else if (a === "inbox") go("act");
  else if (a === "toStart") go("start");
  else if (a === "next") { const n = nextOpen(byId[S.cur]); if (n) openItem(n.id); else go("act"); }
  else if (a === "redo") {
    const id = S.cur; S.pick = { usual: S.usual[id], this: S.chosen[id], reason: S.reasons[id], pred: S.preds[id] };
    delete S.chosen[id]; delete S.usual[id]; delete S.reasons[id]; delete S.preds[id]; save(); render(true);
  }
  else if (a === "confirm") {
    const it = byId[S.cur], P = S.pick;
    S.usual[it.id] = P.usual; S.chosen[it.id] = P.this;
    if (P.reason) S.reasons[it.id] = P.reason; else delete S.reasons[it.id];
    if (P.pred) S.preds[it.id] = P.pred;
    save(); render(true); const f = $app.querySelector(".fb"); if (f) { f.classList.add("pop"); const nb = f.querySelector(".gold-next") || f; nb.scrollIntoView({ behavior: RM ? "auto" : "smooth", block: "center" }); }
  }
  else if (a === "endAct") go("actEnd", true);
  else if (a === "nextAct") { if (S.act < 4) { S.act++; season(S.act, () => go("act", true)); } else go("result", true); }
  else if (a === "reveal") { S.revealed = true; save(); render(false, false); $app.classList.add("revealing"); const c = $app.querySelector(".chartbox"); if (c) c.scrollIntoView({ behavior: RM ? "auto" : "smooth", block: "center" }); }
  else if (a === "submit") submit();
});
let resetArmed = false;
function confirmReset() { if (resetArmed) return true; resetArmed = true; const b = $app.querySelector('[data-act="reset"]'); if (b) b.textContent = "한 번 더 누르면 기록이 지워집니다"; return false; }
render();

/* 맨 위로 버튼 */
(() => { const b = document.createElement("button"); b.className = "totop"; b.type = "button"; b.setAttribute("aria-label", "맨 위로"); b.innerHTML = "▲<br>맨 위"; document.body.appendChild(b);
  const t = () => b.classList.toggle("show", window.scrollY > 500); window.addEventListener("scroll", t, { passive: true }); t();
  b.addEventListener("click", () => window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })); })();
