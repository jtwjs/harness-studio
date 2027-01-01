# Step 3: keep-shapes-while-pinching

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 연다
- docs/plans/timeline-pinch-2027-01-02/PRD.md: 「무엇을」 · 「수용 조건」의 AC-1 ~ AC-4 · 「상황별 동작」
- docs/plans/timeline-pinch-2027-01-02/ARCHITECTURE.md: 「불변 규칙」의 R-1 · R-2 · R-3 · R-6, 「코드 지도」, 「상세 설계」의 훅과 중심점 표, 「상태 관리 규약」, 「기술 결정」의 핀치하는 동안 그리는 법
- .claude/rules/fsd.md: dep-alias-outside · dep-named-exports · dep-model-not-ui · fsd-kebab-case. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md · .claude/rules/every-change.md의 comment-hidden-only. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/react-components.md: calc-rules-in-model · react-arrow · react-callbacks-last · style-tokens · style-cn. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/hooks.md: hook-call-order · hook-in-model · hook-named-by-purpose · hook-stable-deps. 첫 파일을 쓰기 전에 읽는다
- apps/playback/web/src/pages/timeline/model/use-lit-work.ts(DOM을 바로 고치는 같은 꼴의 훅)
- apps/playback/web/src/pages/timeline/ui/moving-board/moving-board.tsx
- apps/playback/web/src/pages/timeline/ui/action-block/action-block.tsx · ui/block-mark/block-mark.tsx · ui/made-mark/made-mark.tsx · ui/day-seam/day-seam.tsx · ui/stage-board/stage-board.tsx

## 의도

- 채우는 수용 조건: AC-1 · AC-2 · AC-3 · AC-4. 그림을 통째로 늘리는 것은 그대로 두고, 읽어야 할 글자와 표시만 제 폭으로 보이게 한다
- 부품과 훅을 한 step에 넣는다. 속성을 다는 쪽과 읽는 쪽 가운데 하나만 있으면 아무 일도 일어나지 않는다

## 작업

- `apps/playback/web/src/pages/timeline/model/use-kept-shapes.ts`를 만든다

  ```ts
  useKeptShapes(options: { floorRef: RefObject<HTMLElement | null>; drawn: ReactNode; scaleX: number }): void
  ```

  - `floorRef` 안의 `[data-keep-shape]` 요소마다 `style.scale`에 가로만 `1 / scaleX`, 세로는 `1`을 단다
  - `scaleX`가 1이면 `style.scale`을 지운다
  - 화면에 그리기 전에 해야 하므로 `useLayoutEffect`를 쓴다. `drawn`이나 `scaleX`가 바뀔 때만 돈다
  - 부품의 종류로 갈라지는 코드를 두지 않는다. 다음 PR이 다른 표시에 같은 속성을 단다

- `apps/playback/web/src/pages/timeline/ui/moving-board/moving-board.tsx`에서 `picture.scaleX`와 `children`으로 부른다. 새 상태와 감싸는 요소를 더하지 않는다
- 아래 요소에 `data-keep-shape`와 가로 중심점을 단다. 세로 중심점은 가운데다

  | 요소                                           | 가로 중심점                                       |
  | ---------------------------------------------- | ------------------------------------------------- |
  | `action-block`의 `BlockText`, 이름이 있을 때   | 왼쪽                                              |
  | `action-block`의 `BlockText`, 아이콘만 있을 때 | 가운데                                            |
  | `block-mark`의 단추                            | 첫 동그라미의 가운데. 파일에 있는 `CENTER`를 쓴다 |
  | `made-mark`의 단추                             | 가운데                                            |
  | `day-seam`의 글을 담은 `span`                  | 가운데                                            |
  | `stage-board`의 `Flag` · `RunningLine`         | 왼쪽                                              |

- 중심점은 Tailwind의 `origin-*` 클래스로 쓴다. 클래스로 쓸 수 없는 `CENTER`만 `style`에 쓴다
- 네모 · 선 · 세로 눈금 · 접은 틈 · 막힘 표시를 잇는 선에는 달지 않는다. 그것들은 그림과 같이 늘어나야 자리가 맞는다
- 멈춤: 없음
- 예상 냄새: `comments`: DOM을 바로 고치는 까닭(행동 수천 개를 장면마다 다시 그리지 않는다)만 한 줄 쓴다. `repeated_switches`: 중심점은 부품의 클래스에 두어 훅에 갈래를 만들지 않는다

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
- 속성 이름 `data-keep-shape`를 바꾸지 않는다. 바꿔야 하면 멈추고 검증 세션에 알린다.
