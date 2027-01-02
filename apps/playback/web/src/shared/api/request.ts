import type { z } from "zod";

import type { ApiErrorKey } from "./contract.ts";
import { apiErrorSchema } from "./schemas.ts";

type RequestFailure =
  | { kind: "no-answer" }
  | { kind: "server-error"; key: ApiErrorKey }
  | { kind: "wrong-shape" };

export class RequestError extends Error {
  readonly failure: RequestFailure;

  constructor(failure: RequestFailure) {
    super(failure.kind);
    this.name = "RequestError";
    this.failure = failure;
  }
}

const receive = async (path: string, init?: RequestInit) => {
  try {
    const response = await fetch(path, init);

    return { ok: response.ok, text: await response.text() };
  } catch {
    throw new RequestError({ kind: "no-answer" });
  }
};

export const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

const wrongFields = ({ issues }: z.ZodError) => [
  ...new Set(
    issues.map(({ path }) =>
      path.filter((part) => typeof part === "string").join("."),
    ),
  ),
];

const parseAnswer = <Answer>(
  body: unknown,
  schema: z.ZodType<Answer>,
): Answer => {
  const parsed = schema.safeParse(body);
  if (parsed.success) return parsed.data;

  // 받은 값에는 기록의 글이 들 수 있어 칸의 이름만 낸다.
  console.error("답의 꼴이 다르다", wrongFields(parsed.error));
  throw new RequestError({ kind: "wrong-shape" });
};

const readAnswer = <Answer>(
  { ok, text }: Awaited<ReturnType<typeof receive>>,
  schema: z.ZodType<Answer>,
): Answer => {
  const body = parseJson(text);
  if (ok) return parseAnswer(body, schema);

  // 서버가 꺼져 있으면 개발 서버가 JSON이 아닌 502를 대신 준다.
  if (body === undefined) throw new RequestError({ kind: "no-answer" });

  const { error } = parseAnswer(body, apiErrorSchema);
  throw new RequestError({ kind: "server-error", key: error });
};

export const requestJson = async <Answer>(
  path: string,
  schema: z.ZodType<Answer>,
): Promise<Answer> => readAnswer(await receive(path), schema);

export const sendJson = async <Answer>(
  path: string,
  body: unknown,
  schema: z.ZodType<Answer>,
): Promise<Answer> =>
  readAnswer(
    await receive(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    schema,
  );
