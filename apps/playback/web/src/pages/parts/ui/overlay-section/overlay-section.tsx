import { useState } from "react";

import { Button } from "@/shared/ui/button";
import { Chip } from "@/shared/ui/chip";
import { CheckMenu } from "@/shared/ui/menu";

import { RULE_GROUPS } from "../../config/rule-samples";
import { KeyGuide } from "../key-guide";
import { PartSample } from "../part-sample";
import { PartSection } from "../part-section";

export const OverlaySection = () => {
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);

  const toggleStatus = (id: string) =>
    setCheckedIds((ids) =>
      ids.includes(id) ? ids.filter((checked) => checked !== id) : [...ids, id],
    );

  return (
    <PartSection title="창과 메뉴" note="누르면 열린다">
      <div className="flex flex-wrap gap-8">
        <PartSample name="Dialog">
          <Button onClick={() => setIsGuideOpen(true)}>키 조작 안내</Button>
          <KeyGuide open={isGuideOpen} onOpenChange={setIsGuideOpen} />
        </PartSample>
        <PartSample name="CheckMenu">
          <CheckMenu
            trigger={<Chip data-selected={checkedIds.length > 0}>상태</Chip>}
            items={RULE_GROUPS.map(({ id, kind, name, count }) => ({
              id,
              kind,
              name,
              count,
              isChecked: checkedIds.includes(id),
            }))}
            open={isMenuOpen}
            onOpenChange={setIsMenuOpen}
            onToggle={toggleStatus}
          />
        </PartSample>
      </div>
    </PartSection>
  );
};
