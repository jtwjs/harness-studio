const TAIL_LENGTH = 10;

/** 이름을 줄여도 늘 보일 끝과 그 앞으로 나눈다. 비슷한 이름은 끝이 다르다. */
export const splitName = (name: string) => {
  const letters = [...name];

  return {
    head: letters.slice(0, -TAIL_LENGTH).join(""),
    tail: letters.slice(-TAIL_LENGTH).join(""),
  };
};
