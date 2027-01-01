# Step 1: zoom-math

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 연다
- docs/plans/timeline-reason-2027-01-01/PRD.md: 「무엇을」 · 「상황별 동작」 · 「수용 조건」의 AC-24 · AC-25 · AC-32
- docs/plans/timeline-reason-2027-01-01/ARCHITECTURE.md: 「확대의 계산」 · 「불변 규칙」의 R-4 · R-6
- docs/plans/timeline-reason-2027-01-01/ADR.md: 핀치의 확대
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told, rule-user-only
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/fsd.md: dep-alias-outside, dep-named-exports, dep-model-not-ui, contract-generated-types, fsd-one-component, react-folder-outside
- .claude/rules/typescript.md: contract-no-explicit-any, contract-null-in-type
- apps/playback/web/src/pages/timeline/lib/view-window.ts · lib/time-scale.ts · lib/view-window.test.ts(있는 꼴)
- apps/playback/web/src/pages/timeline/model/board-scene.ts: 그려 두는 범위

## 의도

- 채우는 수용 조건: AC-24, AC-25, AC-32. 화면 없이 값으로 볼 수 있는 계산을 먼저 굳힌다

## 작업

- `lib/view-window.ts`: `zoomAround(view, hold, factor)`를 더한다. 꼴과 묶는 법은 ARCHITECTURE 「확대의 계산」이다. `shiftX`는 다음 step에서 지운다
- `lib/stretched-picture.ts`(새 파일): `stretchPicture`. 늘리고 옮길 값과, 늘린 그림이 바닥의 양 끝을 덮는지를 낸다. 배수가 1이면 옮길 값이 지금의 `shiftX`와 같다. 그려 둔 범위(양옆 한 폭)는 `board-scene.ts`와 같은 값을 쓴다
- `zoomAround`는 `Viewport`의 메서드다(`panBy` 옆). `stretchPicture`의 `x`와 `scaleX`는 바닥의 가운데를 중심으로 늘린 다음 옮기는 값이다. 가운데에서 잰 자리 `p`는 `scaleX * p + x`로 간다
- 이 step과 같이 고칠 것: 상세의 「말 펼치기」 단추가 본문보다 4px 안쪽에서 시작한다. 테두리가 없는 글에서는 본문의 왼쪽 끝에 맞춘다
- 사건 하나의 배수를 내는 함수도 `lib`에 둔다. 0.5와 2 사이로 묶는다
- 예상 냄새
  - data_clumps: 붙든 때와 자리는 `Hold` 하나로 다닌다
  - duplicated_source_of_truth: 그려 두는 폭을 두 파일에 따로 적지 않는다

## Acceptance Criteria

- `bun run typecheck` · `bun run lint` · `bun run format:check` · `bun run build` 통과
- `.claude/harness.json`의 `verify.$step.test` 통과(검증 세션이 판정한다)

## 검증 절차

1. 검증 세션이 위 명령을 돌린다. 구현 세션은 테스트와 판정 스크립트를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. ARCHITECTURE의 불변 규칙과 `.claude/rules/`에 대 본다
3. 결과는 검증 세션이 `phases/board-pinch/index.json`에 적는다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · 테스트 파일 수정 금지. 테스트 파일은 `*.test.ts(x)` · `test/` · `*.msw.ts` · `server/fixtures/`다
- `.claude/rules/**`와 `CLAUDE.md`를 고치지 않는다. 고칠 것이 보이면 검증 세션에 알린다
- 공개 레포다. 사람 이름 · 회사 식별자 · 참고한 도구의 이름 · 실제 기록 · 로컬 경로를 커밋에 넣지 않는다
- `~/.claude` 아래를 읽지 않는다. 플러그인 스킬 문서는 예외다
