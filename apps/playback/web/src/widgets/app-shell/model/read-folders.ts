export type ReadFolders = {
  items: { name: string; path: string }[];
  unread: {
    name: string;
    /** 폴더를 정하는 환경 변수의 이름이다. */
    setting: string;
    path: string | null;
    reason: string;
    todo: string;
  }[];
  /** 읽었지만 쓰지 않은 줄처럼 목록에 덧붙는 글이다. */
  note?: string;
};
