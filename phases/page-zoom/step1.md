# Step 1: block-browser-zoom

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 연다
- docs/plans/timeline-reason-2027-01-01/PRD.md: 「상황별 동작」의 핀치와 키 줄, 「수용 조건」의 AC-10 · AC-11 · AC-17 · AC-22 · AC-35 · AC-36 · AC-37 · AC-38
- docs/plans/timeline-reason-2027-01-01/ARCHITECTURE.md: 「핀치의 차례」 · 「Cmd와 + −」 · 「불변 규칙」의 R-4 · R-9
- docs/plans/timeline-reason-2027-01-01/DESIGN-DOC.md: 「9. 열린 질문」의 20번
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/react-components.md · .claude/rules/hooks.md · .claude/rules/fsd.md · .claude/rules/typescript.md
- apps/playback/web/src/pages/timeline/model/use-board-drag.ts · model/board-keys.ts · ui/moving-board/moving-board.tsx · ui/mini-map/mini-map.tsx · ui/timeline-page/timeline-page.tsx · shared/model/letter-keys/use-letter-keys.ts
- 테스트: apps/playback/web/src/app/app.timeline-pinch.test.tsx

## 의도

- 지금은 바닥과 작은 지도의 창만 핀치를 막고, 그 둘에 초점이 있을 때만 Cmd와 + −를 막는다. 그 밖에서는 브라우저가 화면 전체를 확대한다. 첫 휠을 안 막으면 이어지는 휠은 막을 수 없는 꼴로 온다. 그래서 밖에서 시작한 핀치는 바닥으로 들어와도 새어 나간다
- 채우는 수용 조건: AC-17, AC-35, AC-36, AC-37, AC-38

## 작업

- 타임라인의 페이지가 떠 있는 동안 페이지 전체에서 `ctrlKey`가 켜진 휠과 Cmd를 누른 `+` · `=` · `-`의 기본 동작을 막는다. 하루를 받는 중이거나 받지 못했을 때도 막는다. 페이지를 떠나면 푼다
- 핀치가 아닌 휠과 Cmd와 `0`은 막지 않는다
- Cmd와 `+` · `=` · `-`는 초점이 어디에 있든 막대의 한 눈금만큼 타임라인을 바꾼다. 한 번 누르면 한 눈금만 바뀐다. 바닥과 지도의 창에 있는 같은 처리는 남기지 않는다
- 바닥과 지도의 창의 핀치는 지금과 같다. 그 밖의 핀치는 막기만 하고 보이는 길이는 그대로다
- 키를 확대 키로 가르는 계산은 `model/board-keys.ts` 한 곳에 둔다
- 예상 냄새
  - duplicated_code: 막을 키를 가르는 계산과 확대하는 키를 가르는 계산이 갈라지지 않게 한다
  - leftover_code: 페이지가 맡은 뒤 쓰지 않게 된 처리와 인자를 지운다

## Acceptance Criteria

- `bun run typecheck` · `bun run lint` · `bun run format:check` · `bun run build` 통과
- `.claude/harness.json`의 `verify.$step.test` 통과(검증 세션이 판정한다)

## 검증 절차

1. 검증 세션이 위 명령을 돌린다. 구현 세션은 테스트와 판정 스크립트를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. ARCHITECTURE의 불변 규칙과 `.claude/rules/`에 대 본다
3. 결과는 검증 세션이 `phases/page-zoom/index.json`에 적는다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · 테스트 파일 수정 금지. 테스트 파일은 `*.test.ts(x)` · `test/` · `*.msw.ts` · `server/fixtures/`다
- [작업] · [장치] 화면의 동작을 바꾸지 않는다
- `.claude/rules/**`와 `CLAUDE.md`를 고치지 않는다. 고칠 것이 보이면 검증 세션에 알린다
- 공개 레포다. 사람 이름 · 회사 식별자 · 참고한 도구의 이름 · 실제 기록 · 로컬 경로를 커밋에 넣지 않는다
- `~/.claude` 아래를 읽지 않는다. 플러그인 스킬 문서는 예외다
- 막을 수 없는 것이 나오면 덧대지 않고 알린다
