import { fauxAssistantMessage, fauxToolCall, type Message } from "@earendil-works/pi-ai";
import { groundedDraft } from "./evidence";

export function demoEvidence() {
  const repository = "demo/repopilot";
  const ticket = {
    repository, subjectNumber: 42, eventName: "issues", eventAction: "opened",
    subjectTitle: "Setup", body: "Quote the install command in README.md.",
  };
  const path = "README.md";
  const ref = "main";
  const call = fauxToolCall("github_read_file", { path, ref });
  const request = fauxAssistantMessage([call], { stopReason: "toolUse" });
  return [
    { input: "npm ci", missing: false, truncated: false },
    { input: "404 · README.md", missing: true, truncated: false },
    { input: "npm ci … (truncated)", missing: false, truncated: true },
  ].map(({ input, missing, truncated }) => {
    const result: Message = {
      role: "toolResult", toolCallId: call.id, toolName: call.name,
      isError: missing, timestamp: 1,
      content: [{ type: "text", text: JSON.stringify({
        ok: !missing, repository, tool: call.name, untrusted_repository_data: true,
        data: missing ? null : { path, ref, content: "npm ci", truncated },
      }) }],
    };
    return { input, draft: groundedDraft(ticket, [call], [request, result]) };
  });
}
