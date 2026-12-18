#!/usr/bin/env bash
# seat/seat.py를 herdr가 부르는 자리($HOME/.config/herdr/seat/seat.py)에 복사한다.
set -eu

src="$(cd "$(dirname "$0")" && pwd)/seat/seat.py"
dest_dir="$HOME/.config/herdr/seat"

mkdir -p "$dest_dir"
cp "$src" "$dest_dir/seat.py"
chmod +x "$dest_dir/seat.py"
echo "설치함: $dest_dir/seat.py"
