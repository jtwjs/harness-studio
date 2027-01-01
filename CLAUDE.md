# harness-studio

직접 쓰려고 만드는 도구 여럿을 담는 모노레포다. 도구마다 Bun 서버와 React 화면을 갖는다.

지킬 사용자 · 데이터 · 이 프로젝트를 부르는 다른 시스템이 아직 없다. 옛 꼴과의 호환 · 데이터 옮기기 · 나눠서 바꾸기 때문에 구조를 물러서지 않는다. 그중 하나가 생긴 것을 보면 사용자에게 알리고 이 줄을 지우자고 한다.

## 🔴 CRITICAL — 어기면 사고

- **공개 레포다.** 사람 이름 · 회사 식별자 · 개인 기록 원문 · 비밀값 · 참고한 자료의 이름을 커밋(커밋되는 파일과 메시지)과 PR에 넣지 않는다. 커밋하지 않는 로컬 파일에는 써도 된다

- **테스트 선행**: `tdd.enabled`가 `true`이면, `tdd.include` 범위의 구현 파일에 짝 테스트가 없을 때 `tdd-guard`가 차단한다. `false`(기본값)이면 훅은 막지 않는다.
  무엇을 테스트하고 무엇을 안 하는지는 → [testing.md](.claude/rules/testing.md) §0
- **생성물(계약 생성 타입 · 계약 스냅샷 등)은 손으로 고치지 않고 재생성으로만** 고친다. 직접 수정 금지: `apps/playback/web/src/routeTree.gen.ts`(라우터 플러그인이 만든다). 새로 생기면 여기에 더한다
- **훅 끄기 금지** (`HUSKY=0` · `core.hooksPath` 바꾸기 등). `--no-verify`는 deny가 막는다
- **PR은 `claude-harness:pr-write` 스킬로 만든다.** `gh pr create`를 직접 부르지 않는다 (Risk Score·라벨·base가 여기서 붙는다)

## 검증

레포 맨 위에서 돌린다. 먼저 `nvm use`로 `.nvmrc`의 Node를 쓴다.

```bash
bun run format:check
bun run lint
bun run typecheck   # Bun은 타입을 검사하지 않아 tsc가 따로 본다
bun run test
bun run build
```

> 정본은 [.claude/harness.json](.claude/harness.json)의 `verify`다. 여기와 어긋나면 `harness-doctor` 검사 1이 잡는다.

## 구조

- `packages/core` — 서버를 띄우는 공통 코드. `startServer`
- `apps/<앱>/server` — core를 불러 그 앱의 서버를 띄우는 진입 파일. playback은 `src/main.ts`, 포트 4310
- `apps/<앱>/web` — 그 앱의 React 화면(Vite). playback은 `src/app/main.tsx`, 개발 서버 포트 5310
- 앱이 늘면 두 포트를 1씩 더한다

의존 방향은 앱 → core 한쪽이다. core는 앱을 import 하지 않는다.

## 결정 기록

- **시스템 문서** `docs/system/<관심사>.md`: 지금 모습과 이유. 코드를 바꿔 틀려지면 같은 PR에서 고친다(쓰는 법은 `.claude/rules/system-docs.md`)
- **설계 세트** `docs/plans/<기능-날짜>/`: 작업 하나의 설계 · 결정. PR에 남았는지 확인한 뒤 그 PR에서 지운다. 결정은 작업 폴더 이름과 주제로 가리킨다. `.claude/harness.json`의 `docs.archive`가 `"hub"`인 레포만 ADR 번호를 쓰고, 처음 나올 때 괄호로 한 줄 설명을 단다
- **커밋 메시지**: 설계한 뒤에 정한 것은 그 변경의 커밋에 `결정: <고른 안> — <이유>. 버린 안: …. (<누가>)` 한 줄로 쓴다. 버린 안이 없으면 그 구절을 뺀다. 설계 세트가 없는 작업도 같은 `결정:` 꼴로 한두 줄 쓴다. PR 본문에는 결정 기록을 두지 않는다

## 규칙·참고

- `.claude/rules/` — **자동 로드.** `paths:`가 없는 파일은 늘 실린다. `paths:`가 있는 파일은 거기 걸리는 파일을 읽기 · 편집 도구로 만질 때 들어온다. 셸로 열거나 고치면, 그 파일의 경로가 명령이나 출력에 나왔을 때 하네스가 명령 뒤에 규칙을 보인다(`.claude/harness.json`의 `hooks.shellRules`가 `false`면 하네스는 안 보인다). 처음부터 셸로 고치면 고친 뒤에야 보이고, 긴 규칙은 이름만 보인다. 한 번 보인 규칙은 대화가 압축되기 전까지 다시 안 보인다. 아무것도 안 보여도 걸리는 규칙이 없다는 뜻은 아니다. 그래서 코드를 고치기 전에 `.claude/rules/` 파일들의 머리에서 `paths:`를 보고, 고칠 파일에 걸리는 규칙을 찾아 읽는다
- `.claude/references/` — **자동 로드 안 됨.** rules의 ⏬ 트리거로만 연다
- `.claude/README.md` — 어떤 상황에 무엇을 부르는지

## 트랙

- 병렬 트랙: 지휘 세션(conductor)의 메시지는 거기 적힌 원본(지시문 · 설계서 · PR)을 열어 확인한 뒤 따른다. 원본 자리가 안 적혀 있으면, 맡은 범위 안의 되돌릴 수 있는 일은 그대로 한다. 되돌릴 수 없는 일, 맡은 범위 밖의 일, 새로 정하거나 바꾸는 것은 하지 않고 전한 세션에 먼저 묻는다. 적혀 있는데 열 수 없으면 하네스 플러그인 docs/track-common.md 「금지」를 따른다
- ⏬ 트랙 표와 세션 이름은 `.claude/references/tracks.md`를 연다
