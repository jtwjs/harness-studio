import { Dialog } from "@/shared/ui/dialog";
import { Kbd } from "@/shared/ui/kbd";

const KEYS = [
  { name: "다음 단추로 옮기기", key: "Tab" },
  { name: "초점이 있는 것 누르기", key: "Enter" },
  { name: "상세나 창 닫기", key: "Esc" },
];

interface KeyGuideProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const KeyGuide = ({ open, onOpenChange }: KeyGuideProps) => (
  <Dialog
    title="키 조작"
    closeLabel="안내 닫기"
    open={open}
    onOpenChange={onOpenChange}
  >
    <ul className="flex flex-col gap-2 text-body">
      {KEYS.map(({ name, key }) => (
        <li key={key} className="flex items-center justify-between">
          {name}
          <Kbd>{key}</Kbd>
        </li>
      ))}
    </ul>
  </Dialog>
);
