import { Bot, Eye, Pencil, Terminal, Wrench } from "lucide-react";

import type { ToolKind } from "@/entities/day";

export const TOOL_ICONS = {
  edit: Pencil,
  command: Terminal,
  read: Eye,
  agent: Bot,
  other: Wrench,
} satisfies Record<ToolKind, typeof Pencil>;
