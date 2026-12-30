import type { ReadFolders } from "../../model/read-folders";

export const FolderList = ({
  items,
  note,
}: Pick<ReadFolders, "items" | "note">) => (
  <div className="flex flex-col gap-2">
    <ul className="flex flex-col gap-2">
      {items.map(({ name, path }) => (
        <li key={name}>
          <div className="text-label">{name}</div>
          <div className="font-mono text-value-small wrap-anywhere text-ink-mute">
            {path}
          </div>
        </li>
      ))}
    </ul>
    {note && <p className="text-label font-normal text-ink-mute">{note}</p>}
  </div>
);
