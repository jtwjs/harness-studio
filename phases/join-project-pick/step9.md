# Step 9: say-gone-and-one-tone

step 7의 앞에 한다. 화면 대조에서 나온 것이다(지휘가 정함, 2027-01-02).

## 읽어야 할 파일

- CLAUDE.md
- .claude/rules/every-change.md: comment-hidden-only, scope-as-told. 첫 파일을 쓰기 전에 읽는다
- .claude/rules/fsd.md · hooks.md · react-components.md · typescript.md · code-smells.md. 첫 파일을 쓰기 전에 읽는다
- apps/playback/web/src/widgets/app-shell/model/project-picks.ts · failure-reason.ts
- apps/playback/web/src/widgets/app-shell/ui/pick-row/pick-row.tsx · project-shell/project-shell.tsx
- apps/playback/web/src/features/project-pick/model/use-change-added.ts
- 테스트: apps/playback/web/src/app/app.project-pick.test.tsx

## 의도

- 기록이 없어진 프로젝트를 빼면 「기록은 그대로 있어요」라고 쓰고 「되돌리기」를 보인다. 글은 틀렸고 단추는 누르면 늘 실패한다
- 추가하고 뺄 때 나오는 문장에 「~다」와 「~어요」가 섞인다

## 작업

- 기록이 없는 프로젝트를 뺀 줄: 「뺐어요. 기록이 없어 다시 추가할 수 없어요.」만 쓰고 단추를 두지 않는다. 초점은 창 안에 남는다
- 기록이 있는지는 찾은 목록으로 안다. 그 줄의 마지막 날이 `null`이거나, 뺀 뒤 다시 받은 목록에 그 프로젝트가 없으면 기록이 없는 것이다
- 빼는 사이에 없어진 것은 저장의 답으로 모른다. 목록을 다시 받을 때까지는 지금의 글과 「되돌리기」가 보인다. 목록이 오면 새 글로 바뀌고 단추가 사라진다
- 그 사이에 「되돌리기」를 눌러 실패했어도, 목록에 그 프로젝트가 없으면 새 글로 바뀐다. 실패의 글은 남기지 않는다
- 목록이 바뀌어도 누른 줄의 자리는 그대로다
- 서버와 계약은 고치지 않는다
- 「~다」를 「~어요」로 바꾼다. 아래 글만 바꾸고 다른 화면의 문장은 그대로 둔다

| 자리                            | 새 글                                                                                           |
| ------------------------------- | ----------------------------------------------------------------------------------------------- |
| `failure-reason.ts` `not-found` | 서버가 그런 기록이 없다고 답했어요.                                                             |
| `bad-request`                   | 서버가 요청의 꼴이 틀렸다고 답했어요.                                                           |
| `forbidden-origin`              | 서버가 이 주소에서 온 요청을 받지 않아요.                                                       |
| `unreadable`                    | 서버가 기록을 읽지 못했어요.                                                                    |
| 화면의 오류                     | 화면을 그리다 오류가 났어요.                                                                    |
| 답이 없음                       | 서버가 답하지 않아요. apps/playback/server에서 bun run start로 서버를 켠 뒤 다시 시도해 주세요. |
| 버전이 다름                     | 서버와 화면의 버전이 달라요. 서버를 다시 켠 뒤 다시 시도해 주세요.                              |
| `project-shell.tsx` 못 찾음     | 주소의 <무엇> 기록에서 찾지 못했어요.                                                           |
| 목록을 다시 받지 못함           | 프로젝트 목록을 다시 받지 못했어요. 앞의 목록이에요.                                            |
| 기록 폴더                       | 기록 폴더를 받지 못했어요. <까닭>                                                               |

- `.claude/design/DESIGN.md`의 「프로젝트가 없으면 선도 뺀다.」를 지운다. 승인된 그림에는 선이 있다
- `.claude/design/brief.md`에서 위의 글을 그대로 옮긴 자리를 새 글로 맞춘다
- `apps/playback/server/src/contract.ts`의 `offListHooks` 주석: 추가한 프로젝트의 기록에서만 센다는 것을 적는다. 꼴은 안 바꾼다
- 멈춤: 위에 없는 장치가 더 필요하면 멈추고 알린다
- 고정할 규칙(CLAUDE.md): 「**공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다」. 「**훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등)」

## Acceptance Criteria

- `bun run typecheck` · `bun run lint` · `bun run format:check` 통과
- `verify.$step.test` 통과. 검증 세션이 판정한다
- 검증 세션이 지어낸 기록으로 기록 없는 줄을 1440과 720에서 본다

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
