import { mkdir, readFile, writeFile, rm, chmod } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

const CONFIG_DIR = join(homedir(), ".trainingpeaks-mcp");
const CREDENTIALS_PATH = join(CONFIG_DIR, "credentials.json");

interface StoredCredentials {
  cookie: string;
  savedAt: string;
}

export async function saveCookie(cookie: string): Promise<void> {
  await mkdir(CONFIG_DIR, { recursive: true });
  const data: StoredCredentials = { cookie, savedAt: new Date().toISOString() };
  await writeFile(CREDENTIALS_PATH, JSON.stringify(data, null, 2), "utf8");
  await chmod(CREDENTIALS_PATH, 0o600);
}

export async function loadCookie(): Promise<string | null> {
  const envCookie = process.env.TP_AUTH_COOKIE;
  if (envCookie && envCookie.trim()) {
    return envCookie.trim();
  }

  try {
    const raw = await readFile(CREDENTIALS_PATH, "utf8");
    const data = JSON.parse(raw) as StoredCredentials;
    return data.cookie || null;
  } catch {
    return null;
  }
}

export async function clearCookie(): Promise<void> {
  await rm(CREDENTIALS_PATH, { force: true });
}

export function credentialsPath(): string {
  return CREDENTIALS_PATH;
}
