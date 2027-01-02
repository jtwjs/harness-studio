# Step 10: share-repeated-text

step 7의 앞에 한다. 이어 읽기가 늘린 메모리를 줄인다(지휘가 정함, 2027-01-02).

## 읽어야 할 파일

- CLAUDE.md
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/typescript.md · secrets.md · code-smells.md · system-docs.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/server/src/sources/hook-log.ts · log-lines.ts
- apps/playback/web/src/widgets/app-shell/ui/project-list-gate/project-list-gate.tsx

## 의도

- 훅 기록 47만 줄에 331MB를 쓴다(실제 기록). 줄 하나에 약 700바이트다. 하루 5만 줄이 늘면 한 달 뒤 서버가 1GB를 넘는다(추정)
- 까닭: 탭으로 자른 칸이 원래 줄의 글을 통째로 붙들고, 되풀이되는 글도 줄마다 따로 있다
- 사본에서 칸마다 같은 글을 하나만 두고 원래 글과 끊으니 115MB가 됐다
- 답의 값은 지금과 같다

## 작업

- 훅 기록의 푼 값에서, 되풀이되는 글(저장소 · 훅 · 결과 낱말 · 브랜치 · 단계 등)은 같은 글이면 하나를 나눠 쓴다
- 푼 값에 남는 글은 모두 원래 줄의 글을 붙들지 않게 한다. 값에서 뺀 자세한 칸의 글이 메모리에 남지 않는다
- 거의 안 겹치는 글(시각 · 부른 번호 · 세션 id · 게이트의 까닭)은 나눠 쓰는 표에 넣지 않는다. 표가 끝없이 자라지 않는다. 세션 id는 줄 사이에 되풀이되니, 표에 넣지 않고도 메모리가 줄어드는지 재 보고 많이 늘면 멈추고 알린다
- 표는 기록을 읽는 함수 하나에 속한다. 모듈의 전역에 두지 않는다
- 원래 글과 끊는 방법은 코드만 봐서는 까닭이 안 보인다. 까닭을 주석 한 줄로 적는다
- 규칙 기록은 1.3만 줄이라 고치지 않는다
- `docs/system/devices.md` · `timeline.md`에서 틀려지는 문장이 있으면 고친다
- `project-list-gate.tsx`의 제목 셋을 「~어요」로 바꾼다: 「프로젝트 목록을 받지 못했어요」 · 「기록 폴더를 받지 못했어요」 · 「서버에 닿지 못했어요」. 바로 아래의 까닭이 「~어요」라 한 화면에 말투가 섞인다
- 하지 않는 것: 오래된 달을 들고 있지 않기 · 거른 결과 들고 있기
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run typecheck` · `bun run lint` · `bun run format:check` 통과
- `verify.$step.test` 통과. 검증 세션이 판정한다. 푼 값을 보는 테스트는 고치지 않고 통과한다
- 검증 세션이 실제 기록으로 서버의 메모리, 혼자 온 저장, 겹친 저장의 앞뒤를 번갈아 잰다

## 검증 절차

1. 검증 세션이 위 AC 명령을 실행한다. 구현 세션은 테스트(전체 · 바뀐 부분 · 판정 스크립트)를 돌리지 않는다. 타입 검사 · 린트 · 빌드는 돌려도 된다
2. `docs/plans/project-add-2027-01-02/ARCHITECTURE.md` 「경계 · 의존 방향」과 `.claude/rules/`의 판정, 짝 테스트가 있는지를 대조한다
3. 결과는 검증 세션이 판정 스크립트 뒤 `index.json`에 적는다. 성공은 `completed`와 `summary`, 판정 상한을 넘으면 `error`와 `error_message`, 판단할 수 없으면 `blocked`와 `blocked_reason`이다

## 금지사항

- hook 우회(`--no-verify`) · 자동 생성물 직접 수정 · `.claude/rules/`가 금지한 의존 방향 위반 · 요청 범위 밖 수정 · **테스트 파일 수정**(구현 step에서) 금지. 테스트 파일에는 `*.test.*` · `*.spec.*` · `test/` 폴더의 파일이 든다
- 쌓기만 하는 기록(로그 · 회고 · `docs/`의 지난 설계 · `phases/*/`)은 고치지 않는다
- `~/.claude` 아래(대화 기록 · 원장 · 설정)를 읽지 않는다. 레포 안 `.claude/`와 스킬이 시키는 플러그인 스킬 문서(`~/.claude/plugins/`)는 예외다
- 4310 · 5310 포트의 서버를 끄거나 그 서버에 쓰는 요청을 보내지 않는다
- 계약(`apps/playback/server/src/contract.ts`)의 꼴을 바꿔야 하면 멈추고 검증 세션에 알린다
