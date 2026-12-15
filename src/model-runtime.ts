import {
  fauxAssistantMessage,
  fauxProvider,
  fauxText,
  fauxThinking,
  fauxToolCall,
} from "@earendil-works/pi-ai";
import { createModels } from "@earendil-works/pi-ai/models";
import { zaiCodingCnProvider } from "@earendil-works/pi-ai/providers/zai-coding-cn";

import { buildTaskAwareToolPlan } from "./tool-plan";
import { groundedDraft } from "./evidence";
import type { TicketPromptInput } from "./draft";

export type ModelEnv = {
  MODEL_MODE?: string;
  GLM_API_KEY?: string;
  GLM_MODEL?: string;
};

export class RepositoryModelRuntime {
  readonly mode: "local-demo" | "glm";
  readonly faux = fauxProvider({
    provider: "repopilot-local-demo",
    models: [{ id: "structured-draft-v1", name: "RepoPilot local demo model" }],
    tokensPerSecond: 1000,
  });
  readonly glm = zaiCodingCnProvider();
  readonly model;

  constructor(private readonly env: ModelEnv) {
    this.mode = env.MODEL_MODE?.toLowerCase() === "glm" ? "glm" : "local-demo";
    if (this.mode === "glm") {
      const modelId = env.GLM_MODEL || "glm-5.3-flash";
      const model = this.glm.getModels().find((candidate) => candidate.id === modelId);
      if (!model) throw new Error(`unsupported_glm_model:${modelId}`);
      this.model = model;
    } else {
      this.model = this.faux.getModel();
    }
  }

  createModels() {
    const models = createModels({
      authContext: {
        env: async (name) => (name === "ZAI_CODING_CN_API_KEY" ? this.env.GLM_API_KEY : undefined),
        fileExists: async () => false,
      },
    });
    models.setProvider(this.faux.provider);
    models.setProvider(this.glm);
    return models;
  }

  queueLocalResponse(text: string): void {
    if (this.mode === "local-demo") {
      this.faux.appendResponses([fauxAssistantMessage(text)]);
    }
  }

  queueGroundedRun(ticket: TicketPromptInput): void {
    if (this.mode !== "local-demo") return;
    const toolCalls = buildTaskAwareToolPlan({
      ...ticket,
      issueNumber: ticket.subjectNumber ?? 1,
    }).map((call) => fauxToolCall(call.name, call.arguments));
    this.faux.appendResponses([
      fauxAssistantMessage(
        [fauxThinking("I need repository evidence before drafting a response."), ...toolCalls],
        { stopReason: "toolUse" },
      ),
      (context) =>
        fauxAssistantMessage([
          fauxText(JSON.stringify(groundedDraft(ticket, toolCalls, context.messages))),
        ]),
    ]);
  }
}
