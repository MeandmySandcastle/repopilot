import { z } from "zod";
import type { Message, ToolCall } from "@earendil-works/pi-ai";
import type { StructuredDraft, TicketPromptInput } from "./draft";

const file = z.object({
  path: z.string(),
  ref: z.string(),
  content: z.string(),
  truncated: z.boolean(),
});
const checks = z.object({
  check_runs: z.array(
    z.object({
      name: z.string(),
      conclusion: z.string().nullable(),
      summary: z.string().optional(),
      output: z.object({ summary: z.string().nullable().optional() }).optional(),
    }),
  ),
});
const envelope = z.object({
  ok: z.literal(true),
  repository: z.string(),
  tool: z.string(),
  untrusted_repository_data: z.literal(true),
  data: z.unknown(),
});

function quote(line: string) {
  const value = line.trim();
  if (
    !value ||
    value.length > 180 ||
    /[\x00-\x1f\x7f]|token|password|private.key|secret|api[_-]?key|https?:\/\/|@/i.test(value)
  )
    return "";
  return value;
}

// Deliberately narrow extractive demo. Never paste arbitrary file bodies into a comment.
function extract(path: string, content: string) {
  const lines = content.split(/\r?\n/).map((s) => s.trim());
  if (/\.(md|rst)$/i.test(path)) {
    const command = lines.find((l) =>
      /^(?:(?:npm|yarn|pnpm|bun) (?:ci|install|add)|(?:python -m )?pip install|uv (?:sync|pip install)|poetry install|go install|cargo install)(?: [\w./=-]+)*$/i.test(
        l,
      ),
    );
    return quote(command ?? "");
  }
  const candidates = lines.filter(
    (l) => l && l.length <= 180 && !l.startsWith("#") && !l.startsWith("//"),
  );
  // One literal setting can be quoted safely. Multi-line files require interpretation.
  if (candidates.length !== 1) return "";
  const line = candidates[0];
  const numeric =
    /^(?:(?:export|const|let|var|public|static|final|int) +)*\w+\s*=\s*-?\d+(?:\.\d+)?;?$/;
  const object = /^\{\s*"\w+"\s*:\s*-?\d+(?:\.\d+)?\s*\}$/;
  const field = /^[\w-]+:\s*[\w.-]+$/;
  return numeric.test(line) || object.test(line) || field.test(line) ? quote(line) : "";
}

export function groundedDraft(
  ticket: TicketPromptInput,
  calls: ToolCall[],
  messages: Message[],
): StructuredDraft {
  const evidence: StructuredDraft["evidence"] = [];
  const seen = new Set<string>();
  // Restrict the evidence window to this assistant tool round.
  const last = messages.map((m) => m.role).lastIndexOf("assistant");
  if (last >= 0)
    for (const result of messages.slice(last + 1)) {
      if (result.role !== "toolResult" || result.isError || seen.has(result.toolCallId)) continue;
      const call = calls.find((c) => c.id === result.toolCallId && c.name === result.toolName);
      if (!call) continue;
      seen.add(call.id);
      for (const block of result.content) {
        if (block.type !== "text") continue;
        let raw: unknown;
        try {
          raw = JSON.parse(block.text);
        } catch {
          continue;
        }
        const parsed = envelope.safeParse(raw);
        if (
          !parsed.success ||
          parsed.data.repository !== ticket.repository ||
          parsed.data.tool !== call.name
        )
          continue;
        if (call.name === "github_read_file") {
          const doc = file.safeParse(parsed.data.data);
          if (
            !doc.success ||
            doc.data.path !== call.arguments.path ||
            doc.data.ref !== (call.arguments.ref ?? "main") ||
            doc.data.truncated
          )
            continue;
          const finding = extract(doc.data.path, doc.data.content);
          if (finding)
            evidence.push({
              type: "repository",
              reference: ticket.repository + "/" + doc.data.path,
              finding,
            });
        } else if (call.name === "github_list_check_runs") {
          const runs = checks.safeParse(parsed.data.data);
          if (!runs.success) continue;
          for (const run of runs.data.check_runs) {
            if (run.conclusion !== "failure") continue;
            const name = quote(run.name),
              detail = quote(run.summary ?? run.output?.summary ?? "");
            if (!name || !detail) continue;
            evidence.push({
              type: "repository",
              reference: ticket.repository + ":checks/" + String(call.arguments.ref),
              finding: name + " — " + detail,
            });
          }
        }
      }
    }
  if (!evidence.length)
    return {
      summary: "The requested fact could not be verified.",
      evidence: [],
      unknowns: ["No sufficiently specific statement was found in the available read results."],
      next_steps: ["Check the requested file or CI run before publishing."],
      reply_draft:
        "UNVERIFIED — I could not verify the requested detail from the available repository evidence.",
    };
  const finding = evidence.map((e) => e.reference + " — " + e.finding).join("\n");
  return {
    summary: "Observed repository evidence for #" + ticket.subjectNumber,
    evidence,
    unknowns: ["The reported behavior has not been reproduced in an independent environment."],
    next_steps: ["Review the quoted evidence before proposing a change."],
    reply_draft: finding,
  };
}
