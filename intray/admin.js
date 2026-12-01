/* ───────── 원장 In-Tray · 본사 관리 화면 ───────── */
const C = window.LUCETE_CFG;
const $app = document.getElementById("app");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (iso) => { const d = new Date(iso); return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`; };
const byId = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
const TN = Object.fromEntries(TYPES.map((t) => [t.k, t.name]));
const RN = Object.fromEntries(REASONS.map((r) => [r.k, r]));
const KN = Object.fromEntries(KPIS.map((k) => [k.k, k]));
const POINTS = ["3월", "5월 말", "8월 말", "11월 말", "2월 말"];
let token = null, rows = [], sortKey = "created_at", sortDir = -1, latestOnly = true, typeF = "all";
try { const s = JSON.parse(sessionStorage.getItem("lucete-intray-hq") || "null"); if (s && s.exp > Date.now()) token = s.token; } catch (e) {}

async function login(pw) {
  const r = await fetch(`${C.url}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: C.key, "Content-Type": "application/json" }, body: JSON.stringify({ email: C.hqEmail, password: pw }) });
  if (!r.ok) { let why = ""; try { const j = await r.json(); why = j.error_description || j.msg || j.message || ""; } catch (e) {} throw new Error(why === "Invalid login credentials" ? "비밀번호가 맞지 않습니다" : `로그인 실패: ${r.status} ${why}`); }
  const j = await r.json(); token = j.access_token;
  try { sessionStorage.setItem("lucete-intray-hq", JSON.stringify({ token, exp: Date.now() + (j.expires_in - 60) * 1000 })); } catch (e) {}
}
async function load() {
  const r = await fetch(`${C.url}/rest/v1/${C.table}?select=*&order=created_at.desc&limit=2000`, { headers: { apikey: C.key, Authorization: `Bearer ${token}` } });
  if (r.status === 401) { token = null; try { sessionStorage.removeItem("lucete-intray-hq"); } catch (e) {} throw new Error("auth"); }
  if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 120)}`);
  rows = await r.json();
}
function data() {
  let D = rows;
  if (latestOnly) { const seen = new Set(); D = rows.slice().sort((a, b) => b.created_at.localeCompare(a.created_at)).filter((r) => { const k = (r.campus || "").trim(); if (seen.has(k)) return false; seen.add(k); return true; }); }
  if (typeF !== "all") D = D.filter((r) => r.ctype === typeF);
  return D;
}
const usualKind = (r, id) => { const it = byId[id]; const i = (r.usual || {})[id]; return it && i !== undefined ? it.opts[i].kind : null; };
const chosenKind = (r, id) => { const it = byId[id]; const i = (r.chosen || {})[id]; return it && i !== undefined ? it.opts[i].kind : null; };

function vLogin(err) {
  return `<div class="sheet stack" style="max-width:420px;margin:40px auto"><div class="stack-s"><p class="eyebrow">본사 전용</p><h2>원장 In-Tray 결과</h2></div>
    <form id="lf" class="stack"><div class="field"><label for="pw">비밀번호</label><input type="email" name="username" autocomplete="username" value="${esc(C.hqEmail)}" hidden><input type="password" id="pw" name="password" autocomplete="current-password"></div>
    ${err ? `<p class="flag">${esc(err)}</p>` : ""}<button class="btn primary block" type="submit">들어가기</button></form>
    <p class="muted">원장 업무 진단 앱과 같은 본사 계정 비밀번호입니다.</p></div>`;
}
function rank(list) { const m = Math.max(1, ...list.map((x) => x.n)); return list.map((x) => `<div class="rk"><span>${x.label}</span><b>${x.n}</b><span class="bar2"><i style="width:${(x.n / m) * 100}%"></i></span></div>`).join("") || `<p class="muted">아직 자료가 없습니다.</p>`; }
function vDash() {
  const D = data();
  const sup = {}; D.forEach((r) => (r.support || []).forEach((s) => (sup[s.id] = (sup[s.id] || 0) + 1)));
  const supL = Object.keys(sup).map((id) => ({ n: sup[id], label: !byId[id] ? esc(D.flatMap((r) => r.support || []).find((s) => s.id === id)?.name || id) : `${esc(byId[id].support.name)} ${byId[id].support.gap ? `<small>본사 준비 필요</small>` : ""}` })).sort((a, b) => b.n - a.n).slice(0, 10);
  const rc = {}; D.forEach((r) => Object.values(r.reasons || {}).forEach((k) => (rc[k] = (rc[k] || 0) + 1)));
  const rcL = REASONS.map((x) => ({ n: rc[x.k] || 0, label: `${esc(x.name)} <span class="muted">→ ${esc(x.need)}</span>` }));
  const skip = {}; D.forEach((r) => ITEMS.forEach((it) => { if (usualKind(r, it.id) === "skip") skip[it.id] = (skip[it.id] || 0) + 1; }));
  const skipL = Object.keys(skip).map((id) => ({ n: skip[id], label: `${id}번 ${esc(byId[id].title)}` })).sort((a, b) => b.n - a.n).slice(0, 8);
  const sorted = D.slice().sort((a, b) => { const x = a[sortKey] ?? "", y = b[sortKey] ?? ""; return (x > y ? 1 : x < y ? -1 : 0) * sortDir; });
  const th = (k, l) => `<th data-sort="${k}">${l}${sortKey === k ? (sortDir > 0 ? " ▲" : " ▼") : ""}</th>`;
  return `<div class="stack">
    <div class="toolbar"><h2>원장 In-Tray 결과</h2><div style="display:flex;gap:8px;flex-wrap:wrap">
      <button class="pill ${latestOnly ? "on" : ""}" data-act="latest">캠퍼스별 최신만</button><button class="btn" data-act="reload">새로고침</button><button class="btn" data-act="csv">CSV 저장</button><button class="btn" data-act="logout">나가기</button></div></div>
    <div class="tabs"><button class="pill ${typeF === "all" ? "on" : ""}" data-type="all">전체</button>${TYPES.map((t) => `<button class="pill ${typeF === t.k ? "on" : ""}" data-type="${t.k}">${esc(t.name)}</button>`).join("")}</div>
    <div class="kpis"><div class="kpi"><div class="k">제출 캠퍼스</div><div class="v">${new Set(D.map((r) => (r.campus || "").trim())).size}</div></div>
      ${TYPES.map((t) => `<div class="kpi"><div class="k">${esc(t.name)}</div><div class="v">${D.filter((r) => r.ctype === t.k).length}</div></div>`).join("")}</div>
    <div class="grid2">
      <div class="sheet stack-s"><h3>가장 많이 요청된 지원</h3>${rank(supL)}</div>
      <div class="sheet stack-s"><h3>평소에 안 하는 이유</h3>${rank(rcL)}<p class="muted">몰라서는 교육·자료, 여유는 구조·사람, 차이는 사례, 방식은 대화가 필요합니다.</p></div>
    </div>
    <div class="sheet stack-s"><h3>원장들이 평소에 가장 많이 미루는 안건</h3>${rank(skipL)}</div>
    <div class="tbl-wrap"><table><thead><tr>${th("campus", "캠퍼스")}${th("director", "원장")}${th("ctype", "유형")}${th("years", "운영 기간")}${th("students", "재원생")}${th("region", "지역")}${th("habit", "운영 습관")}<th>요청 지원</th>${th("created_at", "제출")}</tr></thead>
    <tbody>${sorted.map((r) => `<tr data-id="${esc(r.id)}"><td><b>${esc(r.campus)}</b></td><td>${esc(r.director)}</td><td>${esc(TN[r.ctype] || r.ctype)}</td><td>${esc(r.years)}</td><td>${esc(r.students ?? "")}</td><td>${esc(r.region)}</td><td>${esc(r.habit)}</td><td>${(r.support || []).length}개</td><td>${fmt(r.created_at)}</td></tr>`).join("") || `<tr><td colspan="9" class="muted">아직 제출이 없습니다.</td></tr>`}</tbody></table></div>
    <p class="muted">행을 누르면 캠퍼스별 결과가 열립니다. 방문 컨설팅 때 이 화면을 원장과 함께 보세요.</p>
  </div>`;
}
function chart(r, k) {
  const W = 640, H = 200, L = 34, R = 14, T = 14, B = 30; const me = (r.curves || {}).me || [], us = (r.curves || {}).usual || [];
  const x = (i) => L + (i * (W - L - R)) / 4, all = [...me, ...us].map((p) => p[k]), lo = Math.max(0, Math.min(...all) - 12), hi = Math.min(100, Math.max(...all) + 12), y = (v) => T + ((hi - v) * (H - T - B)) / Math.max(1, hi - lo);
  const path = (pts) => pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join(" ");
  return `<svg viewBox="0 0 ${W} ${H}" class="chart">${[0.25, 0.5, 0.75].map((f) => lo + (hi - lo) * f).map((g) => `<line x1="${L}" x2="${W - R}" y1="${y(g)}" y2="${y(g)}" class="gr"/>`).join("")}
    ${POINTS.map((p, i) => `<text x="${x(i)}" y="${H - 8}" class="ax" text-anchor="middle">${p}</text>`).join("")}
    <path d="${path(us)}" class="ln us" style="animation:none"/><path d="${path(me)}" class="ln me"/></svg>`;
}
function detail(r, k = "e") {
  const old = document.querySelector(".detail"); if (old) old.remove();
  const box = document.createElement("div"); box.className = "detail";
  const skipped = ITEMS.filter((it) => usualKind(r, it.id) === "skip");
  box.innerHTML = `<div class="detail-in" role="dialog" aria-label="캠퍼스 결과">
    <div class="toolbar"><div class="stack-s"><p class="eyebrow">${esc(TN[r.ctype] || "")} · ${esc(r.years || "")} · 재원생 ${esc(r.students ?? "-")} · 교사 ${esc(r.teachers ?? "-")} · ${esc(r.region || "")} · ${fmt(r.created_at)}</p><h2>${esc(r.campus)} ${esc(r.director || "")}</h2></div><button class="btn" data-close>닫기</button></div>
    <div class="sheet stack-s"><div class="tabs">${KPIS.map((x) => `<button class="pill ${k === x.k ? "on" : ""}" data-dk="${x.k}">${esc(x.name)}</button>`).join("")}</div>${chart(r, k)}
      <div class="legend"><span><i class="me"></i>이번 선택의 1년</span><span><i class="us"></i>평소대로 했을 때의 1년</span></div></div>
    <div class="sheet stack-s"><p class="eyebrow">운영 습관</p><h3>${esc(r.habit || "")}</h3></div>
    <div class="sheet stack-s"><h3>요청한 지원</h3><div class="rows">${(r.support || []).map((s) => `<p><b>${esc(s.name)}</b><br><span class="muted">${byId[s.id] ? `이번 주 할 일 · ${esc(byId[s.id].support.todo)}<br>${esc(byId[s.id].support.res)}` : "행정 체크에서 비어 있던 항목"}</span>${s.gap ? `<br><small style="color:var(--mid)">본사 준비 필요 · ${esc(s.gap)}</small>` : ""}</p>`).join("")}${r.extra ? `<p>기타: ${esc(r.extra)}</p>` : ""}</div></div>
    <div class="sheet stack-s"><h3>평소에 미루는 일과 이유</h3><div class="rows">${skipped.map((it) => `<p>${it.id}번 ${esc(it.title)}<br><span class="muted">이유: ${esc((RN[(r.reasons || {})[it.id]] || {}).name || "-")} · 이번 결정: ${chosenKind(r, it.id) === "do" ? "직접 챙김" : chosenKind(r, it.id) === "dlg" ? "맡김·절충" : "미룸"}</span></p>`).join("") || `<p class="muted">평소에 미룬다고 고른 안건이 없습니다.</p>`}</div></div>
    <div class="sheet stack-s"><h3>돌아보기</h3><div class="rows">${REFLECT.map((q, i) => `<p><span class="muted">${esc(q)}</span><br>${esc((r.reflections || [])[i] || "-")}</p>`).join("")}</div></div>
  </div>`;
  box.addEventListener("click", (e) => { if (e.target === box || e.target.closest("[data-close]")) box.remove(); const dk = e.target.closest("[data-dk]"); if (dk) detail(r, dk.dataset.dk); });
  document.body.appendChild(box);
}
function csv() {
  const head = ["캠퍼스", "원장", "유형", "운영 기간", "재원생", "교사", "지역", "운영 습관", "요청 지원", "기타 지원", "제출", ...ITEMS.flatMap((it) => [`${it.id}번 평소`, `${it.id}번 이유`, `${it.id}번 이번`]), ...REFLECT.map((_, i) => `돌아보기${i + 1}`)];
  const lab = (k) => (k === "do" ? "직접" : k === "dlg" ? "맡김" : k === "skip" ? "미룸" : "");
  const lines = [head, ...data().map((r) => [r.campus, r.director, TN[r.ctype] || r.ctype, r.years, r.students, r.teachers, r.region, r.habit, (r.support || []).map((s) => s.name).join(" / "), r.extra, r.created_at,
    ...ITEMS.flatMap((it) => [lab(usualKind(r, it.id)), ((RN[(r.reasons || {})[it.id]] || {}).name) || "", lab(chosenKind(r, it.id))]), ...(r.reflections || ["", "", ""])])];
  const text = "﻿" + lines.map((l) => l.map((x) => `"${String(x ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" })); a.download = `원장InTray_${new Date().toISOString().slice(0, 10)}.csv`; a.click();
}
async function boot(err) {
  if (!token) { $app.innerHTML = vLogin(err); return; }
  $app.innerHTML = `<p class="muted">불러오는 중…</p>`;
  try { await load(); $app.innerHTML = vDash(); }
  catch (e) { if (e.message === "auth") boot("다시 로그인해 주세요."); else $app.innerHTML = `<div class="sheet stack"><p class="flag">결과를 불러오지 못했습니다 (${esc(e.message)}). Supabase에 intray_results 표가 만들어졌는지 확인해 주세요.</p><button class="btn" data-act="reload">다시 시도</button></div>`; }
}
$app.addEventListener("submit", async (e) => { e.preventDefault(); const pw = document.getElementById("pw").value; if (!pw) return; try { await login(pw); boot(); } catch (er) { boot(er.message); } });
$app.addEventListener("click", (e) => {
  const s = e.target.closest("[data-sort]"); if (s) { const k = s.dataset.sort; sortDir = sortKey === k ? -sortDir : 1; sortKey = k; $app.innerHTML = vDash(); return; }
  const t = e.target.closest("[data-type]"); if (t) { typeF = t.dataset.type; $app.innerHTML = vDash(); return; }
  const tr = e.target.closest("tr[data-id]"); if (tr) { const r = rows.find((x) => String(x.id) === tr.dataset.id); if (r) detail(r); return; }
  const a = e.target.closest("[data-act]")?.dataset.act;
  if (a === "latest") { latestOnly = !latestOnly; $app.innerHTML = vDash(); }
  else if (a === "reload") boot(); else if (a === "csv") csv();
  else if (a === "logout") { token = null; try { sessionStorage.removeItem("lucete-intray-hq"); } catch (er) {} boot(); }
});
boot();

/* 맨 위로 버튼 */
(() => { const b = document.createElement("button"); b.className = "totop"; b.type = "button"; b.setAttribute("aria-label", "맨 위로"); b.innerHTML = "▲<br>맨 위"; document.body.appendChild(b);
  const t = () => b.classList.toggle("show", window.scrollY > 500); window.addEventListener("scroll", t, { passive: true }); t();
  b.addEventListener("click", () => window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })); })();
