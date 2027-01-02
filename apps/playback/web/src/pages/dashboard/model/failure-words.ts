import {
  failureReason,
  isRecordUnreadable,
  isServerSilent,
} from "@/widgets/app-shell";

export const failureWords = (error: Error) => {
  if (isRecordUnreadable(error)) {
    return {
      title: "세션 기록 폴더를 읽지 못했어요",
      reason: "폴더의 자리와 읽을 권한을 확인해 주세요",
      isFolderUnread: true,
    };
  }

  return {
    title: "대시보드를 불러오지 못했어요",
    reason: isServerSilent(error)
      ? "서버가 켜져 있는지 확인해 주세요"
      : failureReason(error),
    isFolderUnread: false,
  };
};
