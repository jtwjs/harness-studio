# Step 3: rule-words

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 표의 줄은 `sed 's/  */ /g'`로 줄여 읽는다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- .claude/rules/fsd.md: dep-named-exports, fsd-shared-no-domain
- .claude/rules/typescript.md: contract-null-in-type
- .claude/rules/code-smells.md. 첫 파일을 쓰기 전에 읽는다
- .claude/design/brief.md: 「화면의 낱말」. 낱말과 까닭의 정본이다
- 고칠 것: `apps/playback/web/src/entities/rule/config/status-words.ts` · 주석만 `apps/playback/web/src/entities/rule/model/group-rows.ts` · `apps/playback/web/src/entities/rule/model/sort-rows.ts`

## 의도

- 수용 조건을 맡지 않는다. [장치]가 읽을 낱말을 화면보다 먼저 표에 맞춘다. 지금 이 낱말을 그리는 화면은 없다(`STATUS_WORDS` · `AFTER_WORDS` · `REASON_WORDS`를 `apps/playback/web/src`에서 찾으니 이 파일뿐이다). `NEXT_WORDS`는 타임라인과 [작업]이 쓰고 바뀌지 않는다

## 작업

- `STATUS_WORDS`의 `never-hit`: 「차단 없음」 → 「막음 없음」. 규칙의 「지킨 규칙」은 규칙 쪽을 만드는 PR에서 넣는다
- `AFTER_WORDS`: `still-blocked`는 「최종 차단」 → 「끝내 막힘」. `unknown`은 「미상」 → `null`(결과의 자리를 비운다). 타입은 `Record<AfterKey, string | null>`이다
- `REASON_WORDS`: 까닭 표의 글과 글자까지 같게 맞춘다. 훅의 `never-hit`는 「읽은 기록에 막음이 없다」와 「읽은 기록에서 N번 돌았고 막음은 0번이다」, 규칙의 `never-hit`는 「판정에 위반이 없다」와 「지킴 판정이 N번이고 위반은 0번이다」, 규칙의 `watching-other`는 「위반 판정이 있고, 상태를 정할 기록이 더 필요하다」다. 나머지도 표와 견줘 다르면 표로 맞춘다
- 주석의 「훅 미상」은 「훅 모름」, 「차단」은 「막음」으로 바꾼다
- `again-in-session` · `again-across-sessions`의 낱말(「재발」)은 그대로 둔다. 표에 없고, 이 상태로 묶는 것을 [장치]의 표를 만드는 step에서 「어긋난 작업」의 묶음으로 바꾸며 없앤다
- 부품 페이지의 견본에 남은 옛 낱말은 고치지 않는다. 견본의 표를 새 열로 바꾸는 뒤 phase에서 같이 바꾼다
- 테스트 이름에 남은 옛 낱말은 검증 세션이 넘기기 전에 고쳐 커밋한다
- 고정할 규칙(CLAUDE.md 🔴 CRITICAL): 「**생성물(계약 생성 타입 · 계약 스냅샷 등)은 손으로 고치지 않고 재생성으로만** 고친다」 · 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」 · 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」
- 멈춤: 없음
- 예상 냄새: 없음: 글자만 바꾼다

## Acceptance Criteria

- `verify.format` · `verify.lint` · `verify.typecheck` 통과: `bun run format:check` · `bun run lint` · `bun run typecheck`
- `verify.test` 통과: `bun run test`. 검증 세션이 판정한다
- `git grep -nE "차단|미상|어김" -- apps/playback/web/src/entities/rule`이 0줄이다

- TDD 아님: 낱말 파일이라 `tdd.exclude`에 든다. 표와 같은지는 검증 세션이 견준다

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다. 먼저 `nvm use`를 돌린다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 경계 규칙, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/devices-before/index.json`의 이 step에 적는다. 구현 세션은 적지 않는다.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물(`routeTree.gen.ts`) 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 세션) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다.
- 사용자가 보는 화면(4310 · 5310번 포트)의 서버를 끄지 않는다.
- git에 없는 `.claude/reports/`와 `.claude/design/`의 그림 · 캔버스 사본을 지우거나 옮기거나 커밋하지 않는다.
