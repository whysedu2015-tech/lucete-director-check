# 루체테 원장 업무 진단

- 원장용: `index.html` — 교육·관리·모집·경영·행정 62개 업무 자가진단, 보완할 업무, 월별 업무표, 본사 제출
- 본사용: `admin.html` — 공용 비밀번호로 로그인해 캠퍼스별 결과 확인
- 저장: Supabase `director_checks` 표 (원장은 제출만, 로그인한 본사 계정만 조회)
- 설정: `config.js`

## 원장 In-Tray (`intray/`)

- 원장용: `intray/index.html` — 1년(4막) 안건 19개, "평소엔 → 이번엔" 두 번 결정, 결과에서 평소의 1년과 겹쳐 보기, 지원 요청, 본사 제출
- 본사용: `intray/admin.html` — 같은 본사 계정으로 로그인, 캠퍼스별 결과·지원 요청 집계·CSV
- 저장: Supabase `intray_results` 표 (`intray/supabase_setup.sql`을 SQL Editor에서 한 번 실행)
