type Env = Record<string, string | undefined>;

const DIGITS = /^\d+$/;
const MAX_PORT = 65_535;

const readPort = (env: Env, name: string, usual: number): number => {
  const text = env[name];
  if (!text) return usual;

  const port = DIGITS.test(text) ? Number(text) : 0;
  if (port < 1 || port > MAX_PORT) {
    throw new Error(`${name}은(는) 1부터 ${MAX_PORT}까지의 정수여야 한다`);
  }

  return port;
};

export const readServerPort = (env: Env): number =>
  readPort(env, "PLAYBACK_PORT", 4310);

export const readWebPort = (env: Env): number =>
  readPort(env, "PLAYBACK_WEB_PORT", 5310);
