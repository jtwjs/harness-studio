/** 비슷한 이름은 끝이 다르다. 실제 이름들은 끝을 8 ~ 14글자 남기면 모두 갈렸다. */
const TAIL_LENGTH = 10;

export const splitName = (name: string) => {
  const letters = [...name];

  return {
    head: letters.slice(0, -TAIL_LENGTH).join(""),
    tail: letters.slice(-TAIL_LENGTH).join(""),
  };
};
