# Step 3: real-records

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/PRD.md: 「비기능」

## 의도

- 수용 조건은 맡지 않는다. 진짜 기록에서 읽히는지와 빠르기를 본다

## 작업

- 진짜 기록으로 바쁜 날 셋을 연다. 레포와 `summary`에는 수만 남긴다. 그림은 임시 자리에 두고 경로만 지휘에 준다
- 메모리는 화면을 붙인 채 수만 한 번 다시 잰다. 까닭은 `tools-playback-line-be`의 `memory-after`가 찾았다
- 빠르게 굴릴 때의 멈칫(앞의 값: 95% 219ms, 최대 405ms)의 까닭을 성능 기록으로 찾는다. 한 파일 안에서 고칠 수 있고 테스트가 있는 동작이 안 바뀌면 고치는 step을 더한다. 더 크면 수와 까닭을 지휘에 알린다. 작은 지도의 창을 끌 때도 같이 잰다(만든 행동 5,000개에서 프레임 사이 중앙 128~146ms, 최대 401ms. 스크립트로 끈 값)
- 화면을 열어 둘 때의 CPU(앞의 값: 2분 평균 9%)를 창이 가려졌을 때와 다른 탭을 볼 때도 잰다. 계속 보면, 가려진 동안 멈추고 돌아올 때 한 번 읽는 고침이 작은지 본다. 작으면 고치는 step을 더하고, 크면 수와 까닭만 지휘에 알린다
- 날이 넘어갈 때 새 날의 행동이 새로고침 없이 보이는지를 시각을 바꾼 테스트로 확인한다. 안 보이면 고치는 step을 더한다. 목록(`/api/projects`)은 알림으로 다시 받지 않는다
- 화면의 행동 수를 따로 센 수와 견준다. 날짜 띠의 수와 하루의 수가 같은지도 본다. 커밋 표시의 수를 그 날 깃의 커밋 수와 견줘 다른 건수를 적는다
- 규칙 기록에 「규칙 없음」 줄(`source`가 `script`, `rule` 없음)이 새로 생긴다. 지금 `sources/rule-log.ts`는 이 줄을 깨진 줄로 센다. 판정에도 깨진 줄에도 넣지 않게 고치는 step을 테스트와 함께 이 phase에 더한다
- 단계를 아는 막힘이 진짜 기록에 있으면 그 날을 연다. 없으면 「막힘의 단계는 만든 기록으로만 확인했다」고 적는다
- 멈춤: 없음. 서버의 장부가 없다
- 예상 냄새: 없음: 코드를 쓰지 않는다
- `tdd: false`: 재기만 한다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-line-join/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다): 성공이면 `completed`와 `summary`, 판정 상한을 넘어 멈추면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료나 남의 제품 이름을 코드 · 주석 · 보기 값 · 커밋 메시지에 넣지 않는다(CLAUDE.md 🔴 CRITICAL). 보기 값은 만든 값만 쓴다(R-13).
- 새 의존성을 넣지 않는다. 필요하면 멈추고 검증 세션에 알린다.
- 하네스가 준 규칙 글과 `CLAUDE.md`를 고치지 않는다.
- 되풀이 주석을 쓰지 않는다(comment-hidden-only).
