const PADDING_X = 5;
const ICON_X = 12;
const ICON_GAP_X = 4;
const WIDE_LETTER = /[A-Z@%&mw]/;

/** `text`가 `false`면 아이콘만 두는 자리다. */
export type BlockLabel = {
  zone: "run" | "rest";
  text: boolean;
};

const letterX = (letter: string) => {
  if (letter > "\u2e7f") return 12;

  return WIDE_LETTER.test(letter) ? 10.5 : 7.2;
};

/** 12px 글자의 폭을 넉넉히 어림한다. */
export const textX = (text: string) =>
  [...text].reduce((width, letter) => width + letterX(letter), 0);

/** 글은 돈 시간과 그 뒤의 경계에 걸치지 않는다. 글이 없으면 `null`을 받는다. */
export const placeLabel = ({
  text,
  runX,
  widthX,
}: {
  text: string | null;
  runX: number;
  widthX: number;
}): BlockLabel | null => {
  const zones = [
    { zone: "run", zoneX: runX },
    { zone: "rest", zoneX: widthX - runX },
  ] as const;
  if (text !== null) {
    const fullX = PADDING_X * 2 + ICON_X + ICON_GAP_X + textX(text);
    const fullZone = zones.find(({ zoneX }) => zoneX >= fullX);
    if (fullZone) return { zone: fullZone.zone, text: true };
  }

  const iconZone = zones.find(({ zoneX }) => zoneX > ICON_X);

  return iconZone ? { zone: iconZone.zone, text: false } : null;
};
