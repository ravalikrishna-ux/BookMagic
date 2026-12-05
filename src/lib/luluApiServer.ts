const PROD_BASE = "https://api.lulu.com";
const SANDBOX_BASE = "https://api.sandbox.lulu.com";

interface CachedToken {
  accessToken: string;
  expiresAt: number;
  baseUrl: string;
}

let cachedToken: CachedToken | null = null;

export function getLuluEnvStatus() {
  const clientKey = process.env.LULU_CLIENT_KEY?.trim() || "";
  const clientSecret = process.env.LULU_CLIENT_SECRET?.trim() || "";
  const useSandbox =
    process.env.LULU_USE_SANDBOX !== "false" &&
    process.env.LULU_USE_SANDBOX !== "0";

  return {
    configured: Boolean(clientKey && clientSecret),
    sandbox: useSandbox,
    baseUrl: useSandbox ? SANDBOX_BASE : PROD_BASE,
    clientKey,
    clientSecret,
  };
}

export async function getLuluAccessToken(): Promise<{
  token: string;
  baseUrl: string;
  sandbox: boolean;
}> {
  const env = getLuluEnvStatus();
  if (!env.configured) {
    throw new Error(
      "Lulu Print API credentials are not configured (LULU_CLIENT_KEY / LULU_CLIENT_SECRET)."
    );
  }

  const now = Date.now();
  if (
    cachedToken &&
    cachedToken.baseUrl === env.baseUrl &&
    cachedToken.expiresAt > now + 30_000
  ) {
    return {
      token: cachedToken.accessToken,
      baseUrl: env.baseUrl,
      sandbox: env.sandbox,
    };
  }

  const authUrl = `${env.baseUrl}/auth/realms/glasstree/protocol/openid-connect/token`;
  const basicAuth = Buffer.from(`${env.clientKey}:${env.clientSecret}`).toString(
    "base64"
  );

  const res = await fetch(authUrl, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basicAuth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(
      `Lulu OAuth token request failed (${res.status}): ${errText.slice(0, 200)}`
    );
  }

  const data = (await res.json()) as {
    access_token: string;
    expires_in?: number;
  };

  cachedToken = {
    accessToken: data.access_token,
    expiresAt: now + (data.expires_in || 300) * 1000,
    baseUrl: env.baseUrl,
  };

  return {
    token: data.access_token,
    baseUrl: env.baseUrl,
    sandbox: env.sandbox,
  };
}

export async function luluApiFetch<T>(
  path: string,
  init: RequestInit = {}
): Promise<{ data: T; sandbox: boolean }> {
  const { token, baseUrl, sandbox } = await getLuluAccessToken();

  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });

  const text = await res.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = { detail: text };
  }

  if (!res.ok) {
    const detail =
      typeof parsed === "object" && parsed !== null
        ? JSON.stringify(parsed).slice(0, 300)
        : text.slice(0, 300);
    throw new Error(`Lulu API ${path} failed (${res.status}): ${detail}`);
  }

  return { data: parsed as T, sandbox };
}
