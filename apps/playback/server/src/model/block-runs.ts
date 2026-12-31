import type { BlockRun } from "../contract.ts";
import type { BlockLink, readRange } from "./range-records.ts";
import { endAfter } from "./scenes.ts";

type RangeRead = Pick<ReturnType<typeof readRange>, "actions" | "blockLinks">;
type Links = RangeRead["blockLinks"];

/** `key`의 훅에 이어 막힌 것 가운데 마지막이다. */
const lastOf = (links: Links, link: BlockLink, key: string): BlockLink => {
  const next =
    link.next.kind === "call" ? links.get(link.next.call) : undefined;

  return next?.blocks.some((block) => block.key === key)
    ? lastOf(links, next, key)
    : link;
};

const endOf = (links: Links, { next, isRunning }: BlockLink) => {
  const isBlocked = next.kind === "call" && links.has(next.call);
  const end = endAfter(next, { isBlocked, isRunning });

  return end === "no-record" ? "running" : end;
};

/** 다음 행동이 없으면 같이 부른 메시지로 같은 끝인지 안다. */
const endIdOf = ({ next, message }: BlockLink) =>
  next.kind === "call" ? ["call", next.call] : ["message", message];

/** 첫 막힘의 차례다. 한 줄은 한 작업 안의 것이고, `end`는 다른 작업이나 범위 뒤로 이어진 것까지 본다. */
export const runBlocks = ({
  actions,
  blockLinks,
}: RangeRead): (BlockRun & { work: string })[] => {
  const blocks = actions.flatMap((action) => {
    const link = blockLinks.get(action.call);
    if (link === undefined) return [];

    return link.blocks.map(({ hook, key, again }) => {
      const last = lastOf(blockLinks, link, key);

      return {
        run: JSON.stringify([action.work, key, endIdOf(last)]),
        action,
        hook,
        again,
        last,
      };
    });
  });

  return [...Map.groupBy(blocks, ({ run }) => run).values()].flatMap((same) =>
    same.slice(0, 1).map(({ action, hook, last }) => ({
      work: action.work,
      hook,
      tool: action.tool,
      blocks: same.map((block) => ({
        call: block.action.call,
        at: block.action.startedAt,
        again: block.again,
      })),
      end: endOf(blockLinks, last),
    })),
  );
};
