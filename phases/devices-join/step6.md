# Step 6: review-round-1

## 읽어야 할 파일

- CLAUDE.md
- .claude/rules/every-change.md · .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md · .claude/rules/hooks.md · .claude/rules/fsd.md
- `apps/playback/server/src/model/blocks.ts` · `apps/playback/web/src/pages/devices/model/block-bars.ts`와 짝 테스트

## 의도

- 채우는 수용 조건: 없음. 첫 리뷰의 지적을 고친다. 막음의 수가 기록과 같고, 막대의 합이 옆의 「훅 막음」과 같다

## 작업

- a651975-1 `model/blocks.ts`의 `gatherBlocks`: 부른 번호에 거절 줄이 하나라도 있으면 그 번호의 훅 기록 막음을 모두 버린다. 다른 훅의 막음까지 사라진다. 거절 줄이 댄 훅은 `onePerHook`이 이미 하나로 줄이니, 훅 기록을 버리는 것은 훅을 모르는 거절 줄(`hookOf`가 빈 글자를 내는 것)이 있는 번호만이다. 막힌 결과를 거르는 조건은 그대로 둔다
- a651975-2 `pages/devices/model/block-bars.ts`의 `blockBars`: 막음 기록이 시작되기 전의 칸이 센 막음이 있어도 `null`이 된다. 막음이 있는 칸은 그 수를 내고, 막음이 없고 기록이 시작되기 전인 칸만 `null`이다. `BlockBar`의 설명도 맞춘다
- `entities/day/ui/`의 `bar-stack/bar-stack.tsx` · `period-plot/period-plot.tsx`: 둘 다 `null`인 칸이 맨 앞에 이어져 있다고 본다. 막음이 있는 칸이 그 사이에 오면 「기록 없음」 띠가 막대의 아래를 덮고, 그 막대에는 바닥선이 없다
  - 이미 온 칸에서 이어진 `null`의 묶음마다 띠를 하나씩 그린다. 띠는 수가 있는 칸에 닿지 않는다
  - 바닥선은 이미 온 칸 가운데 수가 있는 묶음마다 그 밑에만 그린다. 아직 오지 않은 칸은 지금처럼 점선이다
  - 모든 칸이 `null`인 그림과 `null`이 맨 앞에만 있는 그림은 지금과 같다. [작업]의 그래프는 바뀌지 않는다
- a651975-3 주소 훅 셋(`use-devices-address.ts` · `use-works-address.ts` · `use-timeline-address.ts`)의 같은 `linkHrefOf` · `openLink`를 `shared/model`의 훅 하나로 모은다. 리뷰가 댄 `widgets/app-shell`에는 두지 않는다. `widgets`는 라우터를 부르지 못한다(fsd-widget-no-router). `shared`는 `ShellLink`를 가져오지 못하니 라우터의 타입을 쓴다. 타입 단언이 있어야만 되면 멈추고 검증 세션에 알린다
- a651975-4 `model/hook-rows.ts`의 `createHookOf` 다시 내보내기를 지운다. 테스트는 검증 세션이 `./blocks.ts`에서 가져오게 고쳤다
- 체크-1-1 부품 페이지의 「글자 키 쓰기」(`control-section.tsx` 셋 · `key-guide.tsx` 둘)를 화면의 이름인 「글자 키」로 고친다
- 커밋 메시지의 `결정:` 줄: 막음이 있는 칸만 수를 보인다 — 기록이 시작된 때를 앞으로 당기면 모르는 칸이 0이 된다. 버린 안: 막대의 시작을 가장 이른 막음으로 잡는다. (트랙)

## Acceptance Criteria

- `bun run format:check` · `bun run typecheck` · `bun run build` · `bunx eslint apps packages` 통과
- `$step.test` 통과. 검증 세션이 판정한다

## 금지사항

- hook 우회 · 자동 생성물(`routeTree.gen.ts`) 직접 수정 · 요청 범위 밖 수정 · 테스트 파일 수정(구현 세션) 금지
- 사용자가 보는 화면(4310 · 5310번 포트)의 서버를 끄지 않는다. 부하를 일부러 만들지 않는다
