import { DurableObject } from "cloudflare:workers";
import { createRegistry, Harness } from "@earendil-works/pi-durable";
import { PiHarness } from "agents/harness/pi";
import { Lifecycle } from "agents/lifecycle";

import { authorizeControlRequest, autoAnalyzeWebhooksEnabled } from "./control-auth";

import {
  buildAnalysisPrompt,
  buildTaskAwareDemoDraft,
  parseStructuredDraft,
  type TicketPromptInput,
} from "./draft";
import {
  createGitHubReadClient,
  createRepositoryTools,
  REPOSITORY_TOOL_MANIFEST,
} from "./github-tools";
import { RepositoryModelRuntime } from "./model-runtime";
import { decideAdmission, type AdmissionInput } from "./policy";
import {
  MemoryConflictError,
  RepositoryMemoryStore,
  type MemoryDecision,
} from "./repository-memory";
import {
  ActionConflictError,
  ActionStore,
  actionHash,
  type ApprovalDecision,
  type CommentAction,
  type DraftPrAction,
  type RepositoryAction,
} from "./action-store";
import {
  createGitHubCommentPublisher,
  GitHubPublishError,
  type GitHubPublishResult,
} from "./github-publisher";
import {
  createGitHubDraftPrPublisher,
  type GitHubDraftPrPublishResult,
  validateDraftPrAction,
} from "./github-draft-pr-publisher";
import { TicketStore } from "./ticket-store";
import { LangfuseOtlpExporter, TelemetryStore } from "./telemetry";
import { DEMO_HTML } from "./demo-page";
import {
  extractWebhookFacts,
  MAX_WEBHOOK_BODY_BYTES,
  parseAllowedSenders,
  type GitHubWebhookPayload,
  verifyGitHubWebhookSignature,
} from "./webhook";

export interface Env {
  REPOSITORY_AGENT: DurableObjectNamespace<RepositoryAgent>;
  WEBHOOK_SECRET?: string;
  ALLOWED_SENDERS?: string;
  AGENT_LOGIN?: string;
  MODEL_MODE?: string;
  GLM_API_KEY?: string;
  GLM_MODEL?: string;
  GITHUB_READ_MODE?: string;
  GITHUB_TOKEN?: string;
  GITHUB_WRITE_MODE?: string;
  GITHUB_WRITE_TOKEN?: string;
  GITHUB_WRITE_REPOSITORIES?: string;
  LANGFUSE_PUBLIC_KEY?: string;
  LANGFUSE_SECRET_KEY?: string;
  LANGFUSE_BASE_URL?: string;
  LANGFUSE_TIMEOUT_MS?: string;
  CONTROL_TOKEN?: string;
  AUTO_ANALYZE_WEBHOOKS?: string;
}

function json(value: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  headers.set("content-type", "application/json; charset=utf-8");
  return new Response(JSON.stringify(value), { ...init, headers });
}

async function handleGitHubWebhook(
  request: Request,
  env: Env,
  repositoryFromPath?: string,
): Promise<Response> {
  if (!env.WEBHOOK_SECRET) {
    return json({ error: "webhook_secret_not_configured" }, { status: 503 });
  }

  const rawBody = await request.text();
  if (new TextEncoder().encode(rawBody).byteLength > MAX_WEBHOOK_BODY_BYTES) {
    return json({ error: "webhook_body_too_large" }, { status: 413 });
  }

  const signatureValid = await verifyGitHubWebhookSignature(
    env.WEBHOOK_SECRET,
    rawBody,
    request.headers.get("x-hub-signature-256"),
  );
  if (!signatureValid) {
    return json({ error: "invalid_webhook_signature" }, { status: 401 });
  }

  const deliveryId = request.headers.get("x-github-delivery");
  const eventName = request.headers.get("x-github-event");
  if (!deliveryId || !eventName) {
    return json({ error: "missing_delivery_metadata" }, { status: 400 });
  }

  let payload: GitHubWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as GitHubWebhookPayload;
  } catch {
    return json({ error: "invalid_json" }, { status: 400 });
  }

  const repository = repositoryFromPath ?? payload.repository?.full_name;
  if (!repository || !/^[^/]+\/[^/]+$/.test(repository)) {
    return json({ error: "missing_repository" }, { status: 400 });
  }

  const id = env.REPOSITORY_AGENT.idFromName(repository.toLowerCase());
  const headers = new Headers(request.headers);
  headers.set("x-repopilot-signature-verified", "1");
  headers.set("x-repopilot-repository", repository);
  const internalRequest = new Request("http://repository-agent/webhooks/github", {
    method: "POST",
    headers,
    body: rawBody,
  });
  return env.REPOSITORY_AGENT.get(id).fetch(internalRequest);
}

export class RepositoryAgent extends DurableObject<Env> {
  private readonly store = new TicketStore(this.ctx.storage);
  private readonly actions = new ActionStore(this.ctx.storage);
  private readonly memory = new RepositoryMemoryStore(this.ctx.storage);
  private readonly telemetry = new TelemetryStore(this.ctx.storage);
  private readonly langfuse = new LangfuseOtlpExporter(this.env, this.telemetry);
  private readonly registry = createRegistry();
  private readonly modelRuntime = new RepositoryModelRuntime(this.env);
  private readonly github = createGitHubReadClient(this.env.GITHUB_READ_MODE, this.env.GITHUB_TOKEN);
  private readonly githubPublisher = createGitHubCommentPublisher(
    this.env.GITHUB_WRITE_MODE,
    this.env.GITHUB_WRITE_TOKEN,
    this.env.GITHUB_WRITE_REPOSITORIES,
  );
  private readonly githubDraftPrPublisher = createGitHubDraftPrPublisher(
    this.env.GITHUB_WRITE_MODE,
    this.env.GITHUB_WRITE_TOKEN,
    this.env.GITHUB_WRITE_REPOSITORIES,
  );
  private toolsRepository: string | undefined;
  readonly harness = new PiHarness({
    harness: ({ storage, context, onWake }) =>
      Harness.open(
        storage,
        { models: this.modelRuntime.createModels(), registry: this.registry, onWake },
        context,
      ),
    defaults: {
      model: this.modelRuntime.model,
      thinkingLevel: "low",
      maxTurns: 4,
    },
  });
  readonly lifecycle = Lifecycle.install(this).use(this.harness);

  onStart(): void {
    this.store.migrate();
    this.actions.migrate();
    this.memory.migrate();
    this.telemetry.migrate();
  }

  async onRequest(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "POST" && url.pathname === "/demo/run") {
      if (
        request.headers.get("x-repopilot-public-demo") !== "1" ||
        request.headers.get("x-repopilot-repository") !== "demo/repopilot" ||
        this.modelRuntime.mode !== "local-demo"
      ) {
        return json({ error: "public_demo_not_available" }, { status: 404 });
      }
      return this.runPublicDemo();
    }

    if (request.method === "POST" && url.pathname === "/admission/preview") {
      const input = (await request.json()) as AdmissionInput;
      return json(decideAdmission(input));
    }

    if (request.method === "POST" && url.pathname === "/webhooks/github") {
      if (request.headers.get("x-repopilot-signature-verified") !== "1") {
        return json({ error: "signature_not_verified" }, { status: 401 });
      }

      const deliveryId = request.headers.get("x-github-delivery");
      const eventName = request.headers.get("x-github-event");
      const expectedRepository = request.headers.get("x-repopilot-repository");
      if (!deliveryId || !eventName || !expectedRepository) {
        return json({ error: "missing_delivery_metadata" }, { status: 400 });
      }

      const payloadJson = await request.text();
      let payload: GitHubWebhookPayload;
      try {
        payload = JSON.parse(payloadJson) as GitHubWebhookPayload;
      } catch {
        return json({ error: "invalid_json" }, { status: 400 });
      }

      const facts = extractWebhookFacts(
        payload,
        expectedRepository,
        eventName,
        parseAllowedSenders(this.env.ALLOWED_SENDERS),
        this.env.AGENT_LOGIN ?? "repopilot",
      );
      const result = this.store.ingest({
        deliveryId,
        eventName,
        repository: expectedRepository,
        eventAction: facts.eventAction,
        senderLogin: facts.senderLogin,
        subjectNumber: facts.subjectNumber,
        subjectTitle: facts.subjectTitle,
        body: facts.body,
        payloadJson,
        decision: facts.decision,
      });

      const autoAnalysisScheduled =
        !result.deduplicated &&
        Boolean(result.ticketId) &&
        autoAnalyzeWebhooksEnabled(this.env.AUTO_ANALYZE_WEBHOOKS);
      if (autoAnalysisScheduled) {
        this.ctx.waitUntil(this.runWebhookAnalysis(String(result.ticketId)));
      }

      return json(
        {
          ...result,
          autoAnalysis: autoAnalysisScheduled ? "scheduled" : "disabled",
        },
        { status: result.deduplicated ? 200 : 202 },
      );
    }

    if (request.method === "GET" && url.pathname === "/tickets") {
      return json({ tickets: this.store.listTickets() });
    }

    if (request.method === "GET" && url.pathname === "/tools") {
      return json({
        repository: this.toolsRepository ?? null,
        access: "read-only",
        tools: REPOSITORY_TOOL_MANIFEST,
      });
    }

    if (request.method === "GET" && url.pathname === "/memory") {
      const repository = request.headers.get("x-repopilot-repository");
      if (!repository) return json({ error: "repository_scope_missing" }, { status: 400 });
      const status = url.searchParams.get("status");
      if (status && !["candidate", "confirmed", "rejected"].includes(status)) {
        return json({ error: "invalid_memory_status" }, { status: 400 });
      }
      return json({
        repository,
        memories: this.memory.list(
          repository,
          status as "candidate" | "confirmed" | "rejected" | undefined,
        ),
      });
    }

    const ticketMatch = url.pathname.match(/^\/tickets\/([^/]+)$/);
    if (request.method === "GET" && ticketMatch) {
      const ticket = this.store.getTicket(decodeURIComponent(ticketMatch[1]));
      return ticket ? json(ticket) : json({ error: "ticket_not_found" }, { status: 404 });
    }

    const analysisMatch = url.pathname.match(/^\/tickets\/([^/]+)\/analysis$/);
    if (analysisMatch && request.method === "POST") {
      return this.submitAnalysis(decodeURIComponent(analysisMatch[1]), url.searchParams.get("wait") === "true");
    }
    if (analysisMatch && request.method === "GET") {
      const timeoutValue = url.searchParams.get("timeout_ms");
      const parsedTimeout = timeoutValue === null ? undefined : Number(timeoutValue);
      if (parsedTimeout !== undefined && !Number.isFinite(parsedTimeout)) {
        return json({ error: "invalid_timeout_ms" }, { status: 400 });
      }
      const timeoutMs =
        parsedTimeout === undefined
          ? undefined
          : Math.max(100, Math.min(30_000, Math.floor(parsedTimeout)));
      return this.finishAnalysis(decodeURIComponent(analysisMatch[1]), undefined, timeoutMs);
    }

    const proposalMatch = url.pathname.match(/^\/tickets\/([^/]+)\/comment-proposal$/);
    if (proposalMatch && request.method === "POST") {
      return this.createCommentProposal(decodeURIComponent(proposalMatch[1]));
    }

    const draftPrProposalMatch = url.pathname.match(/^\/tickets\/([^/]+)\/draft-pr-proposal$/);
    if (draftPrProposalMatch && request.method === "POST") {
      return this.createDraftPrProposal(decodeURIComponent(draftPrProposalMatch[1]), request);
    }

    const memoryCandidateMatch = url.pathname.match(/^\/tickets\/([^/]+)\/memory-candidate$/);
    if (memoryCandidateMatch && request.method === "POST") {
      try {
        const result = this.memory.createCandidate(decodeURIComponent(memoryCandidateMatch[1]));
        return json(
          {
            ...result,
            meaning: "Candidate memory is quarantined until a human confirms it.",
          },
          { status: result.deduplicated ? 200 : 201 },
        );
      } catch (error) {
        return this.memoryError(error);
      }
    }

    const contextPreviewMatch = url.pathname.match(/^\/tickets\/([^/]+)\/context-preview$/);
    if (contextPreviewMatch && request.method === "GET") {
      const ticket = this.store.getTicket(decodeURIComponent(contextPreviewMatch[1]));
      if (!ticket) return json({ error: "ticket_not_found" }, { status: 404 });
      const input = this.toPromptInput(ticket);
      const context = this.memory.buildContext(input.repository);
      return json({ context, prompt: buildAnalysisPrompt(input, context.text) });
    }

    const retryMatch = url.pathname.match(/^\/tickets\/([^/]+)\/retry$/);
    if (retryMatch && request.method === "POST") {
      const ticketId = decodeURIComponent(retryMatch[1]);
      try {
        this.store.retryAnalysis(ticketId);
      } catch (error) {
        return json(
          {
            error: "retry_not_ready",
            reason: error instanceof Error ? error.message : "invalid_retry",
            ticket: this.store.getTicket(ticketId) ?? null,
          },
          { status: 409 },
        );
      }
      return this.submitAnalysis(ticketId, false);
    }

    const sessionMatch = url.pathname.match(/^\/tickets\/([^/]+)\/session$/);
    if (sessionMatch && request.method === "GET") {
      const ticketId = decodeURIComponent(sessionMatch[1]);
      const binding = this.store.getAnalysisBinding(ticketId);
      if (!binding) return json({ error: "ticket_not_found" }, { status: 404 });
      if (!binding.sessionId) return json({ error: "analysis_not_submitted" }, { status: 409 });
      const session = this.harness.session(binding.sessionId);
      const [messages, pending, busy] = await Promise.all([
        session.messages(),
        this.harness.pending({ session: binding.sessionId }),
        session.busy(),
      ]);
      return json({ sessionId: binding.sessionId, busy, pending, messageCount: messages.length, messages });
    }

    const telemetryMatch = url.pathname.match(/^\/tickets\/([^/]+)\/telemetry$/);
    if (telemetryMatch && request.method === "GET") {
      const ticketId = decodeURIComponent(telemetryMatch[1]);
      const telemetry = this.telemetry.getByTicket(ticketId);
      if (!telemetry) return json({ error: "telemetry_not_found" }, { status: 404 });
      return json({
        ...telemetry,
        ...(url.searchParams.get("include_otlp") === "true"
          ? { otlp: this.telemetry.toOtlp(String(telemetry.trace.trace_id)) }
          : {}),
      });
    }

    const eventsMatch = url.pathname.match(/^\/tickets\/([^/]+)\/events$/);
    if (eventsMatch && request.method === "GET") {
      const ticketId = decodeURIComponent(eventsMatch[1]);
      if (!this.store.getTicket(ticketId)) {
        return json({ error: "ticket_not_found" }, { status: 404 });
      }
      return json({ events: this.store.listEvents(ticketId) });
    }

    const approvalMatch = url.pathname.match(/^\/approvals\/([^/]+)$/);
    if (approvalMatch && request.method === "GET") {
      const approval = this.actions.getApproval(decodeURIComponent(approvalMatch[1]));
      return approval ? json(approval) : json({ error: "approval_not_found" }, { status: 404 });
    }
    const decisionMatch = url.pathname.match(/^\/approvals\/([^/]+)\/decision$/);
    if (decisionMatch && request.method === "POST") {
      return this.decideApproval(decodeURIComponent(decisionMatch[1]), request);
    }

    const memoryReviewMatch = url.pathname.match(/^\/memory\/([^/]+)\/review$/);
    if (memoryReviewMatch && request.method === "POST") {
      let body: { decision?: unknown; actor?: unknown };
      try {
        body = (await request.json()) as typeof body;
      } catch {
        return json({ error: "invalid_json" }, { status: 400 });
      }
      if (body.decision !== "confirm" && body.decision !== "reject") {
        return json({ error: "invalid_memory_decision" }, { status: 400 });
      }
      if (typeof body.actor !== "string" || !body.actor.trim()) {
        return json({ error: "actor_required" }, { status: 400 });
      }
      try {
        return json(
          this.memory.review(
            decodeURIComponent(memoryReviewMatch[1]),
            body.decision as MemoryDecision,
            body.actor.trim(),
          ),
        );
      } catch (error) {
        return this.memoryError(error);
      }
    }

    if (url.pathname === "/outbox" && request.method === "GET") {
      return json({ items: this.actions.listOutbox() });
    }
    if (url.pathname === "/outbox/dispatch" && request.method === "POST") {
      const nowValue = url.searchParams.get("now_ms");
      const leaseValue = url.searchParams.get("lease_ms");
      const nowMs = nowValue === null ? Date.now() : Number(nowValue);
      const leaseMs = leaseValue === null ? 5_000 : Number(leaseValue);
      if (!Number.isFinite(nowMs) || !Number.isFinite(leaseMs)) {
        return json({ error: "invalid_dispatch_time" }, { status: 400 });
      }
      return this.dispatchOutbox(
        url.searchParams.get("worker") ?? "worker-local",
        Math.floor(nowMs),
        Math.max(100, Math.min(60_000, Math.floor(leaseMs))),
        url.searchParams.get("simulate"),
      );
    }

    const outboxMatch = url.pathname.match(/^\/outbox\/([^/]+)$/);
    if (outboxMatch && request.method === "GET") {
      const outbox = this.actions.getOutbox(decodeURIComponent(outboxMatch[1]));
      return outbox ? json(outbox) : json({ error: "outbox_not_found" }, { status: 404 });
    }
    const deliverOutboxMatch = url.pathname.match(/^\/outbox\/([^/]+)\/deliver$/);
    if (deliverOutboxMatch && request.method === "POST") {
      return this.deliverOutbox(
        decodeURIComponent(deliverOutboxMatch[1]),
        url.searchParams.get("simulate") === "lost_response",
      );
    }

    const deliveryMatch = url.pathname.match(/^\/deliveries\/([^/]+)$/);
    if (request.method === "GET" && deliveryMatch) {
      const delivery = this.store.getDelivery(decodeURIComponent(deliveryMatch[1]));
      return delivery ? json(delivery) : json({ error: "delivery_not_found" }, { status: 404 });
    }

    return json({ error: "not_found" }, { status: 404 });
  }

  private async submitAnalysis(ticketId: string, waitForResult: boolean): Promise<Response> {
    const ticket = this.store.getTicket(ticketId);
    if (!ticket) return json({ error: "ticket_not_found" }, { status: 404 });

    const existing = this.store.getAnalysisBinding(ticketId)!;
    if (existing.state === "completed") {
      return json({
        receipt: existing.operationId
          ? { operationId: existing.operationId, session: existing.sessionId, accepted: false }
          : null,
        ticket: this.store.getTicket(ticketId),
        deduplicated: true,
      });
    }

    const input = this.toPromptInput(ticket);
    const repositoryContext = this.memory.buildContext(input.repository);
    this.ensureRepositoryTools(input.repository);
    const session = existing.sessionId
      ? this.harness.session(existing.sessionId)
      : await this.harness.sessions.create();
    const operationVersion = Math.max(1, existing.attemptCount);
    const operationId =
      existing.operationId ?? `ticket:${ticketId}:analysis:v${operationVersion}`;

    if (!existing.operationId) {
      this.modelRuntime.queueLocalToolRun(
        {
          issueNumber: input.subjectNumber ?? 1,
          subjectTitle: input.subjectTitle,
          body: input.body,
        },
        JSON.stringify(buildTaskAwareDemoDraft(input)),
      );
    }
    const binding = this.store.bindAnalysis(ticketId, session.id, operationId);
    const prompt = buildAnalysisPrompt(input, repositoryContext.text);
    const trace = this.telemetry.startAnalysis({
      ticketId,
      sessionId: session.id,
      operationId,
      repository: input.repository,
      model: this.modelRuntime.mode,
      promptCharacters: prompt.length,
      memoryIds: repositoryContext.includedMemoryIds,
    });
    let receipt;
    try {
      receipt = await session.submit(prompt, { operationId });
    } catch (error) {
      const reason = error instanceof Error ? error.message : "session_submit_failed";
      const failedTrace = this.telemetry.completeAnalysis(operationId, null, false, reason);
      if (failedTrace) await this.langfuse.export(String(failedTrace.trace_id));
      throw error;
    }

    if (waitForResult) {
      return this.finishAnalysis(ticketId, receipt);
    }
    return json(
      {
        receipt,
        ticket: this.store.getTicket(ticketId),
        modelMode: this.modelRuntime.mode,
        meaning: "accepted=true means the prompt is durable; it does not mean the model answered",
        binding,
        context: repositoryContext,
        telemetry: { traceId: trace.trace_id, exportStatus: trace.export_status },
      },
      { status: receipt.accepted ? 202 : 200 },
    );
  }

  private async runWebhookAnalysis(ticketId: string): Promise<void> {
    try {
      await this.submitAnalysis(ticketId, true);
    } catch (error) {
      const binding = this.store.getAnalysisBinding(ticketId);
      if (binding && !["completed", "failed", "blocked", "retry_wait"].includes(binding.state)) {
        this.store.failAnalysis(
          ticketId,
          error instanceof Error ? error.message : "automatic_analysis_failed",
        );
      }
    }
  }

  private async runPublicDemo(): Promise<Response> {
    const deliveryId = `demo-${crypto.randomUUID()}`;
    const ingestion = this.store.ingest({
      deliveryId,
      eventName: "issue_comment",
      repository: "demo/repopilot",
      eventAction: "created",
      senderLogin: "interviewer-demo",
      subjectNumber: 42,
      subjectTitle: "Windows CI cache path fails after checkout",
      body: "@repopilot investigate the Windows CI cache failure; Ubuntu succeeds.",
      payloadJson: JSON.stringify({ demo: true, deliveryId }),
      decision: { direction: "accept", reason: "authorized_public_demo" },
    });
    if (!ingestion.ticketId) {
      return json({ error: "demo_ticket_not_created" }, { status: 500 });
    }

    const analysisResponse = await this.submitAnalysis(ingestion.ticketId, true);
    const analysis = (await analysisResponse.json()) as Record<string, unknown>;
    if (!analysisResponse.ok) {
      return json({ error: "demo_analysis_failed", analysis }, { status: analysisResponse.status });
    }

    const proposalResponse = await this.createCommentProposal(ingestion.ticketId);
    const proposal = (await proposalResponse.json()) as {
      approval?: Record<string, unknown>;
      actionHash?: string;
      error?: string;
    };
    if (!proposalResponse.ok || !proposal.approval || !proposal.actionHash) {
      return json({ error: "demo_proposal_failed", proposal }, { status: proposalResponse.status });
    }

    const approvalId = String(proposal.approval.approval_id);
    const decisionResponse = await this.decideApproval(
      approvalId,
      new Request("http://repository-agent/demo/approval", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          decision: "approve",
          actor: "public-demo-reviewer",
          actionHash: proposal.actionHash,
        }),
      }),
    );
    const decision = (await decisionResponse.json()) as {
      outbox?: Record<string, unknown>;
      error?: string;
    };
    if (!decisionResponse.ok || !decision.outbox) {
      return json({ error: "demo_approval_failed", decision }, { status: decisionResponse.status });
    }

    const deliveryResponse = await this.deliverOutbox(String(decision.outbox.outbox_id), false);
    const delivery = (await deliveryResponse.json()) as Record<string, unknown>;
    if (!deliveryResponse.ok) {
      return json({ error: "demo_delivery_failed", delivery }, { status: deliveryResponse.status });
    }

    return json({
      mode: "local-demo",
      ingestion,
      ticket: this.store.getTicket(ingestion.ticketId),
      draft: analysis.draft,
      approval: decision,
      delivery,
      meaning:
        "The public demo executes the real durable workflow with deterministic fixtures; it does not call a live repository or claim model quality.",
    });
  }

  private async createCommentProposal(ticketId: string): Promise<Response> {
    const ticket = this.store.getTicket(ticketId);
    if (!ticket) return json({ error: "ticket_not_found" }, { status: 404 });
    if (ticket.state !== "completed" || typeof ticket.draft_json !== "string") {
      return json(
        {
          error: "analysis_not_completed",
          meaning: "An external action can only be proposed from a completed structured draft.",
        },
        { status: 409 },
      );
    }

    const draft = JSON.parse(ticket.draft_json) as { reply_draft?: unknown };
    if (typeof draft.reply_draft !== "string" || !draft.reply_draft.trim()) {
      return json({ error: "reply_draft_missing" }, { status: 422 });
    }
    if (typeof ticket.subject_number !== "number") {
      return json({ error: "issue_number_missing" }, { status: 422 });
    }

    const action: CommentAction = {
      type: "github.comment",
      repository: String(ticket.repository),
      issueNumber: ticket.subject_number,
      body: draft.reply_draft.trim(),
    };
    const hash = await actionHash(action);
    try {
      const result = this.actions.createCommentApproval(ticketId, action, hash);
      return json(
        {
          ...result,
          action,
          actionHash: hash,
          meaning: "The proposal is stored locally. No GitHub comment has been published.",
        },
        { status: result.deduplicated ? 200 : 201 },
      );
    } catch (error) {
      return this.actionError(error);
    }
  }

  private async decideApproval(approvalId: string, request: Request): Promise<Response> {
    let body: { decision?: unknown; actor?: unknown; actionHash?: unknown };
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return json({ error: "invalid_json" }, { status: 400 });
    }
    if (body.decision !== "approve" && body.decision !== "deny") {
      return json({ error: "invalid_decision" }, { status: 400 });
    }
    if (typeof body.actor !== "string" || !body.actor.trim()) {
      return json({ error: "actor_required" }, { status: 400 });
    }
    if (typeof body.actionHash !== "string" || !body.actionHash) {
      return json({ error: "action_hash_required" }, { status: 400 });
    }

    try {
      return json(
        this.actions.decideApproval(
          approvalId,
          body.decision as ApprovalDecision,
          body.actor.trim(),
          body.actionHash,
        ),
      );
    } catch (error) {
      return this.actionError(error);
    }
  }

  private async createDraftPrProposal(ticketId: string, request: Request): Promise<Response> {
    const ticket = this.store.getTicket(ticketId);
    if (!ticket) return json({ error: "ticket_not_found" }, { status: 404 });
    if (ticket.state !== "completed") {
      return json(
        {
          error: "analysis_not_completed",
          meaning: "A draft PR can only be proposed after structured analysis completes.",
        },
        { status: 409 },
      );
    }

    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return json({ error: "invalid_json" }, { status: 400 });
    }
    const required = ["base", "branch", "path", "content", "commitMessage", "title"] as const;
    if (required.some((key) => typeof body[key] !== "string")) {
      return json({ error: "draft_pr_fields_required", fields: required }, { status: 400 });
    }

    try {
      const action = validateDraftPrAction({
        type: "github.draft_pr",
        repository: String(ticket.repository),
        base: String(body.base),
        branch: String(body.branch),
        path: String(body.path),
        content: String(body.content),
        commitMessage: String(body.commitMessage),
        title: String(body.title),
        body: typeof body.body === "string" ? body.body : "",
      });
      const hash = await actionHash(action);
      const result = this.actions.createDraftPrApproval(ticketId, action, hash);
      return json(
        {
          ...result,
          action,
          actionHash: hash,
          meaning: "The single-file draft PR is stored for review. No branch or PR exists yet.",
        },
        { status: result.deduplicated ? 200 : 201 },
      );
    } catch (error) {
      return this.actionError(error);
    }
  }

  private async deliverOutbox(outboxId: string, simulateLostResponse: boolean): Promise<Response> {
    try {
      const outbox = this.actions.markDelivering(outboxId);
      const action = JSON.parse(String(outbox.payload_json)) as RepositoryAction;
      let published: GitHubPublishResult | GitHubDraftPrPublishResult;
      try {
        published = await this.publishAction(String(outbox.effect_key), action);
      } catch (error) {
        this.actions.markUncertain(
          outboxId,
          error instanceof Error ? error.message : "github_publish_failed",
        );
        throw error;
      }
      if (simulateLostResponse && Number(outbox.attempt_count) === 1) {
        const uncertain = this.actions.markUncertain(
          outboxId,
          "The remote write succeeded, but its response was lost.",
        );
        return json(
          {
            error: "remote_result_unknown",
            outbox: uncertain,
            remoteEffectCreated: true,
            meaning: "Retry with the same effect_key; do not create a new logical action.",
          },
          { status: 503 },
        );
      }

      const delivered = this.actions.markDelivered(outboxId, published.remote);
      const response: Record<string, unknown> = {
        outbox: delivered,
        publisher: published,
      };
      if (action.type === "github.comment" && !this.githubPublisher) {
        response.fixtureCommentCount = this.actions.countFixtureComments(String(outbox.effect_key));
      }
      return json(response);
    } catch (error) {
      return this.actionError(error);
    }
  }

  private async dispatchOutbox(
    workerId: string,
    nowMs: number,
    leaseMs: number,
    simulation: string | null,
  ): Promise<Response> {
    try {
      const claimed = this.actions.claimNext(workerId, nowMs, leaseMs);
      if (!claimed) {
        return json({ status: "idle", meaning: "No eligible Outbox item is available." });
      }
      const outboxId = String(claimed.outbox_id);
      const leaseToken = String(claimed.lease_token);
      if (simulation === "crash_after_claim") {
        return json(
          {
            error: "simulated_worker_crash",
            outbox: claimed,
            meaning: "The lease remains active; another worker may reclaim it only after expiry.",
          },
          { status: 503 },
        );
      }
      if (simulation === "transient_failure") {
        const failed = this.actions.markDispatchFailure(
          outboxId,
          leaseToken,
          "simulated_dependency_unavailable",
          nowMs,
        );
        return json(
          {
            error: "simulated_dependency_unavailable",
            outbox: failed,
            meaning:
              failed.status === "dead_letter"
                ? "Maximum attempts reached; manual inspection is required."
                : "The item is scheduled for a later retry.",
          },
          { status: 503 },
        );
      }

      const action = JSON.parse(String(claimed.payload_json)) as RepositoryAction;
      let published: GitHubPublishResult | GitHubDraftPrPublishResult;
      try {
        published = await this.publishAction(String(claimed.effect_key), action);
      } catch (error) {
        const reason = error instanceof Error ? error.message : "github_publish_failed";
        const retryable = error instanceof GitHubPublishError ? error.retryable : true;
        const failed = this.actions.markDispatchFailure(
          outboxId,
          leaseToken,
          reason,
          nowMs,
          !retryable,
        );
        return json(
          {
            error: error instanceof GitHubPublishError ? error.code : "github_publish_failed",
            retryable,
            outbox: failed,
          },
          { status: 503 },
        );
      }
      const delivered = this.actions.markDispatchDelivered(outboxId, leaseToken, published.remote);
      const response: Record<string, unknown> = {
        status: "delivered",
        outbox: delivered,
        publisher: published,
      };
      if (action.type === "github.comment" && !this.githubPublisher) {
        response.fixtureCommentCount = this.actions.countFixtureComments(String(claimed.effect_key));
      }
      return json(response);
    } catch (error) {
      return this.actionError(error);
    }
  }

  private async publishComment(
    effectKey: string,
    action: CommentAction,
  ): Promise<GitHubPublishResult> {
    if (this.githubPublisher) return this.githubPublisher.publish(effectKey, action);
    const fixture = this.actions.publishFixtureComment(effectKey, action);
    return {
      deduplicated: fixture.deduplicated,
      remote: {
        id: String(fixture.remote.remote_comment_id),
        html_url: `fixture://${String(fixture.remote.remote_comment_id)}`,
        repository: action.repository,
        issue_number: action.issueNumber,
      },
    };
  }

  private async publishAction(
    effectKey: string,
    action: RepositoryAction,
  ): Promise<GitHubPublishResult | GitHubDraftPrPublishResult> {
    if (action.type === "github.comment") return this.publishComment(effectKey, action);
    if (action.type === "github.draft_pr") {
      if (!this.githubDraftPrPublisher) {
        throw new GitHubPublishError(
          "draft_pr_http_required",
          "Draft PR actions are disabled in fixture write mode.",
        );
      }
      return this.githubDraftPrPublisher.publish(effectKey, action as DraftPrAction);
    }
    throw new GitHubPublishError("unsupported_action_type", "The Outbox action type is unsupported.");
  }

  private actionError(error: unknown): Response {
    if (error instanceof ActionConflictError) {
      return json(
        { error: error.code, reason: error.message },
        { status: error.code.endsWith("_not_found") ? 404 : 409 },
      );
    }
    if (error instanceof GitHubPublishError) {
      const validationError =
        error.code.startsWith("invalid_") ||
        error.code === "empty_comment" ||
        error.code === "draft_pr_fields_required";
      return json(
        { error: error.code, reason: error.message, retryable: error.retryable },
        {
          status:
            error.code === "repository_not_allowed" || error.code === "github_write_forbidden"
              ? 403
              : validationError
                ? 422
                : 502,
        },
      );
    }
    throw error;
  }

  private memoryError(error: unknown): Response {
    if (error instanceof MemoryConflictError) {
      return json(
        { error: error.code, reason: error.message },
        { status: error.code.endsWith("_not_found") ? 404 : 409 },
      );
    }
    throw error;
  }

  private async finishAnalysis(
    ticketId: string,
    submittedReceipt?: { operationId: string; session: string; accepted: boolean },
    timeoutMs?: number,
  ): Promise<Response> {
    const binding = this.store.getAnalysisBinding(ticketId);
    if (!binding) return json({ error: "ticket_not_found" }, { status: 404 });
    if (!binding.sessionId || !binding.operationId) {
      return json({ error: "analysis_not_submitted" }, { status: 409 });
    }
    if (binding.state === "completed" && binding.draftJson) {
      return json({
        result: { status: "done", operationId: binding.operationId, session: binding.sessionId },
        draft: JSON.parse(binding.draftJson),
        ticket: this.store.getTicket(ticketId),
        deduplicated: true,
      });
    }

    let result;
    try {
      result = await this.harness
        .session(binding.sessionId)
        .wait(binding.operationId, timeoutMs ? AbortSignal.timeout(timeoutMs) : undefined);
    } catch (error) {
      if (timeoutMs && error instanceof DOMException && error.name === "TimeoutError") {
        return json(
          {
            status: "pending",
            operationId: binding.operationId,
            ticket: this.store.getTicket(ticketId),
            meaning: "The HTTP wait timed out; the durable Agent operation is still running.",
          },
          { status: 202 },
        );
      }
      throw error;
    }
    if (result.status !== "done" || !result.text) {
      const failed = this.store.failAnalysis(ticketId, result.reason ?? "model_unanswered");
      const failedTrace = this.telemetry.completeAnalysis(
        binding.operationId,
        result,
        false,
        result.reason ?? "model_unanswered",
      );
      const telemetryExport = failedTrace
        ? await this.langfuse.export(String(failedTrace.trace_id))
        : null;
      const status = failed.state === "retry_wait" ? 503 : failed.state === "blocked" ? 409 : 422;
      return json({ receipt: submittedReceipt, result, ticket: failed, telemetry: telemetryExport }, { status });
    }

    try {
      const draft = parseStructuredDraft(result.text);
      this.store.completeAnalysis(ticketId, JSON.stringify(draft));
      const completedTrace = this.telemetry.completeAnalysis(binding.operationId, draft, true);
      let telemetryExport: Record<string, SqlStorageValue> | null = null;
      if (completedTrace) {
        const traceIdValue = String(completedTrace.trace_id);
        this.telemetry.addScore(traceIdValue, "schema_valid", 1, "DraftSchema accepted the output.");
        this.telemetry.addScore(
          traceIdValue,
          "evidence_present",
          draft.evidence.length > 0 ? 1 : 0,
          "Deterministic proxy; it does not prove that evidence is factually correct.",
        );
        telemetryExport = await this.langfuse.export(traceIdValue);
      }
      const messages = await this.harness.session(binding.sessionId).messages();
      return json({
        receipt: submittedReceipt,
        result,
        draft,
        ticket: this.store.getTicket(ticketId),
        session: { id: binding.sessionId, messageCount: messages.length },
        modelMode: this.modelRuntime.mode,
        telemetry: telemetryExport,
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : "invalid_structured_draft";
      const failed = this.store.failAnalysis(ticketId, reason);
      const failedTrace = this.telemetry.completeAnalysis(binding.operationId, result, false, reason);
      const telemetryExport = failedTrace
        ? await this.langfuse.export(String(failedTrace.trace_id))
        : null;
      return json(
        { error: "invalid_structured_draft", reason, result, ticket: failed, telemetry: telemetryExport },
        { status: 502 },
      );
    }
  }

  private toPromptInput(ticket: Record<string, SqlStorageValue>): TicketPromptInput {
    return {
      repository: String(ticket.repository),
      eventName: String(ticket.event_name),
      eventAction: String(ticket.event_action),
      subjectNumber: typeof ticket.subject_number === "number" ? ticket.subject_number : null,
      subjectTitle: String(ticket.subject_title),
      body: String(ticket.body),
    };
  }

  private ensureRepositoryTools(repository: string): void {
    if (this.toolsRepository === repository) return;
    if (this.toolsRepository && this.toolsRepository !== repository) {
      throw new Error("repository_scope_mismatch");
    }
    this.registry.install(createRepositoryTools(repository, this.github));
    this.toolsRepository = repository;
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "GET" && (url.pathname === "/" || url.pathname === "/demo")) {
      return new Response(DEMO_HTML, {
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "public, max-age=300",
          "x-content-type-options": "nosniff",
          "content-security-policy":
            "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; img-src 'self'; base-uri 'none'; frame-ancestors 'none'",
        },
      });
    }

    if (request.method === "POST" && url.pathname === "/demo/api/run") {
      const id = env.REPOSITORY_AGENT.idFromName("demo/repopilot");
      return env.REPOSITORY_AGENT.get(id).fetch(
        new Request("http://repository-agent/demo/run", {
          method: "POST",
          headers: {
            "x-repopilot-public-demo": "1",
            "x-repopilot-repository": "demo/repopilot",
          },
        }),
      );
    }

    if (request.method === "GET" && url.pathname === "/health") {
      return json({ status: "ok" });
    }

    if (request.method === "POST" && url.pathname === "/webhooks/github") {
      return handleGitHubWebhook(request, env);
    }

    const match = url.pathname.match(/^\/v1\/repositories\/([^/]+)\/([^/]+)(\/.*)$/);
    if (match) {
      const repository = `${decodeURIComponent(match[1])}/${decodeURIComponent(match[2])}`;
      if (request.method === "POST" && match[3] === "/webhooks/github") {
        return handleGitHubWebhook(request, env, repository);
      }
      const authorization = await authorizeControlRequest(request, env.CONTROL_TOKEN);
      if (!authorization.authorized) {
        return json({ error: authorization.error }, { status: authorization.status });
      }
      const id = env.REPOSITORY_AGENT.idFromName(repository.toLowerCase());
      const forwardedUrl = new URL(request.url);
      forwardedUrl.pathname = match[3];
      const headers = new Headers(request.headers);
      headers.set("x-repopilot-repository", repository);
      const forwardedRequest = new Request(forwardedUrl, {
        method: request.method,
        headers,
        body: request.body,
        redirect: request.redirect,
      });
      return env.REPOSITORY_AGENT.get(id).fetch(forwardedRequest);
    }

    return json({ error: "not_found" }, { status: 404 });
  },
} satisfies ExportedHandler<Env>;

