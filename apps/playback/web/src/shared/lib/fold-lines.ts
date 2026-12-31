export const foldLines = (
  text: string,
  limit: number,
): { head: string; restCount: number } => {
  const lines = text.replace(/\n$/, "").split("\n");

  return {
    head: lines.slice(0, limit).join("\n"),
    restCount: Math.max(0, lines.length - limit),
  };
};
