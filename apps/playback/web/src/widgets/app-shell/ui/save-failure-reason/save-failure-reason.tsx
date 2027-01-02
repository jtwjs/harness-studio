import { failureReason, isListFileUnsaved } from "../../model/failure-reason";

interface SaveFailureReasonProps {
  error: Error;
  /** 추가한 프로젝트를 적는 파일의 자리다. 아직 모르면 `undefined`다. */
  listFile: string | undefined;
}

export const SaveFailureReason = ({
  error,
  listFile,
}: SaveFailureReasonProps) =>
  isListFileUnsaved(error) && listFile !== undefined ? (
    <>
      이 파일에 쓸 수 없어요: <span className="font-mono">{listFile}</span>
    </>
  ) : (
    failureReason(error)
  );
