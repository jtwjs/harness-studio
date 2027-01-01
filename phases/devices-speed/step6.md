# Step 6: devices-doc

## 읽어야 할 파일

- CLAUDE.md
- phases/devices-speed/PLAN.md
- .claude/rules/system-docs.md. 첫 파일을 쓰기 전에 읽는다
- docs/system/devices.md: 「구조와 흐름」 · 「계약」 · 「불변량」
- phases/devices-speed/index.json: step 5의 `summary`(잰 값)

## 의도

- `tdd: false` 사유: 글만 바뀐다

## 작업

- 「불변량」의 2초 줄: 목표는 그대로 둔다. 잰 값을 step 5의 값으로 바꾸고, 목표를 아직 지키지 못한다고 적는다. 어떤 부하에서 쟀는지 같이 적는다
- 「구조와 흐름」: 표가 프로젝트 목록을 기다리지 않는 까닭, 날 없이 부르면 서버가 고르는 것, 그 날이 화면이 연 날과 다를 때 하는 일을 적는다
- 「계약」: 목록의 답에 목록에 넣지 않은 훅이 들어 있고 모든 기록에서 센다는 것을 적는다. 상태의 답은 기록을 읽지 않는다는 것과 어기면 생기는 일(표의 계산과 겹쳐 서로 늦춘다)은 「불변량」에 (사용자가 정함)으로 적는다
- 이번에 바뀐 것이라는 말 · 날짜 · PR 번호를 쓰지 않는다

## Acceptance Criteria

- `bun run format:check` 통과

## 검증 절차

1. 검증 세션이 위 명령을 돌린다. 구현 세션은 테스트를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. 결과는 검증 세션이 `phases/devices-speed/index.json`에 적는다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · 테스트 파일 수정 금지. 테스트 파일은 `*.test.ts(x)` · `test/` · `*.msw.ts` · `server/fixtures/`다
- 공개 레포다. 사람 이름 · 회사 식별자 · 실제 기록 · 로컬 경로를 커밋에 넣지 않는다
- `~/.claude` 아래를 읽지 않는다. 플러그인 스킬 문서는 예외다
- `phases/devices-speed/PLAN.md` 「정한 것」의 「하지 않는 것」을 만들지 않는다. 그것이 필요해 보이면 멈추고 알린다
