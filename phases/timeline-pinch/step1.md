# Step 1: sort-day-once

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 연다
- docs/plans/timeline-pinch-2027-01-02/PRD.md: 「무엇을」 · 「수용 조건」의 AC-7
- docs/plans/timeline-pinch-2027-01-02/ARCHITECTURE.md: 「코드 지도」의 `lib/time-scale.ts` · `lib/view-window.ts`, 「상세 설계」, 「기술 결정」의 눈금을 셈하는 법
- .claude/rules/fsd.md: dep-alias-outside · dep-named-exports · dep-model-not-ui · fsd-kebab-case. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md · .claude/rules/every-change.md의 comment-hidden-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/web/src/pages/timeline/lib/time-scale.ts · apps/playback/web/src/pages/timeline/lib/time-scale.test.ts
- apps/playback/web/src/pages/timeline/lib/view-window.ts · apps/playback/web/src/pages/timeline/lib/view-window.test.ts

## 의도

- 채우는 수용 조건: AC-7. 핀치 사건마다 행동 수천 개를 여러 번 정렬하는 일을 없앤다. 줄었는지는 step 5가 실제 기록으로 잰다. 이 step의 테스트는 값이 전과 같은지 본다

## 작업

- `apps/playback/web/src/pages/timeline/lib/time-scale.ts`의 `createTimeScale`을 아래로 바꾼다. 옛 이름은 남기지 않는다

  ```ts
  createDayScale(options: { spans: TimeSpan[]; foldAfterMs: number; foldX: number }):
    (minuteX: number) => TimeScale
  ```

  - 정렬, 처음과 끝의 때, 접은 틈 찾기는 `createDayScale`을 부를 때 한 번만 한다
  - 돌려준 함수는 1분의 폭으로 자리만 셈한다. 같은 입력이면 지금과 같은 `TimeScale`을 낸다
  - 돌려준 함수를 여러 번 불러도 앞 호출의 값이 남지 않는다

- `apps/playback/web/src/pages/timeline/lib/view-window.ts`의 `createViewport`가 `createDayScale`을 한 번 부르고 `scaleOf`가 그 함수를 쓴다. `Viewport`의 꼴은 바꾸지 않는다
- 옛 이름이 쓰이는 곳: `createTimeScale`을 `apps/playback/web/src`에서 찾으면 `time-scale.ts` · `time-scale.test.ts` · `view-window.ts` 셋이다. 테스트는 검증 세션이 넘기기 전에 커밋한다
- 멈춤: 없음
- 예상 냄새: `mutable_data`: 접은 틈의 자리를 셈하며 쌓는 값은 돌려준 함수 안에만 둔다

## Acceptance Criteria

- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.lint`(`bun run lint`)와 `bun run format:check` 통과
- `verify.test` 통과. 검증 세션이 판정한다

## 검증 절차

1. 검증 세션이 위 명령을 실행한다. 구현 세션은 테스트와 판정 스크립트를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. ARCHITECTURE.md의 경계와 `.claude/rules/`의 판정을 대조한다.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/timeline-pinch/index.json`의 해당 step에 적는다. 구현 세션은 적지 않는다.
   - 성공: `status:"completed"` + `summary`
   - 판정 상한을 넘어 멈춤: `status:"error"` + `error_message`
   - 판단 불가나 차단: `status:"blocked"` + `blocked_reason`

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정** 금지.
- 쌓기만 하는 기록(`docs/plans/` · `phases/`)은 이름을 일괄 바꿀 때도 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서는 예외다.
- `.claude/rules/` · `contract.ts` · `shared/api` · `pages/devices` · 서버를 고치지 않는다. 고쳐야 하면 멈추고 검증 세션에 알린다.
- 세 고침(정렬 한 번 · 선 묶기 · 되돌리기) 밖의 것을 더하지 않는다. 필요해 보이면 멈추고 알린다.
