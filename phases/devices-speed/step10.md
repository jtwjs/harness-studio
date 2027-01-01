# Step 10: measured-range

## 읽어야 할 파일

- docs/system/devices.md: 「불변량」의 2초 줄
- .claude/rules/system-docs.md: sysdoc-always-true · sysdoc-basis-two

## 의도

- 정본에 잰 값을 사실대로 적는다. 다시 재니 앞에 적은 값보다 빨랐다. 한 번의 값만 적으면 잴 때마다 다르다는 것이 안 보인다

## 작업

- 2초 줄의 잰 값만 고친다. 30일은 가운데 2.4초에서 3.5초, 7일은 가운데 1.9초에서 3.3초다. 잴 때마다 다르다. 코어가 8개인 컴퓨터에서 1분 평균 부하가 5~9일 때 여러 번 잰 범위다
- 목표 2초, 이 목표를 지키지 못한다는 것, 근거의 종류는 그대로 둔다
- 날짜를 쓰지 않는다

## Acceptance Criteria

- `bun run format:check` 통과
- `docs/system/devices.md`의 그 줄만 바뀐다

## 검증 절차

1. 검증 세션이 diff와 잰 값을 맞대어 본다
2. 결과는 검증 세션이 `phases/devices-speed/index.json`에 적는다

## 금지사항

- hook 우회 · 테스트 파일 수정 · 요청 범위 밖 수정 금지
