# Step 1: project-shell

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 표의 줄은 `sed 's/  */ /g'`로 줄여 읽는다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- docs/plans/playback-first-2026-12-29/PRD.md: 「수용 조건」의 AC-184
- .claude/rules/react-components.md: react-actions-outside, calc-rules-in-model, fail-boundary, fail-boundary-places, react-named-handler, react-arrow, react-callbacks-last, react-300-lines, react-one-folder, react-folder-index, react-a11y, react-no-raw-html, style-tokens, style-cn, style-no-outer-margin
- .claude/rules/fsd.md: dep-alias-outside, dep-named-exports, fsd-shared-no-domain, fsd-page-assembles, fsd-one-component, fsd-helper-same-file, dep-model-not-ui
- .claude/rules/hooks.md: hook-call-order, hook-in-model, state-query-key-factory, state-url-history, state-server-decides, state-parallel-requests
- .claude/rules/fsd.md: fsd-widget-no-router
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- 옮길 것: `apps/playback/web/src/pages/timeline/ui/`의 timeline-shell · session-places · closed-notice-provider · empty-projects · retry-note, `apps/playback/web/src/pages/timeline/ui/timeline-page/timeline-page.tsx`의 `LoadFailure`와 목록을 받는 부분, `apps/playback/web/src/pages/timeline/model/`의 closed-notice · failure-reason · index-words · read-folders · use-notice-focus · latest-project · use-opened-day · calendar-day
- 옛 동작을 보는 테스트: `apps/playback/web/src/app/app.test.tsx`. 이 step에서는 고치지 않는다

## 의도

- 채우는 수용 조건: AC-184를 지금처럼 지킨다. 타임라인과 [작업]이 같은 껍데기를 쓰게 자리를 옮긴다. 화면의 동작은 그대로다

## 작업

- 새 슬라이스를 만들지 않고 `apps/playback/web/src/widgets/app-shell/` 안에 둔다. 같은 층의 다른 슬라이스는 부를 수 없다. 라우터를 부르지 않는다. 주소는 `href`로, 옮겨 가기는 콜백으로 받는다
  - `ProjectShell`: `TimelineShell`에서 주소를 읽는 부분을 뺀 것이다. 프로젝트마다의 `href`, 탭의 목록, 기록에서 못 찾은 값(`missing`)과 그 닫기, 키 조작 창의 키 목록과 그림을 읽는 법을 props로 받는다
  - `ProjectGate`: 프로젝트의 목록을 받아 기다림 · 실패 · 프로젝트 없음을 맡고, 연 프로젝트를 자식 함수에 준다. 모르는 프로젝트일 때 그릴 것은 페이지가 준다(타임라인은 지금의 `Navigate`)
  - `ClosedNoticeProvider` · `LoadFailure` · `failureReason` · `isServerSilent` · `Project` · `MissingValue`를 `index.ts`로 연다. `HistoryState`의 `missing` 선언도 여기로 옮긴다
- `RetryNote`는 `apps/playback/web/src/shared/ui/retry-note/`로 옮긴다. 글은 「다시 시도」뿐이고 제목은 부르는 쪽이 준다
- `shiftDay` · `shortDay`는 `apps/playback/web/src/entities/day/model/calendar-day.ts`로, `useOpenedDay`는 `apps/playback/web/src/entities/day/model/use-opened-day.ts`로 옮기고 `index.ts`로 연다. `calendar-day.test.ts`는 검증 세션이 먼저 커밋한다
- 옛 자리에 다시 내보내는 파일을 남기지 않는다. 옮기기 전에 옛 이름을 `git grep`으로 세어 쓰는 곳을 모두 고친다
- 탭은 지금처럼 타임라인 하나다
- 고정할 규칙(CLAUDE.md 🔴 CRITICAL): 「**생성물(계약 생성 타입 · 계약 스냅샷 등)은 손으로 고치지 않고 재생성으로만** 고친다」 · 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」 · 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」
- 멈춤: .claude/rules/frontend.md: 「남이 쓴 글(사용자 입력 · 외부 응답 · 로그)을 거르지 않고 HTML로 넣는다」
- 예상 냄새: flag_driven_generality: 화면마다 다른 것은 플래그가 아니라 props와 자식으로 받는다
- 예상 냄새: middle_man: 넘기기만 하는 껍데기를 `pages/timeline`에 남기지 않는다. 남는 것은 타임라인의 주소를 잇는 부분뿐이다

## Acceptance Criteria

- `verify.format` · `verify.lint` · `verify.typecheck` 통과: `bun run format:check` · `bun run lint` · `bun run typecheck`
- `verify.test` 통과: `bun run test`. 검증 세션이 판정한다
- `git grep -nE "useNavigate|useRouter|useLocation|Navigate" -- apps/playback/web/src/widgets`가 0줄이다
- `git grep -nE "model/(closed-notice|failure-reason|index-words|read-folders|use-notice-focus|latest-project|calendar-day|use-opened-day)" -- apps/playback/web/src/pages/timeline`이 0줄이다

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다. 먼저 `nvm use`를 돌린다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/works-frame/index.json`의 이 step에 적는다. 구현 세션은 적지 않는다.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물(`routeTree.gen.ts`) 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 세션) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 사용자가 보는 화면(4310 · 5310번 포트)의 서버를 끄지 않는다.
