export type ReadFolders = {
  items: { name: string; path: string }[];
  /** 읽었지만 쓰지 않은 줄처럼 목록에 덧붙는 글이다. */
  note?: string;
};
