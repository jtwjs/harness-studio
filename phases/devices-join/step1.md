# Step 1: system-docs

## 읽어야 할 파일

- CLAUDE.md
- 아래 설계문서는 적힌 칸만 읽는다. 제목을 grep으로 찾아 그 칸의 줄만 열고, 파일을 통째로 열지 않는다. 표의 줄은 `sed 's/  */ /g'`로 줄여 읽는다
- docs/plans/playback-first-2026-12-29/PRD.md: 「무엇을」
- .claude/rules/system-docs.md: sysdoc-always-true, sysdoc-as-is, sysdoc-basis-two, sysdoc-no-todo, sysdoc-point-not-copy, sysdoc-same-pr, sysdoc-seven-parts, sysdoc-valid-nots, sysdoc-when, sysdoc-why-only. 첫 파일을 쓰기 전에 읽는다
- 따라야 할 꼴: `docs/system/works.md` · `docs/system/timeline.md` · `docs/system/glossary.md`

## 의도

- 채우는 수용 조건: 없음 — 지금 모습과 이유를 시스템 문서에 남긴다

## 작업

- 글에는 테스트를 쓰지 않는다. 아래 계약의 한 칸만 테스트가 먼저 있다
- 새 `docs/system/devices.md`를 일곱 절로 쓴다. 꼭 담을 이유: 막힘을 세 기록에서 잇는 까닭과 3초 · 훅마다 세는 까닭 · 안내 글을 레포 밖에 두는 까닭과 자리 · 접힌 장면에 명령을 두지 않는 까닭 · 하네스 30일의 시간. 3초 같은 값은 옮겨 적지 않고 상수가 있는 파일과 이름을 가리킨다. 시간은 `works.md`의 시간 줄과 같은 꼴로 쓴다
- `docs/system/works.md`와 `timeline.md`에서 틀려진 줄(막은 훅을 찾는 법 · 옮긴 부품의 자리 · 화면의 목록)을 고친다. 용어집에 「하네스 밖의 훅」 · 「훅 모름」 · 「살핀 작업」을 더한다
- 사실을 찾을 자리: 막힘을 잇는 것 `model/blocks.ts`(3초는 `LINK_WITHIN_MS`) · 안내 글로 훅을 가르는 것 `sources/blocked-by.ts` · 안내 글 파일의 자리 `config.ts` · 훅의 줄 `model/hook-rows.ts` · 어긋난 작업 `model/hook-drift.ts` · 장면 `model/scenes.ts`(서버는 `apps/playback/server/src/`) · 화면 `apps/playback/web/src/pages/devices/`. 이유는 `docs/plans/playback-first-2026-12-29/PRD.md` 「상황별 동작」과 「결정」에서 찾는다. 이유를 못 찾으면 지어 쓰지 않고 검증 세션에 묻는다
- 「불변량」에 꼭 담는다: 막음은 훅마다 센다(행동 하나를 훅 둘이 막으면 저마다 한 번) · 「기록 없음」과 0은 다르다 · 색인과 접힌 장면에는 원문을 두지 않는다 · 사용자가 따로 둔 훅의 안내 글은 레포에 두지 않는다 · 상세의 줄과 목록의 줄은 같은 코드에서 나온다 · 가장 큰 목록인 하네스의 30일은 다른 일로 바쁘지 않은 컴퓨터에서 2초 안에 답한다(잰 가운데 값은 커밋 메시지에만 쓴다)
- 「하지 않는 것과 이유」에 담는다: 목록의 답을 서버 메모리에 두지 않는다(기록이 바뀔 때 버리는 규칙이 틀리면 옛 수를 보인다) · 게이트의 막음과 규칙의 위반을 세지 않는다 · 하네스 밖의 훅을 훅마다 가르지 않는다
- 용어집의 「훅 모름」과 「하네스 밖의 훅」은 지금 글이 코드와 맞는지 보고, 안내 글로 가르는 것을 빠뜨렸으면 더한다. 「다음 행동」과 「막은 횟수」도 훅마다 세는 것과 맞는지 본다
- 계약의 `Scene`에서 늘 `false`인 `test`를 지운다. 쓰는 화면이 없다. 서버의 `model/scenes.ts`, 화면의 `shared/api/schemas.ts`를 같이 고친다. 테스트와 준비 코드는 검증 세션이 먼저 고쳐 커밋한다
- 장부(`.claude/rules/`)는 이 step에서 고치지 않는다. 사용자의 답을 받은 글자만 검증 세션이 고친다
- 고정할 규칙(CLAUDE.md 🔴 CRITICAL): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」 · 「**생성물(계약 생성 타입 · 계약 스냅샷 등)은 손으로 고치지 않고 재생성으로만** 고친다」 · 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」
- 멈춤: 없음

## Acceptance Criteria

- `verify.format` · `verify.lint` · `verify.typecheck` 통과: `bun run format:check` · `bun run lint` · `bun run typecheck`
- `verify.test` 통과: 바뀐 부분만 도는 `.claude/harness.json`의 `$step.test`. 검증 세션이 판정한다

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다. 먼저 `nvm use`를 돌린다.
2. 아키텍처 체크리스트 대조: `docs/plans/playback-first-2026-12-29/ARCHITECTURE.md`의 「경계 · 의존 방향」, `.claude/rules/`의 판정, 짝 테스트 존재.
3. 결과는 검증 세션이 판정 스크립트 뒤 `phases/devices-join/index.json`의 이 step에 적는다. 구현 세션은 적지 않는다.

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물(`routeTree.gen.ts`) 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 세션) 금지.
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · ADR 본문 · `phases/*/`)은 고치지 않는다.
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다. 실제 기록의 꼴이 더 필요하면 멈추고 검증 세션에 가린 샘플을 달라고 한다.
- 사용자가 보는 화면(4310 · 5310번 포트)의 서버를 끄지 않는다.
- git에 없는 `.claude/reports/`와 `.claude/design/`의 그림 · 캔버스 사본을 지우거나 옮기거나 커밋하지 않는다.
