import { loadCookie } from "./auth/store.js";

const API_BASE = "https://tpapi.trainingpeaks.com";
const TOKEN_ENDPOINT = "/users/v3/token";
const TOKEN_REFRESH_BUFFER_MS = 60_000;

export class TPApiError extends Error {
  constructor(
    message: string,
    public readonly code:
      | "NO_CREDENTIAL"
      | "AUTH_EXPIRED"
      | "NOT_FOUND"
      | "RATE_LIMITED"
      | "API_ERROR"
      | "NETWORK_ERROR",
    public readonly status?: number,
  ) {
    super(message);
    this.name = "TPApiError";
  }
}

interface TokenCache {
  accessToken: string;
  expiresAt: number;
}

let tokenCache: TokenCache | null = null;
let cachedAthleteId: number | null = null;

function tokenIsValid(): boolean {
  return !!tokenCache && Date.now() < tokenCache.expiresAt - TOKEN_REFRESH_BUFFER_MS;
}

async function exchangeCookieForToken(): Promise<void> {
  const cookie = await loadCookie();
  if (!cookie) {
    throw new TPApiError(
      "No TrainingPeaks session found. Run `trainingpeaks-mcp login` first.",
      "NO_CREDENTIAL",
    );
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${TOKEN_ENDPOINT}`, {
      method: "GET",
      headers: {
        Cookie: `Production_tpAuth=${cookie}`,
        Accept: "application/json",
      },
    });
  } catch (err) {
    throw new TPApiError(
      `Network error contacting TrainingPeaks: ${err instanceof Error ? err.message : String(err)}`,
      "NETWORK_ERROR",
    );
  }

  if (response.status === 401 || response.status === 403) {
    throw new TPApiError(
      "TrainingPeaks session expired. Run `trainingpeaks-mcp login` again.",
      "AUTH_EXPIRED",
      response.status,
    );
  }
  if (!response.ok) {
    throw new TPApiError(`Token exchange failed with status ${response.status}`, "API_ERROR", response.status);
  }

  const data = (await response.json()) as { token?: { access_token?: string; expires_in?: number } };
  const accessToken = data.token?.access_token;
  if (!accessToken) {
    throw new TPApiError("Unexpected token response from TrainingPeaks.", "API_ERROR");
  }

  tokenCache = {
    accessToken,
    expiresAt: Date.now() + (data.token?.expires_in ?? 3600) * 1000,
  };
}

async function ensureAccessToken(): Promise<string> {
  if (!tokenIsValid()) {
    await exchangeCookieForToken();
  }
  return tokenCache!.accessToken;
}

async function request<T>(
  method: "GET" | "POST",
  path: string,
  options: { params?: Record<string, string>; body?: unknown; retryOn401?: boolean } = {},
): Promise<T> {
  const { params, body, retryOn401 = true } = options;
  const accessToken = await ensureAccessToken();

  const url = new URL(`${API_BASE}${path}`);
  if (params) {
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    throw new TPApiError(
      `Network error calling TrainingPeaks: ${err instanceof Error ? err.message : String(err)}`,
      "NETWORK_ERROR",
    );
  }

  if (response.status === 401 && retryOn401) {
    tokenCache = null;
    return request<T>(method, path, { ...options, retryOn401: false });
  }
  if (response.status === 401 || response.status === 403) {
    throw new TPApiError(
      "TrainingPeaks session expired or invalid. Run `trainingpeaks-mcp login` again.",
      "AUTH_EXPIRED",
      response.status,
    );
  }
  if (response.status === 404) {
    throw new TPApiError("Resource not found.", "NOT_FOUND", 404);
  }
  if (response.status === 429) {
    throw new TPApiError("Rate limited by TrainingPeaks. Try again shortly.", "RATE_LIMITED", 429);
  }
  if (response.status === 204) {
    return null as T;
  }
  if (!response.ok) {
    throw new TPApiError(`TrainingPeaks API error: ${response.status}`, "API_ERROR", response.status);
  }

  const text = await response.text();
  if (!text) return null as T;
  return JSON.parse(text) as T;
}

export function apiGet<T>(path: string, params?: Record<string, string>): Promise<T> {
  return request<T>("GET", path, { params });
}

export function apiPost<T>(path: string, body?: unknown): Promise<T> {
  return request<T>("POST", path, { body });
}

interface UserResponse {
  user: {
    personId: number;
    email?: string;
    firstName?: string;
    lastName?: string;
  };
}

export async function getAthleteId(): Promise<number> {
  if (cachedAthleteId !== null) return cachedAthleteId;
  const data = await apiGet<UserResponse>("/users/v3/user");
  const athleteId = data.user?.personId;
  if (!athleteId) {
    throw new TPApiError("Could not resolve athlete ID from TrainingPeaks profile.", "API_ERROR");
  }
  cachedAthleteId = athleteId;
  return athleteId;
}

export async function getUser(): Promise<UserResponse["user"]> {
  const data = await apiGet<UserResponse>("/users/v3/user");
  return data.user;
}
