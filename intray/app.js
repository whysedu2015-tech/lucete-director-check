/* ───────── 루체테 원장 In-Tray '원장실의 1년' · 경영자 과정 · 원장용 화면 ───────── */
const C = window.LUCETE_CFG;
const KEY = "lucete-intray-v2";
const $app = document.getElementById("app");
const $gauge = document.getElementById("gauge");
const $stage = document.getElementById("stage");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const byId = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
const KN = Object.fromEntries(KPIS.map((k) => [k.k, k]));
const RN = Object.fromEntries(REASONS.map((r) => [r.k, r]));
const PN = Object.fromEntries(PRINCIPLES.map((p) => [p.k, p]));
const POINTS = ["3월", "5월 말", "8월 말", "11월 말", "2월 말"];
/* 받침에 맞는 조사: jo("학습관리", "이", "가") → "학습관리가" */
const jo = (w, a, b) => { const c = String(w).trim().slice(-1).charCodeAt(0) - 0xac00; if (c < 0 || c > 11171) return w + b; const f = c % 28; if (a === "으로") return w + (f === 0 || f === 8 ? "로" : "으로"); return w + (f ? a : b); };
const ASK = { own: "오너십", lead: "리더십", both: "오너십과 리더십" };
const RM = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const fresh = () => ({ v: 2, step: "start", info: {}, pledge: { k: null, text: "" }, act: 1, chosen: {}, detail: {}, cur: null, pick: {},
  actReason: {}, memo: {}, kpiTab: "e", admin: {}, support: null, extra: "", reflect: ["", "", ""], called: false, submitted: false, startedAt: new Date().toISOString() });
let S = fresh();
try { const x = JSON.parse(localStorage.getItem(KEY) || "null"); if (x && x.v === 2) S = Object.assign(fresh(), x); } catch (e) {}
/* 다시 열면 항상 첫 화면부터: 마지막 화면은 기억만 해 둔다 */
let resumeStep = S.step; S.step = "start";
const hasRecord = () => resumeStep !== "start" || Object.keys(S.chosen).length > 0;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

/* ───── 시뮬레이션 ───── */
const clamp = (x) => Math.max(0, Math.min(100, x));
function startVals() { const t = TYPES.find((x) => x.k === S.info.type) || TYPES[0]; return { ...t.start }; }
function addFx(v, fx) { for (const k in fx || {}) v[k] = clamp(v[k] + fx[k]); }
function simulate(choices, upto = 4, final = true) {
  const v = startVals(); const pts = [{ ...v }]; const events = [];
  for (let a = 1; a <= upto; a++) {
    ITEMS.forEach((it) => { const o = it.opts[choices[it.id]]; if (o && o.later && o.later.act === a && it.act < a) { addFx(v, o.later.fx); events.push({ act: a, id: it.id, ...o.later }); } });
    ITEMS.filter((it) => it.act === a).forEach((it) => { const o = it.opts[choices[it.id]]; if (o) addFx(v, o.now); });
    if (v.t < 40) v.p = clamp(v.p - 2); if (v.p < 40) v.e = clamp(v.e - 2);
    if (a === 4 && final) ITEMS.forEach((it) => { const o = it.opts[choices[it.id]]; if (o && o.later && o.later.act === 5) { addFx(v, o.later.fx); events.push({ act: 5, id: it.id, ...o.later }); } });
    pts.push({ ...v });
  }
  return { v, pts, events };
}
function liveVals() {
  if (["result", "call"].includes(S.step)) return simulate(S.chosen).v;
  const v = startVals();
  for (let a = 1; a <= S.act; a++) {
    ITEMS.forEach((it) => { const o = it.opts[S.chosen[it.id]]; if (o && o.later && o.later.act === a && it.act < a) addFx(v, o.later.fx); });
    ITEMS.filter((it) => it.act === a).forEach((it) => { const o = it.opts[S.chosen[it.id]]; if (o) addFx(v, o.now); });
    if (a < S.act || S.step === "actEnd") { if (v.t < 40) v.p = clamp(v.p - 2); if (v.p < 40) v.e = clamp(v.e - 2); }
  }
  return v;
}
let lastVals = null;
function renderGauge(flash) {
  if (["start", "brief", "pledge", "call"].includes(S.step)) { $gauge.hidden = true; return; }
  $gauge.hidden = false;
  const v = liveVals();
  $gauge.innerHTML = `<div class="g-in">${KPIS.map((k) => {
    const d = lastVals && flash ? v[k.k] - lastVals[k.k] : 0;
    return `<div class="g ${d > 0 ? "fu" : d < 0 ? "fd" : ""}" title="${esc(k.name)}"><span class="gl">${esc(k.short)}${d > 0 ? ' <b class="up">▲</b>' : d < 0 ? ' <b class="dn">▼</b>' : ""}</span><span class="gb"><i style="width:${v[k.k]}%" class="${v[k.k] < 35 ? "low" : ""}"></i></span></div>`;
  }).join("")}</div>`;
  lastVals = v;
}

/* ───── 4막 예산 ───── */
function budgetInfo() {
  const f = S.detail[14]; const add = f !== undefined ? byId[14].ui.ch[f.f].add : 0;
  const total = BUDGET_START + add; const used15 = S.chosen[15] !== undefined ? byId[15].cost : 0;
  const alloc = (S.detail[16] && S.detail[16].alloc) || {}; const used16 = Object.values(alloc).reduce((a, b) => a + b, 0) * BUDGET_UNIT;
  return { total, used15, used16, left: total - used15 - used16, for16: total - used15 };
}
const won = (n) => `${n.toLocaleString("ko-KR")}만원`;
function budgetBar(extraUsed) {
  const b = budgetInfo(); const used = b.used15 + (extraUsed !== undefined ? extraUsed : b.used16); const left = b.total - used;
  return `<div class="budget"><div class="bud-top"><span>겨울 홍보비</span><b>${won(left)} 남음</b><small>전체 ${won(b.total)}</small></div><div class="bud-bar"><i style="width:${Math.min(100, (used / Math.max(1, b.total)) * 100)}%"></i></div></div>`;
}

/* ───── 안건 결정 → 결과 번호 ───── */
function outcome(it, P) {
  const u = it.ui;
  if (it.mode === "order") { const hit = (P.seq || []).slice(0, u.top).filter((k) => u.cards.find((c) => c.k === k).best).length; return hit >= u.top ? 0 : hit >= 1 ? 1 : 2; }
  if (it.mode === "reply") { const s = u.parts.reduce((a, p, i) => a + p.ch[P.parts[i]].s, 0); return s >= 4 ? 0 : s >= 2 ? 1 : 2; }
  if (it.mode === "call" || it.mode === "meet") { const s = u.turns.reduce((a, t, i) => a + t.ch[P.turns[i]].s, 0) / (2 * u.turns.length); return s >= 0.75 ? 0 : s >= 0.4 ? 1 : 2; }
  if (it.mode === "dilemma") return P.d === "a" ? 0 : 1;
  if (it.mode === "fund") return u.ch[P.f].o;
  if (it.mode === "vision") return u.ch[P.v].o;
  if (it.mode === "budget") {
    const a = P.alloc || {}; const units = Object.values(a).reduce((x, y) => x + y, 0); const cap = Math.floor(budgetInfo().for16 / BUDGET_UNIT);
    const maxShare = units ? Math.max(...Object.values(a)) / units : 1;
    if (a.refer > 0 && a.trial > 0 && units >= Math.ceil(cap * 0.6) && maxShare <= 0.6) return 0;
    if (a.refer > 0 || a.trial > 0) return 1; return 2;
  }
  return 2;
}
function isReady(it, P) {
  const u = it.ui; if (!P.read) return false;
  if (it.mode === "order") return (P.seq || []).length === u.cards.length;
  if (it.mode === "reply") return (P.parts || []).length === u.parts.length && P.parts.every((x) => x !== undefined && x !== null);
  if (it.mode === "call" || it.mode === "meet") return (P.turns || []).filter((x) => x !== undefined && x !== null).length === u.turns.length;
  if (it.mode === "dilemma") return !!P.d;
  if (it.mode === "fund") return P.f !== undefined;
  if (it.mode === "vision") return P.v !== undefined && (P.vision || "").trim().length >= 4;
  if (it.mode === "budget") return Object.values(P.alloc || {}).reduce((x, y) => x + y, 0) > 0;
  return false;
}
const sitText = (it) => (it.tt && it.tt[S.info.type]) || it.msg;
const qTag = (q) => (q === 2 ? `<span class="qt good">근거 있는 결정</span>` : q === 1 ? `<span class="qt mid">절반의 결정</span>` : `<span class="qt bad">놓친 결정</span>`);
const fxTags = (fx) => Object.keys(fx || {}).filter((k) => fx[k]).map((k) => `<span class="tag ${fx[k] > 0 ? "up" : "dn"}">${esc(KN[k].short)} ${fx[k] > 0 ? "▲" : "▼"}</span>`).join("");

/* ───── 화면: 시작·브리핑·원칙 ───── */
function vStart() {
  const i = S.info; const has = hasRecord(); const finished = ["result", "call"].includes(resumeStep);
  const seg = (name, list, cur) => `<div class="seg">${list.map((x) => `<button type="button" class="pill ${cur === x.k ? "on" : ""}" data-set="${name}" data-v="${esc(x.k)}">${esc(x.name)}${x.hint ? `<small>${esc(x.hint)}</small>` : ""}</button>`).join("")}</div>`;
  return `<div class="stack">
    <div class="hero stack-s"><p class="eyebrow">LUCETE · 원장 리더십 워크숍</p><h1>대표의 무게,<br>함께 드는 루체테</h1><p class="subt">In-Tray Exercise · 원장실의 1년</p>
      <p class="lead">3월부터 다음 해 2월까지, 학습·학부모·선생님·자금과 홍보에 관한 결정 ${ITEMS.length}개를 캠퍼스의 경영자로서 내립니다. 결정마다 경영 이론과 다른 원장님의 경험을 먼저 드립니다. 중간에 나가도 이 기기에서 이어서 할 수 있습니다.</p></div>
    <div class="greet"><div><img class="ph" src="director.jpg" alt="이선희 총괄이사" width="120" height="120"><p class="who"><b>이선희</b>루체테어학원 총괄이사</p></div>
      <div class="say"><p>원장님, 안녕하세요.</p><p>루체테어학원 총괄이사 이선희입니다. 바쁘신 중에 이 시간을 내 주셔서 고맙습니다. 저는 원장님의 성공을 진심으로 바랍니다.</p><p>학원을 오래 하다 보면 익숙함에 기대어 매너리즘에 빠지기 쉽고, 경험이 아직 많지 않으면 무엇부터 해야 할지 막막할 때가 있습니다. 누구에게나 오는 순간입니다.</p><p>오늘은 원장님을 한 캠퍼스의 경영자로 모시고, 1년 동안의 결정을 함께 내려 보려 합니다. 정답도 점수도 없습니다. 원장님이 쌓아 오신 경험을 경영의 눈으로 다시 보는 시간이 되기를 바랍니다. 필요한 것은 본사에 편하게 말씀해 주세요.</p><p>우리 학원이 지역 1타 학원이 될 때까지, 본사가 곁에서 함께 실행하겠습니다.</p><p class="sign">이선희 드림</p></div></div>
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
      <h2>루체테어학원 ${esc(S.info.campus)}캠퍼스 대표님께</h2>
      <p>3월, 새 학기가 시작됐습니다. ${esc(TYPE_LINE[S.info.type])}</p>
      <p>올해 본사와 함께 세운 목표는 두 가지입니다. <b>재원생 유지율 95% 이상</b>, 그리고 <b>신규 등록 전년 대비 30% 증가</b>.</p>
      <p>원장님은 이 캠퍼스의 경영자입니다. 앞으로 1년 동안 학습관리, 학부모관리, 직원관리, 자금과 홍보에 관한 결정이 차례로 올라옵니다. 어떤 결정은 원장님의 <b>오너십</b>(내가 책임질 결정)을, 어떤 결정은 <b>리더십</b>(사람을 움직이는 방식)을 묻습니다.</p>
      <p>어떤 결정을 하시든 <b>루체테 학습 방법</b>은 지킵니다. 정답을 찾는 영어에서 생각을 쓰는 영어로. 그 길 안에서 원장님만의 방법을 고르시면 됩니다.</p>
    </div>
    <div class="sheet stack-s"><h3>루체테처럼 배웁니다</h3>
      <div class="steps"><div><b>1</b><span><b>읽기</b> · 안건마다 경영 원리, 자료, 루체테 방법, 선배 원장의 한마디가 담긴 브리핑 카드를 먼저 읽습니다.</span></div>
      <div><b>2</b><span><b>이해</b> · 이 결정이 묻는 것이 오너십인지 리더십인지 확인합니다.</span></div>
      <div><b>3</b><span><b>생각과 표현</b> · 순서 정하기, 카톡 답장, 전화, 면담, 딜레마, 예산 나누기로 직접 결정합니다.</span></div>
      <div><b>4</b><span><b>피드백</b> · 상대의 반응과 계기판이 바로 움직입니다. 막이 끝나면 결과를 보고 한 줄 경영 메모를 씁니다.</span></div>
      <div><b>5</b><span>한 해가 끝나면 <b>본사 AI 컨설턴트</b>가 전화를 겁니다.</span></div></div></div>
    <button class="btn red block" data-act="toPledge">시작하기 전에, 내 경영 원칙 한 줄</button>
  </div>`;
}
function vPledge() {
  const P = S.pledge;
  return `<div class="stack">
    <button class="link" data-act="toBrief">← 브리핑</button>
    <div class="act-head stack-s"><p class="eyebrow">내 경영 원칙</p><h2>원장님은 무엇을 기준으로 결정하십니까?</h2>
      <p class="lead">가장 가까운 것을 하나 고르고, 원장님의 말로 고쳐 써 주세요. 한 해가 끝나면 이 문장과 실제 결정을 나란히 놓고 봅니다.</p></div>
    <div class="sheet stack-s">${PRINCIPLES.map((p) => `<button type="button" class="opt ${P.k === p.k ? "on" : ""}" data-pl="${p.k}"><span class="ok">✓</span><span><b>${esc(p.name)}</b><small class="sub">${esc(p.line)}</small></span></button>`).join("")}
      <div class="field"><label for="pledgeText">내 말로 쓰는 원칙 한 줄</label><textarea id="pledgeText" rows="2" placeholder="예: 아이가 실제로 느는 것을 기준으로 결정한다">${esc(P.text)}</textarea></div>
      <p class="flag" id="plErr" hidden></p></div>
    <button class="btn red block" data-act="begin">3월, 원장실 문을 엽니다</button>
  </div>`;
}

/* ───── 화면: 막 ───── */
function vAct() {
  const A = ACTS[S.act - 1]; const list = ITEMS.filter((it) => it.act === S.act);
  const back = simulate(S.chosen, S.act, false).events.filter((e) => e.act === S.act);
  const done = list.every((it) => S.chosen[it.id] !== undefined);
  return `<div class="stack">
    <div class="act-head stack-s"><p class="eyebrow">${esc(A.months)} · 이번 막은 ${esc(jo(A.ask, "을", "를"))} 묻습니다</p><h2>${esc(A.name)}</h2><p class="lead">${esc(A.intro)}</p></div>
    <details class="sheet theory" ${list.some((it) => S.chosen[it.id] !== undefined) ? "" : "open"}><summary><span class="eyebrow">이번 막의 이론</span><b>${esc(A.theory.title)}</b></summary>
      <div class="stack-s">${A.theory.lines.map((l) => `<p>${esc(l)}</p>`).join("")}<p class="muted">${esc(A.theory.src)}</p></div></details>
    ${back.length ? `<div class="sheet returns stack-s"><h3>지난 결정이 돌아왔습니다</h3>${back.map((e) => `<div class="ret"><p>${esc(e.msg)}</p><p class="why">이 결정 때문 · ${esc(e.why)} ${fxTags(e.fx)}</p></div>`).join("")}</div>` : ""}
    ${S.act === 4 ? budgetBar() : ""}
    <div class="inbox">${list.map((it, n) => { const c = S.chosen[it.id]; const o = c !== undefined ? it.opts[c] : null;
      return `<button class="mail ${o ? "done" : ""}" style="--i:${n}" data-open="${it.id}"><span class="mfrom">${esc(it.from)}<em>${it.month}월</em></span><span class="mt">${esc(it.title)}</span><span class="mrow"><span class="ask a-${it.ask}">${ASK[it.ask]}</span>${o ? qTag(o.q) : `<span class="mstate new">새 안건</span>`}</span></button>`; }).join("")}</div>
    ${done ? `<button class="btn red block" data-act="endAct">${esc(A.name)} 마무리하기</button>` : `<p class="muted center">안건을 모두 결정하면 이 막을 마무리할 수 있습니다.</p>`}
  </div>`;
}

/* ───── 화면: 안건 (읽기 → 이해 → 결정 → 피드백) ───── */
function vItem() {
  const it = byId[S.cur]; const P = S.pick; const done = S.chosen[it.id] !== undefined; const step = done ? 4 : P.read ? 3 : 1;
  const steps = ["읽기", "이해", "생각·표현", "피드백"];
  return `<div class="stack">
    <button class="link" data-act="inbox">← ${esc(ACTS[it.act - 1].name)} 안건함</button>
    <ol class="stepper">${steps.map((s, i) => `<li class="${i + 1 < step ? "ok" : i + 1 === step || (step === 3 && i === 1) ? "on" : ""}">${s}</li>`).join("")}</ol>
    <div class="chat stack-s"><p class="cmeta">${esc(it.from)} · ${it.month}월</p>
      <div class="bubble">${esc(sitText(it))}</div><h3 class="ctitle">${esc(it.title)}</h3></div>
    <div class="brief ${P.read ? "folded" : ""}"><p class="eyebrow">브리핑 카드</p>
      <dl><div><dt>경영 원리</dt><dd>${esc(it.brief.p)}</dd></div><div><dt>자료</dt><dd>${esc(it.brief.d)}</dd></div>
      <div class="lm"><dt>지킬 루체테 방법</dt><dd>${esc(it.brief.m)}</dd></div><div><dt>선배 원장 한마디</dt><dd>“${esc(it.brief.s)}”</dd></div></dl>
      ${P.read ? "" : `<button class="btn primary block" data-act="read">읽었습니다</button>`}</div>
    ${P.read ? `<div class="askq"><span class="ask a-${it.ask}">${ASK[it.ask]}</span><p>${esc(it.q)}</p></div>${decide(it, P, done)}` : ""}
    ${done ? vFeedback(it) : P.read ? `<p class="flag" id="itErr" hidden></p><button class="btn red block" data-act="confirm" ${isReady(it, P) ? "" : "disabled"}>이렇게 결정합니다</button>` : ""}
  </div>`;
}
function decide(it, P, done) {
  const u = it.ui; const dis = done ? "disabled" : "";
  if (it.mode === "order") {
    const seq = P.seq || [];
    return `<section class="stack-s"><p class="q">${esc(u.label)}</p><div class="order">${u.cards.map((c) => { const n = seq.indexOf(c.k);
      return `<button type="button" class="oc ${n >= 0 ? "on" : ""} ${n >= 0 && n < u.top ? "top" : ""}" data-ord="${c.k}" ${dis}><span class="on-n">${n >= 0 ? n + 1 : ""}</span><span>${esc(c.t)}</span></button>`; }).join("")}</div>
      ${seq.length && !done ? `<button type="button" class="link" data-act="ordReset">순서 다시 정하기</button>` : ""}</section>`;
  }
  if (it.mode === "reply") {
    const parts = P.parts || [];
    const msg = u.parts.map((p, i) => (parts[i] !== undefined && parts[i] !== null ? p.ch[parts[i]].t : "")).filter(Boolean).join(" ");
    return `<section class="stack-s"><p class="q">${esc(u.to)}에게 보낼 답장을 조각을 골라 완성하세요.</p>
      ${u.parts.map((p, i) => `<div class="stack-s"><p class="q sub">${esc(p.label)}</p>${p.ch.map((c, j) => `<button type="button" class="opt ${parts[i] === j ? "on" : ""}" data-part="${i}" data-j="${j}" ${dis}><span class="ok">${"ABC"[j]}</span><span>${esc(c.t)}</span></button>`).join("")}</div>`).join("")}
      <div class="kakao"><p class="k-to">${esc(u.to)}에게</p><div class="k-me">${msg ? esc(msg) : '<span class="muted">조각을 고르면 여기에 답장이 만들어집니다.</span>'}</div></div></section>`;
  }
  if (it.mode === "call" || it.mode === "meet") {
    const turns = P.turns || []; const call = it.mode === "call";
    if (call && !P.answered && !done) return `<section class="ring"><div class="ring-in"><span class="ring-ico" aria-hidden="true">☎</span><p class="eyebrow">전화가 왔습니다</p><h3>${esc(it.who)}</h3><button class="btn red" data-act="answer">받기</button></div></section>`;
    let out = `<section class="talk ${call ? "phone" : "office"}"><p class="eyebrow">${call ? `통화 중 · ${esc(it.who)}` : `원장실 · ${esc(it.who)}`}</p>`;
    for (let i = 0; i < u.turns.length; i++) {
      const t = u.turns[i]; out += `<div class="ln them"><span>${esc(t.say)}</span></div>`;
      if (turns[i] === undefined || turns[i] === null) { out += `<div class="stack-s">${t.ch.map((c, j) => `<button type="button" class="opt" data-turn="${i}" data-j="${j}" ${dis}><span class="ok">${"ABC"[j]}</span><span>${esc(c.t)}</span></button>`).join("")}</div>`; break; }
      const c = t.ch[turns[i]]; out += `<div class="ln me"><span>${esc(c.t)}</span></div><div class="ln them re"><span>${esc(c.re)}</span></div>`;
    }
    if (!done && turns.filter((x) => x !== undefined && x !== null).length) out += `<button type="button" class="link" data-act="talkReset">대화 처음부터 다시</button>`;
    return out + `</section>`;
  }
  if (it.mode === "dilemma") {
    const card = (k, x) => `<button type="button" class="dl ${P.d === k ? "on" : ""}" data-dl="${k}" ${dis}><b>${esc(x.t)}</b><small>${esc(x.sub)}</small></button>`;
    return `<section class="stack-s"><p class="q">둘 다 일리가 있습니다. 하나만 고를 수 있습니다.</p><div class="dls">${card("a", u.a)}<span class="vs">또는</span>${card("b", u.b)}</div>
      ${u.why && P.d ? `<div class="field"><label for="why">이렇게 고른 이유 한 줄 (선택)</label><input type="text" id="why" value="${esc(P.why || "")}" ${dis} placeholder="예: 루체테 수업이 곧 내신이라고 학부모를 설득할 수 있다"></div>` : ""}</section>`;
  }
  if (it.mode === "fund") {
    return `<section class="stack-s">${budgetBar()}<p class="q">${esc(u.label)}</p>${u.ch.map((c, j) => `<button type="button" class="opt ${P.f === j ? "on" : ""}" data-fund="${j}" ${dis}><span class="ok">${"ABC"[j]}</span><span>${esc(c.t)}${c.add ? `<em class="cost">홍보비 +${won(c.add)}</em>` : ""}</span></button>`).join("")}</section>`;
  }
  if (it.mode === "budget") {
    const a = P.alloc || {}; const units = Object.values(a).reduce((x, y) => x + y, 0); const cap = Math.floor(budgetInfo().for16 / BUDGET_UNIT);
    return `<section class="stack-s">${budgetBar(units * BUDGET_UNIT)}<p class="q">${esc(u.label)} ${budgetInfo().used15 ? `전체 ${won(budgetInfo().total)} 중 앞 결정에 ${won(budgetInfo().used15)}을 써서, ` : ""}쓸 수 있는 돈은 ${won(cap * BUDGET_UNIT)}입니다.</p>
      <div class="alloc">${CHANNELS.map((c) => `<div class="al"><span>${esc(c.name)}</span><div class="stp"><button type="button" data-al="${c.k}" data-d="-1" ${dis || !a[c.k] ? "disabled" : ""} aria-label="${esc(c.name)} 줄이기">−</button><b>${won((a[c.k] || 0) * BUDGET_UNIT)}</b><button type="button" data-al="${c.k}" data-d="1" ${dis || units >= cap ? "disabled" : ""} aria-label="${esc(c.name)} 늘리기">+</button></div></div>`).join("")}</div></section>`;
  }
  if (it.mode === "vision") {
    return `<section class="stack-s"><p class="q">${esc(u.prompt)}</p>
      <div class="field"><label for="vision">내년 우리 캠퍼스의 비전 한 문장</label><textarea id="vision" rows="2" ${dis} placeholder="예: ${esc(u.ex[0])}">${esc(P.vision || "")}</textarea></div>
      ${done ? "" : `<div class="chips">${u.ex.map((x, i) => `<button type="button" class="chip" data-vex="${i}">${esc(x)}</button>`).join("")}</div>`}
      <p class="q sub">이 비전으로 3월을 어떻게 시작하시겠습니까?</p>${u.ch.map((c, j) => `<button type="button" class="opt ${P.v === j ? "on" : ""}" data-vis="${j}" ${dis}><span class="ok">${"ABC"[j]}</span><span>${esc(c.t)}</span></button>`).join("")}</section>`;
  }
  return "";
}
function nextOpen(it) {
  const list = ITEMS.filter((x) => x.act === it.act); const i = list.indexOf(it);
  return [...list.slice(i + 1), ...list.slice(0, i)].find((x) => S.chosen[x.id] === undefined) || null;
}
function openItem(id) { S.cur = id; const d = S.detail[id]; S.pick = d ? { ...JSON.parse(JSON.stringify(d)), read: true, answered: true } : {}; go("item"); }
function vFeedback(it) {
  const o = it.opts[S.chosen[it.id]]; const talk = ["reply", "call", "meet"].includes(it.mode); const nx = nextOpen(it);
  const inner = it.ui.inner ? it.ui.inner[S.chosen[it.id]] : null;
  return `<div class="fb stack-s"><p class="eyebrow">결정 결과</p>
    ${talk ? `<div class="ln them big"><span>${esc(o.fb)}</span></div>` : `<p>${esc(o.fb)}</p>`}
    ${inner ? `<div class="inner"><p class="eyebrow">${esc(it.who || "상대")}의 속마음</p><p>${esc(inner)}</p></div>` : ""}
    <div class="note-line">${qTag(o.q)} <span class="ask a-${it.ask}">${ASK[it.ask]}</span><p>${esc(o.note)}</p></div>
    <p class="why">${fxTags(o.now) || '<span class="tag">당장은 변화 없음</span>'}</p>${o.later ? `<p class="muted">이 결정은 몇 달 뒤에 다시 돌아올 수 있습니다.</p>` : ""}
    <button class="btn block" data-act="redo">다시 결정하기</button>
    <div class="actions navrow"><button class="btn" data-act="inbox">← 안건함으로</button>${nx ? `<button class="btn gold-next" data-act="next"><span>다음 안건 →</span><small>${esc(nx.title.length > 13 ? nx.title.slice(0, 13) + "…" : nx.title)}</small></button>` : `<button class="btn gold-next" data-act="endAct"><span>마무리하기 →</span><small>이 막의 안건을 모두 결정했습니다</small></button>`}</div>
    <p class="muted">이 막을 마무리하기 전까지는 다시 결정할 수 있습니다.</p></div>`;
}

/* ───── 화면: 막 끝 (결과 → 이유 한 번 → 한 줄 경영 메모) ───── */
function actStats(a) {
  const list = ITEMS.filter((it) => it.act === a && S.chosen[it.id] !== undefined); const c = { 2: 0, 1: 0, 0: 0 };
  list.forEach((it) => c[it.opts[S.chosen[it.id]].q]++);
  return { c, avg: list.length ? list.reduce((s, it) => s + it.opts[S.chosen[it.id]].q, 0) / list.length : 0, n: list.length };
}
function actLine(a) {
  const st = actStats(a); const A = ACTS[a - 1];
  if (st.avg >= 1.6) return `${jo(A.ask, "을", "를")} 묻는 결정에서 근거를 세우고 책임 있게 움직였습니다. 이 감각을 캠퍼스의 기준으로 만들 차례입니다.`;
  if (st.avg >= 1) return `${jo(A.ask, "을", "를")} 묻는 결정의 절반은 근거가 분명했습니다. 놓친 결정에서 무엇이 원장님을 망설이게 했는지 살펴보세요.`;
  return `이번 막은 ${jo(A.ask, "을", "를")} 묻는 결정이 급한 일에 밀렸습니다. 원장님 탓이 아니라, 무엇이 막았는지 찾는 것이 먼저입니다.`;
}
function vActEnd() {
  const A = ACTS[S.act - 1]; const r = simulate(S.chosen, S.act, false); const a = r.pts[S.act - 1], b = r.pts[S.act]; const st = actStats(S.act);
  return `<div class="stack">
    <button class="link" data-act="inbox">← ${esc(A.name)} 안건함으로 돌아가기</button>
    <div class="act-head stack-s"><p class="eyebrow">${esc(A.months)} 마무리 · Try → Feedback → Adjust → Try again</p><h2>${esc(jo(A.name, "이", "가"))} 지나갔습니다</h2></div>
    <div class="sheet stack-s"><h3>이번 막의 변화</h3>${KPIS.map((k) => { const d = b[k.k] - a[k.k]; return `<div class="chg"><span>${esc(k.name)}</span><b class="${d > 0 ? "up" : d < 0 ? "dn" : ""}">${d > 0 ? "▲ 올랐습니다" : d < 0 ? "▼ 내려갔습니다" : "그대로입니다"}</b></div>`; }).join("")}</div>
    <div class="sheet stack-s"><p class="eyebrow">피드백 · ${esc(A.ask)}</p><div class="kinds"><span>근거 있는 결정 ${st.c[2]}</span><span>절반 ${st.c[1]}</span><span>놓침 ${st.c[0]}</span></div><p>${esc(actLine(S.act))}</p>
      <p class="muted">이론 다시 보기 · ${esc(A.theory.title)}</p></div>
    <div class="sheet stack-s"><h3>이번 막에서 가장 어려웠던 이유는요?</h3><p class="muted">한 번만 고릅니다. 본사가 어떤 지원을 준비할지 정하는 데 쓰입니다.</p>
      <div class="chips">${REASONS.map((x) => `<button type="button" class="chip ${S.actReason[S.act] === x.k ? "on" : ""}" data-rsn="${x.k}">${esc(x.name)}</button>`).join("")}</div></div>
    <div class="sheet stack-s"><h3>한 줄 경영 메모</h3><p class="muted">이번 막에서 얻은 나만의 경영 원칙을 한 줄로 써 보세요. 루체테 5단계의 마지막, Writing입니다.</p>
      <textarea id="memo" rows="2" placeholder="예: 담임이 알려 오면 먼저 고맙다고 한다">${esc(S.memo[S.act] || "")}</textarea></div>
    ${S.act === 1 ? `<div class="sheet stack-s"><h3>이번 학기 행정 체크</h3><p class="muted">이미 해 두신 것에 체크만 해 주세요. 체크하지 않은 항목은 결과의 본사 지원 목록에 함께 올라갑니다.</p>
      ${ADMIN_CHECK.map((x) => `<label class="sup ${S.admin[x.k] ? "on" : ""}"><input type="checkbox" data-adm="${x.k}" ${S.admin[x.k] ? "checked" : ""}><span><b>${esc(x.name)}</b><small>원장 업무 진단 ${esc(x.task)}</small></span></label>`).join("")}</div>` : ""}
    ${S.act === 2 ? `<div class="sheet note stack-s"><h3>워크숍에서는 여기서 잠시 멈춥니다</h3><p>1일차 디브리핑에서 1·2막의 결정을 테이블 원장님들과 함께 돌아봅니다. 내 결정의 근거를 직접 설명해 보세요. 기록은 이 기기에 저장되어 있습니다.</p></div>` : ""}
    <p class="flag" id="aeErr" hidden></p>
    <button class="btn red block" data-act="nextAct">${S.act < 4 ? `${esc(ACTS[S.act].name)}으로` : "한 해를 마무리합니다"}</button>
  </div>`;
}

/* ───── 결과 계산 ───── */
function profile() {
  const avg = (f) => { const l = ITEMS.filter(f).filter((it) => S.chosen[it.id] !== undefined); return l.length ? l.reduce((s, it) => s + it.opts[S.chosen[it.id]].q, 0) / l.length : 0; };
  const own = avg((it) => it.ask === "own" || it.ask === "both"), lead = avg((it) => it.ask === "lead" || it.ask === "both");
  let name, desc;
  if (own >= 1.5 && lead >= 1.5) { name = "근거로 책임지고 사람을 세우는 경영자"; desc = "결정마다 근거를 세우고, 선생님과 학부모를 움직이는 방식도 분명합니다. 이 방식을 캠퍼스의 기준과 양식으로 남기면 원장님이 없어도 돌아가는 캠퍼스가 됩니다."; }
  else if (own >= 1.5) { name = "책임지는 결정이 강한 경영자"; desc = "무엇을 지킬지, 어디에 투자할지 분명합니다. 다음은 그 결정을 선생님들이 함께 실행하도록 이끄는 리더십입니다."; }
  else if (lead >= 1.5) { name = "사람을 세우는 리더"; desc = "선생님과 학부모의 이야기를 듣고 함께 움직이는 힘이 있습니다. 다음은 숫자와 기준으로 책임지는 결정을 더하는 것입니다."; }
  else { name = "기준을 다시 세우는 중인 경영자"; desc = "바쁜 한 해 속에서 결정의 근거가 자주 급한 일에 밀렸습니다. 브리핑 카드의 원리 하나씩을 캠퍼스 기준으로 바꾸는 것부터 함께 하겠습니다."; }
  return { own, lead, name, desc };
}
function bestItem() {
  const tot = (o) => KPIS.reduce((s, k) => s + ((o.now || {})[k.k] || 0) + (((o.later || {}).fx || {})[k.k] || 0), 0);
  return ITEMS.filter((it) => S.chosen[it.id] !== undefined && it.opts[S.chosen[it.id]].q === 2).sort((a, b) => tot(b.opts[S.chosen[b.id]]) - tot(a.opts[S.chosen[a.id]]))[0] || null;
}
function hardestAct() { return [1, 2, 3, 4].map((a) => ({ a, avg: actStats(a).avg })).sort((x, y) => x.avg - y.avg)[0].a; }
function supportCand() {
  return ITEMS.filter((it) => S.chosen[it.id] !== undefined && it.opts[S.chosen[it.id]].q < 2)
    .sort((a, b) => it_q(a) - it_q(b) || a.id - b.id).map((it) => it.id);
}
const it_q = (it) => it.opts[S.chosen[it.id]].q;
const adminGaps = () => (Object.keys(S.admin).length || S.act > 1 || ["result", "call"].includes(S.step) ? ADMIN_CHECK.filter((x) => !S.admin[x.k]) : []);
function fundList() {
  const f = S.detail[14] ? S.detail[14].f : 2;
  return [f === 0 ? "승인된 본사 지원금 사용 계획을 다음 설명회 일정에 맞춰 적는다" : "본사 신규생 이벤트 비용 지원 신청서를 이번 달 안에 낸다",
    "손익표에 이번 달 재원생 수와 고정비를 적고, BEP까지 남은 인원을 계산한다",
    "다음 학기 특강 수익과 교재비 흐름을 월별로 적어 본다"];
}
function promoList() {
  const a = (S.detail[16] && S.detail[16].alloc) || {};
  const ord = CHANNELS.filter((c) => a[c.k] > 0).sort((x, y) => a[y.k] - a[x.k]);
  ["refer", "trial"].forEach((k) => { if (!ord.find((c) => c.k === k)) ord.push(CHANNELS.find((c) => c.k === k)); });
  return ord.slice(0, 3).map((c) => ({ ...c, amt: (a[c.k] || 0) * BUDGET_UNIT }));
}
function principleCheck() {
  const p = PN[S.pledge.k] || PRINCIPLES[0]; const me = simulate(S.chosen); const s = me.pts[0], e = me.v;
  const d = KPIS.map((k) => ({ k: k.k, d: e[k.k] - s[k.k] })).sort((x, y) => y.d - x.d); const mine = d.find((x) => x.k === p.kpi);
  return { p, top: d[0], mine, rank: d.indexOf(mine) + 1 };
}
function callLines() {
  const i = S.info; const who = i.director ? `${i.director} 원장님` : "원장님"; const pc = principleCheck(); const best = bestItem(); const pf = profile();
  const ha = hardestAct(); const r = S.actReason[ha]; const vis = S.detail[18] && S.detail[18].vision;
  const L = [`${who}, 안녕하세요. 루체테 본사 AI 컨설턴트입니다. ${i.campus}캠퍼스의 1년, 정말 수고 많으셨습니다.`];
  L.push(`처음에 원장님은 '${S.pledge.text || pc.p.name}'라고 쓰셨습니다.`);
  if (pc.rank === 1) L.push(`실제로 한 해 동안 가장 크게 자란 것도 ${jo(KN[pc.p.kpi].name, "이었", "였")}습니다. 원칙과 결정이 같은 방향을 보고 있었습니다.`);
  else if (pc.mine.d >= 0) L.push(`실제 결정에서 가장 크게 자란 것은 ${jo(KN[pc.top.k].name, "이었", "였")}고, 원칙으로 쓰신 ${jo(KN[pc.p.kpi].name, "은", "는")} 그다음이었습니다. 원칙이 결정의 중심에 더 자주 서도록 해 보시면 좋겠습니다.`);
  else L.push(`그런데 원칙으로 쓰신 ${jo(KN[pc.p.kpi].name, "은", "는")} 한 해 동안 오히려 내려갔습니다. 말하는 원칙과 실제로 쓰는 원칙 사이의 이 간극은 실패가 아니라, 다음 해를 바꿀 가장 좋은 재료입니다.`);
  if (best) L.push(`가장 빛난 결정은 ${ACTS[best.act - 1].name}의 '${best.title}'였습니다. ${best.opts[S.chosen[best.id]].note}`);
  L.push(`이번 1년의 원장님은 '${pf.name}'에 가깝습니다. ${pf.desc}`);
  L.push(`가장 어려웠던 때는 ${jo(ACTS[ha - 1].name, "이었", "였")}습니다.${r ? ` 원장님이 고른 이유는 '${RN[r].name}'였지요. 본사는 ${jo(RN[r].need, "으로", "로")} 돕겠습니다.` : ""}`);
  if (vis) L.push(`내년 비전, '${vis}'. 이 문장을 선생님들과 함께 지켜 가시길 응원합니다.`);
  L.push(`바로 실행할 목록을 화면에 보내 드렸습니다. 메일로도 받아 보실 수 있습니다. 다음 방문 때 뵙겠습니다. 고맙습니다.`);
  return L;
}

/* ───── 화면: 본사 AI 컨설턴트 전화 ───── */
let callIdx = -1, callMuted = false, callTimer = null;
function vCall() {
  const L = callLines(); const ring = callIdx < 0;
  return `<div class="call ${ring ? "ringing" : ""}">
    <div class="call-top"><span class="call-ava" aria-hidden="true">AI</span><p class="eyebrow">${ring ? "전화가 왔습니다" : "통화 중"}</p><h2>루체테 본사 AI 컨설턴트</h2><p class="muted">${esc(S.info.campus)}캠퍼스 · 1년 결과 리뷰</p></div>
    ${ring ? `<div class="call-act"><button class="btn red big-call" data-act="pickup">받기</button><p class="muted center">소리가 나옵니다. 소리를 켜 주세요.</p></div>`
      : `<div class="subs" aria-live="polite">${L.map((l, n) => `<p class="${n === callIdx ? "now" : n < callIdx ? "past" : "next"}">${esc(l)}</p>`).join("")}</div>
      <div class="call-act row"><button class="btn" data-act="mute">${callMuted ? "소리 켜기" : "소리 끄기"}</button><button class="btn" data-act="replay">처음부터 다시 듣기</button><button class="btn red" data-act="hangup">${callIdx >= L.length - 1 ? "실행 목록 보기" : "통화 끝내기"}</button></div>`}
  </div>`;
}
function speakFrom(n) {
  const L = callLines(); callIdx = n; clearTimeout(callTimer);
  if (window.speechSynthesis) speechSynthesis.cancel();
  render(); const now = $app.querySelector(".subs .now"); if (now) now.scrollIntoView({ behavior: RM ? "auto" : "smooth", block: "center" });
  if (n >= L.length) return;
  let moved = false; const next = () => { if (moved) return; moved = true; clearTimeout(callTimer); if (S.step === "call" && callIdx === n && n < L.length - 1) speakFrom(n + 1); };
  const v = window.speechSynthesis ? speechSynthesis.getVoices().find((x) => /ko/i.test(x.lang)) : null;
  if (v && !callMuted) {
    const u = new SpeechSynthesisUtterance(L[n]); u.lang = "ko-KR"; u.rate = 1.02; u.voice = v;
    u.onend = next; u.onerror = next; speechSynthesis.speak(u);
    callTimer = setTimeout(next, 2500 + L[n].length * 180);
  } else callTimer = setTimeout(next, 1800 + L[n].length * 75);
}
function stopCall() { clearTimeout(callTimer); if (window.speechSynthesis) speechSynthesis.cancel(); }

/* ───── 화면: 결과 (실행 목록) ───── */
function chartSVG(k) {
  const W = 640, H = 220, L = 34, R = 18, T = 16, B = 34; const me = simulate(S.chosen).pts;
  const x = (i) => L + (i * (W - L - R)) / (POINTS.length - 1), all = me.map((p) => p[k]), lo = Math.max(0, Math.min(...all) - 12), hi = Math.min(100, Math.max(...all) + 12), y = (v) => T + ((hi - v) * (H - T - B)) / Math.max(1, hi - lo);
  const path = me.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join(" ");
  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="${esc(KN[k].name)} 1년 흐름">
    ${[0.25, 0.5, 0.75].map((f) => lo + (hi - lo) * f).map((g) => `<line x1="${L}" x2="${W - R}" y1="${y(g)}" y2="${y(g)}" class="gr"/>`).join("")}
    <text x="${L - 6}" y="${y(hi - (hi - lo) * 0.08)}" class="ax" text-anchor="end">높음</text><text x="${L - 6}" y="${y(lo + (hi - lo) * 0.08)}" class="ax" text-anchor="end">낮음</text>
    ${POINTS.map((p, i) => `<text x="${x(i)}" y="${H - 10}" class="ax" text-anchor="middle">${p}</text>`).join("")}
    <defs><linearGradient id="meFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--navy)" stop-opacity=".18"/><stop offset="1" stop-color="var(--navy)" stop-opacity="0"/></linearGradient></defs>
    <path d="${path} L${x(me.length - 1)},${H - B} L${x(0)},${H - B} Z" fill="url(#meFill)" class="mearea"/>
    <path d="${path}" class="ln me" pathLength="1"/>${me.map((p, i) => `<circle cx="${x(i)}" cy="${y(p[k])}" r="4.5" class="dt me" style="--d:${0.2 + i * 0.25}s"/>`).join("")}
  </svg>`;
}
function vResult() {
  const me = simulate(S.chosen); const pf = profile(); const pc = principleCheck(); const k = S.kpiTab;
  if (!S.support) { S.support = supportCand().slice(0, 3); save(); }
  const cand = supportCand().slice(0, 6); const vis = S.detail[18] && S.detail[18].vision;
  return `<div class="stack">
    <div class="act-head stack-s"><p class="eyebrow">한 해가 끝났습니다</p><h2>${esc(S.info.campus)}캠퍼스의 1년</h2><p class="lead">점수가 아니라 흐름과 실행입니다.</p></div>
    <div class="sheet stack-s pledge-vs"><p class="eyebrow">원칙과 실제</p>
      <div class="pv"><div><small>내가 쓴 원칙</small><p>“${esc(S.pledge.text || pc.p.name)}”</p></div><div><small>실제로 가장 자란 것</small><p><b>${esc(KN[pc.top.k].name)}</b> · 원칙의 지표(${esc(KN[pc.p.kpi].short)})는 ${pc.rank}번째</p></div></div>
      ${vis ? `<p>내년 비전 · <b>“${esc(vis)}”</b></p>` : ""}
      <p class="muted">말하는 원칙과 실제로 쓰는 원칙의 간극(Argyris & Schön)은 실패의 증거가 아니라 다음 해를 바꿀 재료입니다.</p>
      <button class="btn block" data-act="recall">AI 컨설턴트 전화 다시 듣기</button></div>
    <div class="sheet stack-s"><p class="eyebrow">이번 1년의 경영자</p><h3>${esc(pf.name)}</h3><p>${esc(pf.desc)}</p>
      <div class="actrows">${ACTS.map((A) => { const st = actStats(A.n); return `<div class="ar"><b>${esc(A.name)}</b><span>${esc(A.ask)}</span><span class="kinds"><span>근거 ${st.c[2]}</span><span>절반 ${st.c[1]}</span><span>놓침 ${st.c[0]}</span></span>${S.actReason[A.n] ? `<small>어려웠던 이유 · ${esc(RN[S.actReason[A.n]].name)}</small>` : ""}${S.memo[A.n] ? `<small class="memo">메모 · ${esc(S.memo[A.n])}</small>` : ""}</div>`; }).join("")}</div></div>
    <div class="sheet stack">
      <div class="tabs">${KPIS.map((x) => `<button class="pill ${k === x.k ? "on" : ""}" data-tab="${x.k}">${esc(x.name)}</button>`).join("")}</div>
      <div class="chartbox">${chartSVG(k)}</div></div>
    <div class="sheet stack-s"><h3>지표가 움직인 이유</h3>${me.events.map((e) => `<div class="ret"><p>${esc(e.msg)}</p><p class="why">${e.act === 5 ? "한 해 뒤" : ACTS[e.act - 1].name} · ${esc(e.why)} ${fxTags(e.fx)}</p></div>`).join("") || '<p class="muted">몇 달 뒤 돌아온 결과가 없습니다.</p>'}</div>
    <div class="sheet stack-s action-list"><p class="eyebrow">바로 실행 목록</p>
      <h3>자금 준비 3가지</h3><ol>${fundList().map((x) => `<li>${esc(x)}</li>`).join("")}</ol>
      <h3>이번 달 홍보 3가지</h3><ol>${promoList().map((c) => `<li><b>${esc(c.name)}</b>${c.amt ? ` · ${won(c.amt)}` : ""}<br><span>${esc(c.todo)}</span></li>`).join("")}</ol></div>
    <div class="sheet stack-s"><h3>본사에 요청할 지원 (1~5개)</h3><p class="muted">절반이거나 놓친 결정을 중심으로 골랐습니다. 빼거나 더할 수 있습니다.</p>
      ${[...new Set([...cand, ...S.support])].map((id) => { const it = byId[id]; const on = S.support.includes(id); const r = S.actReason[it.act];
        return `<label class="sup ${on ? "on" : ""}"><input type="checkbox" data-sup="${id}" ${on ? "checked" : ""}><span><b>${esc(it.support.name)}</b><small class="todo">이번 주 할 일 · ${esc(it.support.todo)}</small><small>${esc(it.support.res)}</small>${r ? `<small>${esc(ACTS[it.act - 1].name)} 이유 · ${esc(RN[r].name)} → ${esc(RN[r].need)}</small>` : ""}${it.support.gap ? `<small class="gap">본사 준비 중 · ${esc(it.support.gap)}</small>` : ""}</span></label>`; }).join("")}
      <details><summary>다른 안건의 지원 더 보기</summary>${ITEMS.filter((it) => !cand.includes(it.id) && !S.support.includes(it.id)).map((it) => `<label class="sup"><input type="checkbox" data-sup="${it.id}"><span><b>${esc(it.support.name)}</b><small class="todo">이번 주 할 일 · ${esc(it.support.todo)}</small><small>${it.id}번 · ${esc(it.support.res)}</small></span></label>`).join("")}</details>
      ${adminGaps().length ? `<div class="stack-s"><p class="flabel">행정 체크에서 비어 있던 항목 (함께 요청됩니다)</p>${adminGaps().map((x) => `<p class="tag dn">${esc(x.name)}</p>`).join(" ")}</div>` : ""}
      <div class="field"><label for="extra">그 밖에 필요한 지원</label><textarea id="extra" rows="2">${esc(S.extra)}</textarea></div></div>
    <div class="sheet stack-s"><h3>돌아보기</h3><p class="muted">워크숍 2일차와 본사 담당자 방문 때 함께 이야기합니다.</p>
      ${REFLECT.map((q, i) => `<div class="field"><label for="rf${i}">${esc(q)}</label><textarea id="rf${i}" data-rf="${i}" rows="2">${esc(S.reflect[i])}</textarea></div>`).join("")}</div>
    <a class="btn block" id="mailBtn" href="${mailHref()}">실행 목록 메일로 보내기</a>
    ${S.submitted ? `<div class="sheet note"><p><b>본사에 제출했습니다.</b> 본사 담당자가 다음 방문 때 이 화면을 함께 봅니다.</p></div>` : `<p class="flag" id="subErr" hidden></p><button class="btn red block" data-act="submit">본사에 제출하기</button>`}
    <div class="sheet stack-s"><p class="muted">다른 결정으로 다시 해 보고 싶으시면 처음부터 새로 할 수 있습니다. 본사에 제출한 결과는 지워지지 않고, 이 기기에 남은 기록만 지워집니다.</p><button class="btn block" data-act="reset">처음부터 새로 하기</button></div>
  </div>`;
}
function mailText() {
  const pc = principleCheck(); const vis = S.detail[18] && S.detail[18].vision;
  const L = [`[원장실의 1년] ${S.info.campus}캠퍼스 바로 실행 목록`, "", `내 경영 원칙: ${S.pledge.text || pc.p.name}`, vis ? `내년 비전: ${vis}` : "", "",
    "■ 자금 준비 3가지", ...fundList().map((x, i) => `${i + 1}. ${x}`), "", "■ 이번 달 홍보 3가지", ...promoList().map((c, i) => `${i + 1}. ${c.name}${c.amt ? ` (${won(c.amt)})` : ""} - ${c.todo}`), "",
    "■ 본사에 요청한 지원", ...(S.support || []).map((id, i) => `${i + 1}. ${byId[id].support.name} - 이번 주 할 일: ${byId[id].support.todo}`), "",
    "■ 막별 경영 메모", ...ACTS.map((A) => (S.memo[A.n] ? `${A.name}: ${S.memo[A.n]}` : "")).filter(Boolean)];
  return L.filter((x, i, a) => !(x === "" && a[i - 1] === "")).join("\n");
}
const mailHref = () => `mailto:?subject=${encodeURIComponent(`[원장실의 1년] ${S.info.campus || ""}캠퍼스 바로 실행 목록`)}&body=${encodeURIComponent(mailText())}`;

/* ───── 제출 ───── */
async function submit() {
  const btn = $app.querySelector('[data-act="submit"]'); const err = document.getElementById("subErr");
  if (!S.support.length) { err.hidden = false; err.textContent = "요청할 지원을 하나 이상 골라 주세요."; return; }
  btn.disabled = true; btn.textContent = "제출하는 중…";
  const me = simulate(S.chosen), pf = profile(), pc = principleCheck();
  const body = {
    campus: S.info.campus, director: S.info.director, ctype: S.info.type, years: S.info.years,
    students: Number(S.info.students) || null, teachers: Number(S.info.teachers) || null, region: S.info.region, version: C.version,
    usual: { pledge: S.pledge, vision: (S.detail[18] && S.detail[18].vision) || "", principleRank: pc.rank, ownAvg: +pf.own.toFixed(2), leadAvg: +pf.lead.toFixed(2) },
    chosen: S.chosen, reasons: S.actReason, predictions: S.detail,
    curves: { me: me.pts }, habit: pf.name,
    support: [...S.support.map((id) => ({ id, name: byId[id].support.name, todo: byId[id].support.todo, gap: byId[id].support.gap || null })), ...adminGaps().map((x) => ({ id: "admin-" + x.k, name: "행정 체크: " + x.name, gap: null }))],
    extra: S.extra, reflections: { reflect: S.reflect, memos: S.memo, fund: fundList(), promo: promoList().map((c) => ({ name: c.name, amt: c.amt })) },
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
  const m = { start: vStart, brief: vBrief, pledge: vPledge, act: vAct, item: vItem, actEnd: vActEnd, call: vCall, result: vResult };
  $app.innerHTML = (m[S.step] || vStart)();
  $stage.textContent = { start: "원장 경영자 과정", brief: "브리핑", pledge: "내 경영 원칙", call: "본사 AI 컨설턴트", result: "한 해의 결과" }[S.step] || ACTS[S.act - 1].name;
  document.getElementById("bar").style.width = (["result", "call"].includes(S.step) ? 100 : (Object.keys(S.chosen).length / ITEMS.length) * 100) + "%";
  renderGauge(flash);
  $app.classList.remove("anim"); if (anim && !RM) { void $app.offsetWidth; $app.classList.add("anim"); }
}
function season(a, then) {
  const A = ACTS[a - 1]; const el = document.createElement("div"); el.className = `season s${a}`;
  el.innerHTML = `<div class="season-in"><p class="eyebrow">${esc(A.months)} · ${esc(A.ask)}</p><h2>${esc(A.name)}</h2><p>${esc(A.intro)}</p><span class="skip">눌러서 넘기기</span></div>`;
  document.body.appendChild(el); then();
  if (RM) { el.remove(); return; }
  const close = () => { el.classList.add("out"); setTimeout(() => el.remove(), 600); };
  const t = setTimeout(close, 2600); el.addEventListener("click", () => { clearTimeout(t); close(); });
}
function go(step, flash) { if (S.step === "call" && step !== "call") stopCall(); S.step = step; if (step !== "start") resumeStep = "start"; save(); render(flash, true); window.scrollTo(0, 0); }
const showErr = (id, t) => { const el = document.getElementById(id); if (el) { el.hidden = false; el.textContent = t; } };

$app.addEventListener("submit", (e) => {
  e.preventDefault(); const g = (id) => document.getElementById(id).value.trim();
  Object.assign(S.info, { campus: g("campus"), director: g("director"), students: g("students"), teachers: g("teachers") });
  if (!S.info.campus || !S.info.type) { showErr("startErr", "캠퍼스 이름과 유형을 골라 주세요."); return; }
  go("brief");
});
$app.addEventListener("input", (e) => {
  const id = e.target.id;
  if (id === "extra") { S.extra = e.target.value; save(); }
  else if (e.target.dataset.rf !== undefined) { S.reflect[+e.target.dataset.rf] = e.target.value; save(); }
  else if (["campus", "director", "students", "teachers"].includes(id)) { S.info[id] = e.target.value; save(); }
  else if (id === "pledgeText") { S.pledge.text = e.target.value; save(); }
  else if (id === "memo") { S.memo[S.act] = e.target.value; save(); }
  else if (id === "why") { S.pick.why = e.target.value; save(); }
  else if (id === "vision") { S.pick.vision = e.target.value; save(); const b = $app.querySelector('[data-act="confirm"]'); if (b) b.disabled = !isReady(byId[S.cur], S.pick); }
  if (S.step === "result") { const m = document.getElementById("mailBtn"); if (m) m.href = mailHref(); }
});
$app.addEventListener("change", (e) => {
  const ak = e.target.dataset.adm; if (ak) { if (e.target.checked) S.admin[ak] = true; else delete S.admin[ak]; save(); e.target.closest(".sup").classList.toggle("on", e.target.checked); return; }
  const id = e.target.dataset.sup; if (!id) return; const n = +id;
  if (e.target.checked) { if (S.support.length >= 5) { e.target.checked = false; showErr("subErr", "지원은 다섯 개까지 고를 수 있습니다."); return; } S.support.push(n); }
  else S.support = S.support.filter((x) => x !== n);
  save(); render();
});
$app.addEventListener("click", (e) => {
  const t = (sel) => e.target.closest(sel);
  let el;
  if ((el = t("[data-set]"))) { S.info[el.dataset.set] = el.dataset.v; save(); render(); return; }
  if ((el = t("[data-pl]"))) { const p = PN[el.dataset.pl]; const prev = S.pledge.k ? PN[S.pledge.k].line : ""; S.pledge.k = p.k; if (!S.pledge.text || S.pledge.text === prev) S.pledge.text = p.line; save(); render(); return; }
  if ((el = t("[data-open]"))) { openItem(+el.dataset.open); return; }
  if ((el = t("[data-rsn]"))) { S.actReason[S.act] = el.dataset.rsn; save(); render(); return; }
  if ((el = t("[data-tab]"))) { S.kpiTab = el.dataset.tab; save(); render(); return; }
  /* 안건 결정 위젯 */
  const P = S.pick; const it = byId[S.cur];
  if (S.step === "item" && S.chosen[S.cur] === undefined) {
    if ((el = t("[data-ord]"))) { const k = el.dataset.ord; P.seq = P.seq || []; const n = P.seq.indexOf(k); if (n >= 0) P.seq = P.seq.slice(0, n); else P.seq.push(k); save(); render(); return; }
    if ((el = t("[data-part]"))) { P.parts = P.parts || []; P.parts[+el.dataset.part] = +el.dataset.j; save(); render(); return; }
    if ((el = t("[data-turn]"))) { P.turns = P.turns || []; P.turns[+el.dataset.turn] = +el.dataset.j; save(); render(); const l = $app.querySelectorAll(".talk .ln"); if (l.length) l[l.length - 1].scrollIntoView({ behavior: RM ? "auto" : "smooth", block: "center" }); return; }
    if ((el = t("[data-dl]"))) { P.d = el.dataset.dl; save(); render(); return; }
    if ((el = t("[data-fund]"))) { P.f = +el.dataset.fund; save(); render(); return; }
    if ((el = t("[data-vis]"))) { P.v = +el.dataset.vis; save(); render(); return; }
    if ((el = t("[data-vex]"))) { P.vision = it.ui.ex[+el.dataset.vex]; save(); render(); return; }
    if ((el = t("[data-al]"))) { P.alloc = P.alloc || {}; const k = el.dataset.al; P.alloc[k] = Math.max(0, (P.alloc[k] || 0) + +el.dataset.d); save(); render(); return; }
  }
  const a = t("[data-act]")?.dataset.act; if (!a) return;
  if (a === "resume") { const st = resumeStep === "start" ? "act" : resumeStep; resumeStep = "start"; if (st === "call") { callIdx = -1; } go(st); }
  else if (a === "reset") { if ((!hasRecord() && S.step === "start") || confirmReset()) { stopCall(); S = fresh(); resumeStep = "start"; resetArmed = false; save(); lastVals = null; go("start"); } }
  else if (a === "toStart") go("start");
  else if (a === "toBrief") go("brief");
  else if (a === "toPledge") go("pledge");
  else if (a === "begin") { if (!S.pledge.k || !S.pledge.text.trim()) { showErr("plErr", "가까운 원칙을 하나 고르고, 한 줄로 써 주세요."); return; } S.act = 1; lastVals = null; season(1, () => go("act")); }
  else if (a === "inbox") go("act");
  else if (a === "read") { P.read = true; save(); render(); const q = $app.querySelector(".askq"); if (q) q.scrollIntoView({ behavior: RM ? "auto" : "smooth", block: "start" }); }
  else if (a === "answer") { P.answered = true; save(); render(); }
  else if (a === "ordReset") { P.seq = []; save(); render(); }
  else if (a === "talkReset") { P.turns = []; save(); render(); }
  else if (a === "next") { const n = nextOpen(it); if (n) openItem(n.id); else go("act"); }
  else if (a === "redo") { delete S.chosen[it.id]; delete S.detail[it.id]; S.pick = { read: true }; if (it.mode === "call") S.pick.answered = true; save(); render(true); }
  else if (a === "confirm") {
    if (!isReady(it, P)) { showErr("itErr", "결정을 끝까지 골라 주세요."); return; }
    S.chosen[it.id] = outcome(it, P); const d = { ...P }; delete d.read; delete d.answered; S.detail[it.id] = d; S.support = null;
    save(); render(true); const f = $app.querySelector(".fb"); if (f) { f.classList.add("pop"); f.scrollIntoView({ behavior: RM ? "auto" : "smooth", block: "start" }); }
  }
  else if (a === "endAct") go("actEnd", true);
  else if (a === "nextAct") {
    if (!S.actReason[S.act]) { showErr("aeErr", "가장 어려웠던 이유를 하나 골라 주세요."); return; }
    if (S.act < 4) { S.act++; season(S.act, () => go("act", true)); } else { callIdx = -1; go("call"); }
  }
  else if (a === "pickup") { S.called = true; save(); speakFrom(0); }
  else if (a === "mute") { callMuted = !callMuted; if (callMuted) { if (window.speechSynthesis) speechSynthesis.cancel(); } speakFrom(Math.max(0, callIdx)); }
  else if (a === "replay") speakFrom(0);
  else if (a === "hangup") { stopCall(); go("result", true); }
  else if (a === "recall") { callIdx = -1; go("call"); }
  else if (a === "submit") submit();
});
let resetArmed = false;
function confirmReset() { if (resetArmed) return true; resetArmed = true; const b = $app.querySelector('[data-act="reset"]'); if (b) b.textContent = "한 번 더 누르면 기록이 지워집니다"; return false; }
if (window.speechSynthesis) { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = () => speechSynthesis.getVoices(); }
render();

/* 맨 위로 버튼 */
(() => { const b = document.createElement("button"); b.className = "totop"; b.type = "button"; b.setAttribute("aria-label", "맨 위로"); b.innerHTML = "▲<br>맨 위"; document.body.appendChild(b);
  const t = () => b.classList.toggle("show", window.scrollY > 500); window.addEventListener("scroll", t, { passive: true }); t();
  b.addEventListener("click", () => window.scrollTo({ top: 0, behavior: RM ? "auto" : "smooth" })); })();
