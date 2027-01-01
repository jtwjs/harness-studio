# Step 2: bundle-action-lines

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 연다
- docs/plans/timeline-pinch-2027-01-02/PRD.md: 「무엇을」 · 「수용 조건」의 AC-5 · AC-6
- docs/plans/timeline-pinch-2027-01-02/ARCHITECTURE.md: 「불변 규칙」의 R-4 · R-5, 「코드 지도」의 `model/link-bundles.ts` · `ui/action-lines`, 「상세 설계」, 「기술 결정」의 행동을 잇는 선을 그리는 법
- .claude/rules/fsd.md: dep-alias-outside · dep-named-exports · dep-model-not-ui · fsd-kebab-case. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md · .claude/rules/every-change.md의 comment-hidden-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/react-components.md: calc-rules-in-model · react-arrow · react-callbacks-last · style-tokens · style-cn. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/web/src/pages/timeline/ui/action-lines/action-lines.tsx
- apps/playback/web/src/pages/timeline/model/board-blocks.ts의 `BoardLink` · `placeLinks` · `placeInstructionLinks`
- apps/playback/web/src/pages/timeline/model/use-lit-work.ts(`data-work`로 찾아 `data-faded`를 단다)
- apps/playback/web/src/pages/timeline/config/stage-tones.ts

## 의도

- 채우는 수용 조건: AC-5 · AC-6. 선마다 요소를 두면 많은 날의 벌리기에서 장면마다 드는 일이 세 배쯤이라 묶는다. 묶어도 강조와 자리는 전과 같아야 한다

## 작업

- `apps/playback/web/src/pages/timeline/model/link-bundles.ts`를 만든다

  ```ts
  export type LinkBundle = { id: string; work: string; lane: StageLane | null; line: string; arrow: string | null };
  export const bundleLinks = (links: BoardLink[]): LinkBundle[]
  ```

  - 작업과 단계가 모두 같은 선만 한 묶음이다. 지시에서 떠난 선(`lane`이 `null`)은 작업마다 따로 한 묶음이다
  - 묶음의 차례는 처음 나온 선의 차례다
  - `line`과 `arrow`는 선마다의 글을 나온 차례로 잇는다. 선마다의 글은 `M`으로 시작해 이어도 자리가 바뀌지 않는다. 화살촉이 없는 선은 건너뛰고, 하나도 없으면 `arrow`는 `null`이다
  - `id`는 묶음마다 다르다

- `apps/playback/web/src/pages/timeline/ui/action-lines/action-lines.tsx`는 `bundleLinks(links)`로 그린다
  - 모든 묶음의 선을 먼저 그리고, 그 위에 모든 묶음의 화살촉을 그린다. 화살촉이 다른 묶음의 선에 덮이지 않는다
  - 선과 화살촉의 `path`마다 `data-work`와 `dim:invisible`을 단다. 한쪽에 빠지면 다른 작업에 올렸을 때 그것만 남는다
  - 색의 클래스는 지금과 같다. `aria-hidden`과 `pointer-events-none`도 그대로 둔다
  - `arrow`가 `null`이면 화살촉의 `path`를 그리지 않는다
- 막힘 표시를 잇는 선(`ui/mark-lines`)은 고치지 않는다
- 멈춤: 없음
- 예상 냄새: `duplicated_code`: 선과 화살촉을 그리는 두 곳까지는 이 파일에 그대로 둔다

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
