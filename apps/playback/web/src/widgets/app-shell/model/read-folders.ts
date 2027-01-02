import type { StatusResponse } from "@/shared/api";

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

type Folder = StatusResponse["folders"][number];

const FOLDER_NAMES = {
  "rule-log": "규칙 기록",
  "hook-log": "훅 기록",
  "session-log": "세션 기록",
};

const UNREAD_WORDS = {
  unset: {
    reason: "값이 비어 있다",
    todo: "환경 변수에 기록이 쌓이는 폴더의 경로를 넣고 서버를 다시 켠다.",
  },
  missing: {
    reason: "폴더가 없다",
    todo: "다른 곳에 쌓으면 환경 변수에 그 경로를 넣고 서버를 다시 켠다.",
  },
  denied: {
    reason: "읽을 권한이 없다",
    todo: "폴더의 권한을 고친 뒤 다시 읽는다.",
  },
};

const isUnread = (state: Folder["state"]): state is keyof typeof UNREAD_WORDS =>
  state in UNREAD_WORDS;

export const readFolders = ({ folders }: StatusResponse): ReadFolders => {
  const records = folders.flatMap(({ key, ...folder }) =>
    key === "data" ? [] : [{ ...folder, name: FOLDER_NAMES[key] }],
  );

  return {
    items: records.flatMap(({ name, path, state }) =>
      path === null || isUnread(state) ? [] : [{ name, path }],
    ),
    unread: records.flatMap(({ name, setting, path, state }) =>
      isUnread(state) ? [{ name, setting, path, ...UNREAD_WORDS[state] }] : [],
    ),
  };
};

export const folderCountWords = ({ items, unread }: ReadFolders): string =>
  [
    `기록 폴더 ${items.length}개`,
    ...(unread.length > 0 ? [`못 읽은 폴더 ${unread.length}개`] : []),
  ].join(", ");

/** 규칙 기록의 폴더를 읽었으면 `null`이다. */
export const unreadRuleLogWords = ({
  folders,
}: StatusResponse): string | null => {
  const folder = folders.find(({ key }) => key === "rule-log");
  if (!folder || !isUnread(folder.state)) return null;

  return `${FOLDER_NAMES["rule-log"]}을 읽지 못했다. 막음과 위반이 실제보다 적을 수 있다. ${folder.setting}: ${UNREAD_WORDS[folder.state].reason}`;
};
