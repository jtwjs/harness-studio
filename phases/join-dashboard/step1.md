# Step 1: update-docs

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/dashboard-2027-01-02/ARCHITECTURE.md: 「프로젝트의 색 (첫째 PR)」 · 「요약의 답」
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/system-docs.md: 모두. 첫 파일을 쓰기 전에 읽는다
- docs/system/glossary.md · docs/system/works.md(꼴의 본보기) · .claude/design/DESIGN.md의 색 줄 · .claude/design/design-system-map.md

## 의도

- 맡는 수용 조건은 없다. 바뀐 코드와 어긋나는 글을 고친다
- `tdd: false`인 까닭: 글만 고친다

## 작업

- 새 파일 `docs/system/dashboard.md`: 요약의 답이 무엇을 어떻게 세는지, 까닭을 가르는 법, 색 번호를 기억하는 자리와 불변량
- `docs/product.md`: 대시보드가 있다고 고치고, 지킬 시간(기간마다 2초)을 적는다
- `docs/system/glossary.md`: 작업한 프로젝트 · 판정된 규칙 · 준수율 · 활동한 날을 더한다
- `docs/system/timeline.md`: 첫 주소와 프로젝트를 고르지 않은 화면을 말하는 줄을 고친다. 찾을 글자는 「첫 주소」와 「고르지 않」이다
- `.claude/design/DESIGN.md`: 프로젝트 색을 거미줄과 표에만 쓴다는 줄을, 활동 · 카드 · 거미줄에 쓰고 선과 세로 막대로 그린다는 줄로 바꾼다. 색을 주는 법도 고친다
- `.claude/design/design-system-map.md`: 새 부품의 자리를 더한다
- `.claude/rules/frontend.md`의 「성능 목표」는 구현 세션이 고치지 않는다. 검증 세션이 옛 글과 새 글을 나란히 적어 지휘에 보내고, 사용자가 허락한 뒤 고친다
- 멈춤: 없음
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run format:check` 통과

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. `docs/plans/dashboard-2027-01-02/ARCHITECTURE.md` 「경계 · 의존 방향」과 `.claude/rules/`의 판정, 짝 테스트가 있는지를 대조한다
3. 결과는 검증 세션이 판정 스크립트 뒤 `index.json`에 적는다. 성공은 `completed`와 `summary`, 판정 상한을 넘으면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`이다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지. 테스트 파일에는 `*.test.*` · `*.spec.*` · `test/` 폴더의 파일이 든다
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · `phases/*/`)은 고치지 않는다
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다
- 4310 · 5310 포트의 서버를 끄거나 그 서버에 쓰는 요청을 보내지 않는다
- 계약(`apps/playback/server/src/contract.ts`)의 꼴을 바꿔야 하면 멈추고 검증 세션에 알린다
