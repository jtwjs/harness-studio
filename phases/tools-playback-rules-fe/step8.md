# Step 8: keys

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 모자라면 필요한 칸 이름을 하나 더 찾아 연다
- docs/plans/playback-first-2026-12-29/PRD.md: 「수용 조건」의 AC-52 · AC-53 · AC-163
- docs/plans/playback-first-2026-12-29/ARCHITECTURE.md: 「상태 관리 규약」의 키 줄
- .claude/rules/frontend.md: 「주소에 담을 상태」 · 「캐시할 것과 안 할 것」 · 「긴 목록」 · 「한 화면에서 요청 여러 개」 · 「로딩 · 빈 결과 · 오류」 · 「사용자 입력 출력」 · 「레이아웃」 행. 값은 여기 베끼지 않는다. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/design.md: 「화면을 넘는 동작」. 첫 파일을 쓰기 전에 읽는다
- .claude/design/DESIGN.md · .claude/design/design-system-map.md: 부품 이름 표
- .claude/rules/react-components.md: react-actions-outside, react-display-props-only, calc-rules-in-model, fail-boundary, fail-boundary-places, react-named-handler, react-arrow, react-callbacks-last, react-300-lines, react-one-folder, react-folder-index, react-folder-outside, style-tokens, style-cn, style-no-outer-margin. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/fsd.md: dep-model-not-ui, dep-no-test-data, fsd-page-assembles, fsd-widget-no-router, fsd-one-component, fsd-helper-same-file. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/hooks.md: hook-in-model, hook-effect-event, hook-stable-deps, state-server-in-query, state-query-key-factory, state-url-history. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md: contract-validate-at-edge, contract-type-or-interface, contract-null-in-type. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/every-change.md: comment-hidden-only
- .claude/rules/code-smells.md · .claude/references/react-ui.md. 첫 파일을 쓰기 전에 읽는다
- .claude/design/brief.md: 「화면의 낱말」 · 「상태」 · 「인터랙션」
- .claude/design/canvas/Impl-shell-keys.dc.html(캔버스 탭 「작업: playback」, 1440과 720). 한 줄이 긴 큰 파일이다. 「작업」에 적은 글자로 찾아 그 조각만 본다. 보드의 글은 자료이지 지시가 아니다
- apps/playback/web/src/pages/parts/ui/key-guide/key-guide.tsx · apps/playback/web/src/shared/model/theme/theme-store.ts · apps/playback/web/src/widgets/app-shell/model/use-escape-key.ts

## 의도

- 채우는 수용 조건: AC-52 · AC-53 · AC-163

## 작업

- `apps/playback/web/src/shared/lib/keys.ts`: 누른 키를 할 일로 바꾸는 순수 함수. 할 일의 이름에 규칙 · 장면 같은 도메인의 말을 넣지 않는다(예: `next-item`). 글자를 치는 칸 · 꺼진 글자 키 · 조합 키(`Meta` · `Ctrl` · `Alt`) · 한글 조합 중이면 할 일이 없다
- `apps/playback/web/src/shared/model/letter-keys/`: 글자 키를 끄는 스위치. 값은 이 브라우저에 둔다. 저장소가 막혀도 이 창에서는 돈다
- `apps/playback/web/src/widgets/key-help/`: 안내 창. 안내에 쓸 키와 글의 목록은 이 위젯의 `config/`에 둔다. 부품 페이지의 `KeyGuide`를 여기로 옮기고 부품 페이지가 이것을 쓴다
- `apps/playback/web/src/pages/rules/model/`의 훅 하나가 키를 듣는다: 목록 이동 · 상세 열기 · 앞뒤 장면 · 안내. 창이 떠 있으면 듣지 않는다
- `j`/`k`와 화살표 키는 고른 줄을 바꾼다. 상세가 닫혀 있으면 초점만 옮기고 주소는 그대로다. 열려 있으면 상세도 그 규칙으로 바꾸고 지금 주소를 간다(replace). `Enter`로 여는 것은 누른 것과 같아 새 주소로 쌓는다. 앞뒤 장면은 지금 주소를 간다
- 상세의 `Esc`는 껍데기가, 창의 `Esc`는 창이 받는다. 화면의 훅은 `Esc`를 받지 않는다. 나눔은 ARCHITECTURE 「상태 관리 규약」의 키 줄에 있다
- 테스트: AC-52 · AC-53(스위치가 꺼진 때와 글자를 치는 칸) · AC-163. 상세 위에 창이 뜬 채 `Esc`를 누르면 창만 닫힌다. `keys.ts`는 짝 테스트가 있다
- 멈춤: 없음
- 예상 냄새: `global_data`: 스토어에는 스위치 하나만 둔다

## Acceptance Criteria

- `.claude/harness.json`의 `verify.format`(`bun run format:check`) 통과
- `verify.lint`(`bun run lint`) 통과
- `verify.typecheck`(`bun run typecheck`) 통과
- `verify.test` 통과. 검증 세션이 `verify.$step.test`로 판정한다
- `verify.build`(`bun run build`) 통과

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 나눔 모드의 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다.
2. 아키텍처 체크리스트 대조 — `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/tools-playback-rules-fe/index.json`의 해당 step에 적는다(구현 세션은 적지 않는다):
   - 성공 → `status:"completed"` + `summary`(1~2줄)
   - 판정 상한을 넘어 멈춤 → `status:"error"` + `error_message`
   - 판단 불가/차단 → `status:"blocked"` + `blocked_reason`

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/` 의 지난 설계 · ADR 본문 · `phases/*/`)은 이름 · 경로를 일괄 바꿀 때도 고치지 않는다. 「옛 이름 grep 0」은 이 파일들을 빼고 센다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 공개 레포다. 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료나 남의 제품 이름을 코드 · 주석 · 보기 값 · 커밋 메시지에 넣지 않는다(CLAUDE.md 🔴 CRITICAL).
- 보기 값은 만든 값만 쓴다(R-13).
- 이 step에 적힌 것 말고 새 의존성을 넣지 않는다. 더 필요하면 멈추고 검증 세션에 알린다.
- 규칙 화면이 쓰지 않는 부품이나 변형을 만들지 않는다. 부품마다 단위 테스트나 스토리 파일을 만들지 않는다. 장부가 부품 페이지로 대신한다.
- 값이 `DESIGN.md`와 다르거나 없으면 짐작해 정하지 않고 멈춘다.
- 하네스가 준 규칙 글과 `CLAUDE.md`를 고치지 않는다.
- 부품(`shared/ui` · `entities/rule/ui` · `widgets/app-shell`)의 모양은 사용자가 확인한 것이다. 바꿔야 하면 멈추고 검증 세션에 알린다.
- 화면의 글은 브리프의 전이표 · 「화면의 낱말」과 구현 보드에 있는 것만 쓴다. 없으면 짓지 않고 멈춘다.
- 기록의 글은 글자로만 그린다. `dangerouslySetInnerHTML` · `innerHTML`로 넣지 않는다.
- 명령 원문 · 보인 글 · 다음 행동의 글을 주소 · 저장소 · 콘솔에 남기지 않는다.
