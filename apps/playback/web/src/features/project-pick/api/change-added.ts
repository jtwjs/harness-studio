import {
  type ChangeAddedRequest,
  type ChangeAddedResponse,
  changeAddedSchema,
  sendJson,
} from "@/shared/api";

export const changeAdded = (
  change: ChangeAddedRequest,
): Promise<ChangeAddedResponse> =>
  sendJson("/api/projects/added", change, changeAddedSchema);
