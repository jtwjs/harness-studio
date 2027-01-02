# Step 5: run-e2e-in-ci

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/project-add-2027-01-02/PRD.md: 「무엇을」 · 「수용 조건」의 AC-14
- docs/plans/project-add-2027-01-02/ARCHITECTURE.md: 「결정」의 첫 E2E · 「공통 관심사」의 비용
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/operations.md: 「멈춤」. 첫 파일을 쓰기 전에 읽는다
- .github/workflows/ci.yml

## 의도

- 채우는 수용 조건: AC-14를 머지 전마다 본다
- `tdd: false`인 까닭: CI 설정이다. PR의 CI 실행이 증거다

## 작업

- `verify` 잡의 `build` 뒤에 크로미움만 까는 단계와 `bun run e2e` 단계를 더한다. 까는 명령의 꼴은 Context7의 `/microsoft/playwright`에서 본다
- 실패했을 때만 `playwright-report/`를 결과물로 올린다. 지어낸 기록뿐이라 밖에 보여도 된다
- `playwright.config.ts`에 CI에서만 HTML 보고서를 만들고 열지 않는 설정과, 실패한 것의 trace를 남기는 설정을 더한다. 지금 설정은 `playwright-report/`를 만들지 않아 올릴 것이 없다
- 새 비밀값과 권한을 더하지 않는다
- 멈춤: 없음
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run format:check` 통과(`verify.format`)
- PR의 `verify` 체크에서 E2E 단계가 돌고 통과한다. 머리 커밋의 실행을 본다

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. `docs/plans/project-add-2027-01-02/ARCHITECTURE.md` 「경계 · 의존 방향」과 `.claude/rules/`의 판정, 짝 테스트가 있는지를 대조한다
3. 결과는 검증 세션이 판정 스크립트 뒤 `index.json`에 적는다. 성공은 `completed`와 `summary`, 판정 상한을 넘으면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`이다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지. 테스트 파일에는 `*.test.*` · `*.spec.*` · `test/` 폴더의 파일이 든다
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · `phases/*/`)은 고치지 않는다
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다
- 4310 · 5310 포트의 서버를 끄거나 그 서버에 쓰는 요청을 보내지 않는다
- 계약(`apps/playback/server/src/contract.ts`)의 꼴을 바꿔야 하면 멈추고 검증 세션에 알린다
