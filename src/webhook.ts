import { decideAdmission, type AdmissionDecision } from "./policy";

const encoder = new TextEncoder();
const SIGNATURE_PREFIX = "sha256=";

export const MAX_WEBHOOK_BODY_BYTES = 1024 * 1024;

export type GitHubWebhookPayload = {
  action?: string;
  repository?: { full_name?: string };
  sender?: { login?: string };
  issue?: { number?: number; title?: string; body?: string | null };
  comment?: { body?: string | null };
  check_run?: {
    id?: number;
    name?: string;
    conclusion?: string | null;
    output?: { title?: string | null; summary?: string | null };
  };
};

export type WebhookFacts = {
  repository: string;
  senderLogin: string;
  eventAction: string;
  subjectNumber: number | null;
  subjectTitle: string;
  body: string;
  decision: AdmissionDecision;
};

function hexToBytes(hex: string): Uint8Array | null {
  if (!/^[0-9a-f]{64}$/i.test(hex)) {
    return null;
  }

  const bytes = new Uint8Array(hex.length / 2);
  for (let index = 0; index < hex.length; index += 2) {
    bytes[index / 2] = Number.parseInt(hex.slice(index, index + 2), 16);
  }
  return bytes;
}

export async function verifyGitHubWebhookSignature(
  secret: string,
  rawBody: string,
  signatureHeader: string | null,
): Promise<boolean> {
  if (!secret || !signatureHeader?.startsWith(SIGNATURE_PREFIX)) {
    return false;
  }

  const suppliedSignature = hexToBytes(signatureHeader.slice(SIGNATURE_PREFIX.length));
  if (!suppliedSignature) {
    return false;
  }

  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );

  return crypto.subtle.verify(
    "HMAC",
    key,
    suppliedSignature as BufferSource,
    encoder.encode(rawBody),
  );
}

export function parseAllowedSenders(value: string | undefined): Set<string> {
  return new Set(
    (value ?? "")
      .split(",")
      .map((sender) => sender.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function extractWebhookFacts(
  payload: GitHubWebhookPayload,
  expectedRepository: string,
  eventName: string,
  allowedSenders: Set<string>,
  agentLogin: string,
): WebhookFacts {
  const repository = payload.repository?.full_name ?? "";
  const senderLogin = payload.sender?.login ?? "";
  const eventAction = payload.action ?? "unknown";
  const subjectNumber = payload.issue?.number ?? payload.check_run?.id ?? null;
  const subjectTitle = payload.issue?.title ?? payload.check_run?.name ?? "";
  const body = [
    payload.issue?.body,
    payload.comment?.body,
    payload.check_run?.output?.title,
    payload.check_run?.output?.summary,
  ]
    .filter((value): value is string => typeof value === "string")
    .join("\n");

  const escapedAgentLogin = agentLogin.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const addressedToAgent = new RegExp(`@${escapedAgentLogin}\\b`, "i").test(
    `${subjectTitle}\n${body}`,
  );
  const proactiveRuleMatched =
    eventName === "check_run" &&
    eventAction === "completed" &&
    payload.check_run?.conclusion !== "success";

  return {
    repository,
    senderLogin,
    eventAction,
    subjectNumber,
    subjectTitle,
    body,
    decision: decideAdmission({
      signatureValid: true,
      repositoryAllowed: repository.toLowerCase() === expectedRepository.toLowerCase(),
      senderAllowed: allowedSenders.has(senderLogin.toLowerCase()),
      addressedToAgent,
      proactiveRuleMatched,
      proactiveMode: proactiveRuleMatched ? "dry_run" : "off",
    }),
  };
}

