import { useTheme } from "@/shared/model/theme";
import { Button } from "@/shared/ui/button";

import { SHELL_VIEWS } from "../../config/shell-samples";
import { ControlSection } from "../control-section";
import { OverlaySection } from "../overlay-section";
import { SceneSection } from "../scene-section";
import { ShellPreview } from "../shell-preview";
import { ShellSection } from "../shell-section";
import { StatusSection } from "../status-section";
import { TableSection } from "../table-section";
import { TokenSection } from "../token-section";

const shellView = SHELL_VIEWS.find(({ hash }) => hash === window.location.hash);

export const PartsPage = () =>
  shellView ? <ShellPreview hash={shellView.hash} /> : <PartsList />;

const PartsList = () => {
  const { toggleTheme } = useTheme();

  return (
    <main className="flex flex-col gap-12 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-title text-ink">부품</h1>
        <Button onClick={toggleTheme}>밝은 모드와 어두운 모드 바꾸기</Button>
      </div>
      <TokenSection />
      <ControlSection />
      <StatusSection />
      <TableSection />
      <OverlaySection />
      <SceneSection />
      <ShellSection />
    </main>
  );
};
