import { Dialog } from "@/shared/ui/dialog";
import { Kbd } from "@/shared/ui/kbd";
import { Switch } from "@/shared/ui/switch";

const KEYS = [
  { name: "목록에서 위아래로 이동", keys: ["↑", "↓", "k", "j"] },
  { name: "고른 규칙의 상세 열기", keys: ["Enter"] },
  { name: "앞 장면 · 다음 장면", keys: ["[", "]"] },
  { name: "상세나 창 닫기", keys: ["Esc"] },
  { name: "이 안내 열기", keys: ["?"] },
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
    <ul className="flex flex-col gap-2 text-dense">
      {KEYS.map(({ name, keys }) => (
        <li key={name} className="flex items-center gap-1">
          <span className="flex-1">{name}</span>
          {keys.map((key) => (
            <Kbd key={key}>{key}</Kbd>
          ))}
        </li>
      ))}
    </ul>
    <div className="flex items-center justify-between text-dense">
      글자 키 쓰기
      <Switch aria-label="글자 키 쓰기" defaultChecked />
    </div>
  </Dialog>
);
