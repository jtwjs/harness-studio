import { useLetterKeySetting } from "@/shared/model/letter-keys";
import { Switch } from "@/shared/ui/switch";

const NAME = "글자 키";

export const LetterKeySwitch = () => {
  const { isOn, setIsOn } = useLetterKeySetting();

  return (
    <div className="flex items-center justify-between text-body">
      {NAME}
      <Switch aria-label={NAME} checked={isOn} onCheckedChange={setIsOn} />
    </div>
  );
};
