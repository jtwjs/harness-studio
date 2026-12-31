# Step 10: rule-fixes

## 읽어야 할 파일

- CLAUDE.md
- docs/system/timeline.md · .claude/rules/system-docs.md
- .claude/rules/frontend.md · .claude/rules/fsd.md · .claude/rules/hooks.md · .claude/rules/react-components.md · .claude/rules/typescript.md · .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- 아래 「작업」에 적힌 파일. 앞이 없는 경로는 `apps/playback/web/src/pages/timeline/`에서 센다

## 의도

- 새 수용 조건은 맡지 않는다. 규칙 판정(구현)이 짚은 어김 가운데 고칠 것을 고친다. 보이는 동작은 바꾸지 않는다

## 작업

- `comment-hidden-only`: `ui/foldable-text/foldable-text.tsx`의 「길면 화면의 세 줄까지만 보인다」, `ui/stage-board/stage-board.tsx`의 「화면 밖의 행동이면 그 때로 옮긴다」, `ui/moving-board/moving-board.tsx`의 「화살표를 눌렀다」와 「Enter를 눌렀다」를 지운다. 이번 PR이 더한 다른 주석에도 코드가 하는 일을 다시 적은 것이 있으면 같이 지운다. 코드에 안 보이는 제약과 까닭은 남긴다
- `fsd-one-component`: `ui/day-frame/day-frame.tsx`의 `DayRows`와 `ui/mini-map/mini-map.tsx`의 `MapPlace`를 저마다 제 폴더로 옮긴다
- `fsd-helper-same-file`: `ui/lane-column`은 `ui/stage-lanes`만 쓴다. `apps/playback/web/src/widgets/app-shell/ui/folder-list`는 `folder-dialog`만 쓴다. 쓰는 파일 안으로 옮기고 폴더를 지운다. 같은 꼴이 더 있으면 같이 한다. 두 곳이 쓰거나, 상태나 훅이 있거나, 합쳐서 300줄을 넘으면 두고 알린다
- `calc-rules-in-model`: `ui/device-counts/device-counts.tsx`의 작업을 모르는 위반 세기, `ui/stage-board/stage-board.tsx`의 행동을 고른 작업으로 거르기, `ui/time-ruler/time-ruler.tsx`의 `clockOf`를 `model/`의 순수 함수로 옮긴다. 있는 파일에 맞는 것이 있으면 거기에 둔다
- `react-named-handler`: `ui/work-reasons-button/work-reasons-button.tsx`의 `rejectedFallback`에 넘기는 여러 줄 함수를 이름 있는 부품으로 뺀다
- `react-folder-outside`: `model/timeline-search.ts`의 `ALL_WORKS`를 `config/`로 옮긴다
- `sysdoc-as-is`: `docs/system/timeline.md`의 「겹친 부른 번호는 하나만 센다」와 「어느 행동이 어느 작업과 단계인지는 서버만 정한다」는 (코드에서 확인)인데 정한 것으로 읽힌다. 126줄의 꼴처럼 지금 동작이라고 적는다. 같은 문서에 같은 꼴이 더 있으면 같이 고친다
- 부품을 옮기면 `.claude/design/design-system-map.md`의 자리도 맞춘다
- 고치지 않는 것: 이 글에 없는 어김. 까닭은 리뷰의 회차 기록에 적는다
- 멈춤: 프론트 장부 「멈춤」에 걸리거나 보이는 동작이 바뀌면 멈추고 알린다
- 예상 냄새: `large_class`(`stage-lanes`에 줄의 머리를 합친다)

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
