import { Dialog } from "@/shared/ui/dialog";
import { Kbd } from "@/shared/ui/kbd";

const KEYS = [
  { name: "다음 단추로 옮기기", keys: ["Tab"] },
  { name: "초점이 있는 것 누르기", keys: ["Enter"] },
  { name: "앞뒤 행동으로 옮기기", keys: ["←", "→"] },
  { name: "앞뒤 막힘으로 옮기기", keys: ["↑", "↓"] },
  { name: "상세 열기", keys: ["Enter"] },
  { name: "상세나 창 닫기", keys: ["Esc"] },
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
      {KEYS.map(({ name, keys }) => (
        <li key={name} className="flex items-center justify-between">
          {name}
          <span className="flex gap-1">
            {keys.map((key) => (
              <Kbd key={key}>{key}</Kbd>
            ))}
          </span>
        </li>
      ))}
    </ul>
  </Dialog>
);
