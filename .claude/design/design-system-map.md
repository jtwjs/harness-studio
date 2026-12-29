# 디자인 시스템 지도

이 레포의 부품과 토큰이 어디에 있는지 적는다. 값은 여기에 적지 않는다.

## 지금

- 디자인 시스템: playback 앱 안에 있다. 개발 서버의 `/parts`에서 부품을 한곳에서 본다
- 스타일 정본: `.claude/design/DESIGN.md`
- 캔버스 소스: `.claude/design/canvas/`
- 부품의 바탕: shadcn/ui. 부품을 앱 안에 복사해 두고 고쳐 쓴다
- 스타일 방식: tailwind

## 자리

| 무엇 | 자리 | 상태 |
| --- | --- | --- |
| 색 · 글자 · 간격의 토큰 | `apps/playback/web/src/app/styles/index.css` | 있음 |
| 바탕 부품(단추 · 입력 · 창 · 표) | `apps/playback/web/src/shared/ui/` | 있음. 입력은 없다 |
| 화면 부품 | FSD 층(`widgets` · `features` · `entities`)의 `ui/` | 껍데기와 장면이 있음 |
| 화면 부품의 공통 패키지 | 만들지 않는다. 둘째 도구가 생길 때 사용자가 정한다 | 해당 없음 |

## 부품 이름

코드 이름이 생기면 이 표에 적는다. 브리프의 「재사용 후보」는 이 표의 이름으로 부른다. 자리는 `apps/playback/web/src/` 아래다.

| 코드 이름 | 캔버스 보드 | 자리 |
| --- | --- | --- |
| `Button` | `Impl-rules-error` | `shared/ui/button/` |
| `IconButton` | `Impl-shell-ready` | `shared/ui/icon-button/` |
| `LinkButton` | `Impl-rules-ready` | `shared/ui/link-button/` |
| `Chip` | `Impl-rules-ready` | `shared/ui/chip/` |
| `Disclosure` | `Impl-shell-ready` | `shared/ui/disclosure/` |
| `Switch` | `Impl-shell-keys` | `shared/ui/switch/` |
| `Kbd` | `Impl-shell-keys` | `shared/ui/kbd/` |
| `StatusMark` · `StatusSymbol` | `Impl-rules-ready` | `shared/ui/status-mark/` |
| `NoValue` | `Impl-rules-ready` | `shared/ui/no-value/` |
| `Skeleton` | `Impl-rules-loading` | `shared/ui/skeleton/` |
| `NoticeBand` | `Impl-shell-ready` | `shared/ui/notice-band/` |
| `Message` | `Impl-rules-error` | `shared/ui/message/` |
| `StatLines` | `Impl-rules-detail` | `shared/ui/stat-lines/` |
| `TrendBars` | `Impl-rules-ready` | `shared/ui/trend-bars/` |
| `Table` · `SortHeader` · `TableRow` · `TableCell` · `RowButton` · `GroupRow` | `Impl-rules-ready` | `shared/ui/table/` |
| `Dialog` | `Impl-shell-keys` | `shared/ui/dialog/` |
| `CheckMenu` | `Impl-rules-ready` | `shared/ui/menu/` |
| `TextBlock` · `BlockFrame` | `Impl-rules-detail` | `shared/ui/text-block/` |
| `FoldedBlock` | `Impl-rules-detail` | `shared/ui/folded-block/` |
| `SceneItem` · `SessionHead` | `Impl-rules-detail` | `entities/rule/` |
| `AppShell` | `Impl-shell-ready` | `widgets/app-shell/` |
