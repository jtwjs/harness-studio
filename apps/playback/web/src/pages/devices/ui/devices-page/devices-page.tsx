import { Navigate } from "@tanstack/react-router";
import { useState } from "react";

import { type Device, useOpenedDay } from "@/entities/day";
import type { PeriodDays } from "@/shared/api";
import {
  type Project,
  ProjectGate,
  ProjectListGate,
  useShellProjects,
} from "@/widgets/app-shell";

import { DEFAULT_DAYS, type DevicesSearch } from "../../model/devices-search";
import { hasProjectColumn } from "../../model/hook-columns";
import { pickedRow } from "../../model/picked-row";
import { rowIdOf } from "../../model/row-mover";
import { useDevicesAddress } from "../../model/use-devices-address";
import { useReceivedList } from "../../model/use-received-list";
import { DevicesBody } from "../devices-body";
import { DevicesFrame } from "../devices-frame";
import { DevicesPeriod } from "../devices-period";
import { DevicesShell } from "../devices-shell";
import { HookDetail } from "../hook-detail";
import { OpenedDevices } from "../opened-devices";
import { RuleDetail } from "../rule-detail";

interface DevicesPageProps {
  /** `null`이면 Harness다. 모든 프로젝트의 것을 보인다. */
  project: string | null;
  search: DevicesSearch;
}

export const DevicesPage = ({ project, search }: DevicesPageProps) => {
  const [carriedRow, setCarriedRow] = useState<string>();
  const { openPeriod, openView, replaceView } = useDevicesAddress();
  const isHarness = project === null;
  const { frame, listed } = useShellProjects({ project, isHarness });
  const { days = DEFAULT_DAYS, kind: device = "hook" } = search;
  const shown = isHarness ? listed?.latest : listed?.opened;
  const day = useOpenedDay({
    project,
    listed: listed && shown ? { ...listed, ...shown } : null,
    addressDay: search.day,
  });
  const { isPending, selected } = useReceivedList({
    project,
    days,
    day,
    search,
  });
  const picked = pickedRow(search);

  const pickDevice = (next: Device) =>
    replaceView({
      days: search.days,
      day: search.day,
      kind: next === "rule" ? next : undefined,
    });

  const pickDays = (next: PeriodDays) => {
    setCarriedRow(picked);
    replaceView({ ...search, days: next });
  };

  const pickRow = (next: DevicesSearch) => {
    if (picked === undefined) openView(next);
    else replaceView(next);
  };

  const toggleScene = (scene: string) =>
    replaceView({
      ...search,
      scene: scene === search.scene ? undefined : scene,
    });

  const closeDetail = () =>
    replaceView({
      ...search,
      hook: undefined,
      scene: undefined,
      rule: undefined,
    });

  const gate = {
    project,
    pendingBody: (
      <DevicesBody
        device={device}
        days={days}
        hasProjects={hasProjectColumn(project, search)}
      >
        {(layout) => (
          <DevicesFrame loading={{ days, layout, onDevicePick: pickDevice }} />
        )}
      </DevicesBody>
    ),
  };
  const renderOpened = ({ projects }: { projects: Project[] }) =>
    day !== undefined && (
      <OpenedDevices
        projects={projects}
        project={project}
        days={days}
        day={day}
        search={search}
        device={device}
        carriedRow={carriedRow}
        onDevicePick={pickDevice}
        onHookPick={(hook) => pickRow({ ...search, hook, scene: undefined })}
        onRulePick={(rule) => pickRow({ ...search, rule })}
        onSort={({ column, direction }) =>
          replaceView({ ...search, sort: column, dir: direction })
        }
      />
    );

  return (
    <DevicesShell
      {...frame}
      isHarness={isHarness}
      days={search.days}
      day={day}
      headSlot={
        listed &&
        day !== undefined && (
          <DevicesPeriod
            project={project}
            days={days}
            day={day}
            listedDay={listed.listedDay}
            onDaysPick={pickDays}
            onDayOpen={(next) =>
              openPeriod({ days: search.days, day: next, kind: search.kind })
            }
          />
        )
      }
      detail={
        listed && day !== undefined && picked !== undefined && selected
          ? {
              id: picked,
              ownerId: rowIdOf(picked),
              content:
                selected.kind === "rule" ? (
                  <RuleDetail
                    key={picked}
                    listed={selected}
                    period={{ days, lastDay: day, project }}
                    projects={listed.projects}
                    onClose={closeDetail}
                  />
                ) : (
                  <HookDetail
                    key={picked}
                    listed={selected}
                    period={{ days, lastDay: day, project }}
                    projects={listed.projects}
                    openedScene={search.scene}
                    onSceneToggle={toggleScene}
                    onClose={closeDetail}
                  />
                ),
              onClose: closeDetail,
            }
          : undefined
      }
      isListPending={listed ? isPending : frame.projects === null}
    >
      {isHarness ? (
        <ProjectListGate {...gate}>{renderOpened}</ProjectListGate>
      ) : (
        <ProjectGate
          {...gate}
          renderUnknown={(latest) => (
            <Navigate
              to="/p/$project/devices"
              params={{ project: latest.key }}
              search={{ days: search.days }}
              state={{ missing: ["project"] }}
              replace
            />
          )}
        >
          {renderOpened}
        </ProjectGate>
      )}
    </DevicesShell>
  );
};
