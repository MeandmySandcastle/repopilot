const encoder = new TextEncoder();

async function digest(value: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
}

async function constantTimeTokenEqual(actual: string, expected: string): Promise<boolean> {
  const [actualDigest, expectedDigest] = await Promise.all([digest(actual), digest(expected)]);
  let difference = 0;
  for (let index = 0; index < expectedDigest.length; index += 1) {
    difference |= actualDigest[index] ^ expectedDigest[index];
  }
  return difference === 0;
}

export type ControlAuthorization =
  | { authorized: true }
  | { authorized: false; error: "control_token_not_configured" | "control_token_invalid"; status: 401 | 503 };

export async function authorizeControlRequest(
  request: Request,
  configuredToken: string | undefined,
): Promise<ControlAuthorization> {
  if (!configuredToken?.trim()) {
    return { authorized: false, error: "control_token_not_configured", status: 503 };
  }
  const authorization = request.headers.get("authorization") ?? "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match || !(await constantTimeTokenEqual(match[1], configuredToken))) {
    return { authorized: false, error: "control_token_invalid", status: 401 };
  }
  return { authorized: true };
}

export function autoAnalyzeWebhooksEnabled(value: string | undefined): boolean {
  return ["1", "true", "yes", "on"].includes(value?.trim().toLowerCase() ?? "");
}
