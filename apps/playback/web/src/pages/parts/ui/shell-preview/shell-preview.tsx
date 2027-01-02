import { X } from "lucide-react";
import { useState } from "react";

import { IconButton } from "@/shared/ui/icon-button";
import { StatLines } from "@/shared/ui/stat-lines";
import { AppShell } from "@/widgets/app-shell";

import { NAME_GUARD_STATS } from "../../config/rule-samples";
import { SCENE_SAMPLES } from "../../config/scene-samples";
import {
  FOLDER_SAMPLE,
  PROJECT_SAMPLES,
  type ShellHash,
  TAB_SAMPLES,
} from "../../config/shell-samples";
import { KeyGuide } from "../key-guide";
import { RuleTable } from "../rule-table";
import { SceneCard } from "../scene-card";

const ignore = () => {};

export const ShellPreview = ({ hash }: { hash: ShellHash }) => {
  const hasTable = hash === "#shell-detail";
  const isLoading = hash === "#shell-loading";
  const [projectKey, setProjectKey] = useState("sample-shop");
  const [selectedName, setSelectedName] = useState(
    hasTable ? "name-guard" : null,
  );
  const [isGuideOpen, setIsGuideOpen] = useState(false);

  const closeDetail = () => setSelectedName(null);

  return (
    <>
      <AppShell
        projects={isLoading ? null : PROJECT_SAMPLES}
        currentProject={projectKey}
        dashboardHref="/parts"
        harnessHref="/parts"
        tabs={TAB_SAMPLES}
        folders={isLoading ? null : FOLDER_SAMPLE}
        detail={
          selectedName === null
            ? undefined
            : {
                id: selectedName,
                content: <Detail name={selectedName} onClose={closeDetail} />,
                onClose: closeDetail,
              }
        }
        onDashboardOpen={ignore}
        onHarnessOpen={ignore}
        onProjectOpen={setProjectKey}
        onTabOpen={ignore}
        onKeyGuideOpen={() => setIsGuideOpen(true)}
      >
        {hasTable && (
          <RuleTable selectedName={selectedName} onSelect={setSelectedName} />
        )}
      </AppShell>
      <KeyGuide open={isGuideOpen} onOpenChange={setIsGuideOpen} />
    </>
  );
};

const Detail = ({ name, onClose }: { name: string; onClose: () => void }) => (
  <div className="flex shrink-0 flex-col gap-4 p-4">
    <div className="flex items-start gap-2">
      <h2 className="min-w-0 flex-1 py-1 font-mono text-heading wrap-anywhere text-ink">
        {name}
      </h2>
      <IconButton label="상세 닫기" onClick={onClose}>
        <X />
      </IconButton>
    </div>
    <StatLines {...NAME_GUARD_STATS} />
    {SCENE_SAMPLES.slice(0, 3).map((scene) => (
      <SceneCard key={scene.name} {...scene} />
    ))}
  </div>
);
