import type { ReadFolders } from "../../model/read-folders";

export const UnreadFolderList = ({
  folders,
}: {
  folders: ReadFolders["unread"];
}) => (
  <ul className="flex flex-col gap-3">
    {folders.map(({ name, setting, path, reason, todo }) => (
      <li key={setting} className="flex flex-col text-label">
        <span className="font-semibold text-ink">{`${name} · ${reason}`}</span>
        <span className="font-mono text-value-small wrap-anywhere text-ink-mute">
          {setting}
        </span>
        {path !== null && (
          <span className="font-mono text-value-small wrap-anywhere text-ink-mute">
            {path}
          </span>
        )}
        <span className="text-ink-body">{todo}</span>
      </li>
    ))}
  </ul>
);
