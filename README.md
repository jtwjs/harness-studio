# harness-studio
Local server + apps for working with an AI coding harness

## seat

seat는 herdr 안에서 지휘 · 트랙 칸을 펴고 상태판 · 보는 칸 · 탭 줄을 그리는 프로그램이다(`seat/seat.py`).

- 설치: `./install.sh` (`~/.config/herdr/seat/seat.py`로 복사)
- herdr 설정(dotfiles `herdr/config.toml`)이 `~/.config/herdr/seat/seat.py bar`를 부른다.

## 검증

자동 테스트는 없다(2026-12, 필요하면 나중에 만든다).

- 바꾼 뒤에는 둘을 돌린다.
  1. `python3 -I -c "import ast;ast.parse(open('seat/seat.py').read())"`
  2. 임시 HOME에 설치: `HOME=$(mktemp -d) ./install.sh`
- herdr를 업데이트하면 `seat/HERDR-CHECK.md`를 한 번 돈다.
