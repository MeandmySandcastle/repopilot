import {
  ActionConflictError,
  ActionStore,
  OUTBOX_LEASE_MS,
  actionHash,
  type RepositoryAction,
} from "./action-store";
import { GitHubPublishError, type GitHubPublishResult } from "./github-publisher";
import type { GitHubDraftPrPublishResult } from "./github-draft-pr-publisher";

type Publish = (
  effectKey: string,
  action: RepositoryAction,
  beforeWrite: () => void,
) => Promise<GitHubPublishResult | GitHubDraftPrPublishResult>;

export type DeliveryOptions = {
  id?: string;
  worker: string;
  clock?: () => number;
  leaseMs?: number;
  transport?: "fixture" | "github";
  simulation?: string | null;
};

type DeliveryResponse = { status: number; body: Record<string, unknown> };

function parseAction(payload: string): RepositoryAction {
  try {
    const action = JSON.parse(payload);
    if (action?.type === "github.comment" || action?.type === "github.draft_pr") return action;
  } catch {
    // Never persist parse errors containing the proposed body.
  }
  throw new ActionConflictError("invalid_payload", "Invalid outbox record.");
}

// No await between selecting an eligible item and committing its lease.
// Both direct retries and the queue dispatcher use the same ownership rules.
export async function deliver(
  store: ActionStore,
  publish: Publish,
  { id, worker, clock = Date.now, leaseMs = OUTBOX_LEASE_MS, simulation, transport }: DeliveryOptions,
): Promise<DeliveryResponse> {
  const row = store.claimNext(worker, clock(), leaseMs, id, transport);
  if (!row) {
    if (id === undefined) return { status: 200, body: { status: "idle" } };
    const current = store.getOutbox(id);
    if (!current) throw new ActionConflictError("outbox_not_found", "Outbox item does not exist.");
    if (current.status === "delivered" && current.remote_result_json) {
      return {
        status: 200,
        body: {
          status: "delivered",
          outbox: current,
          replayed: true,
          publisher: { deduplicated: true, remote: JSON.parse(String(current.remote_result_json)) },
        },
      };
    }
    return {
      status: 409,
      body: {
        error: "outbox_not_eligible",
        status: current.status,
        nextAttemptAt: current.next_attempt_at,
      },
    };
  }

  const outboxId = String(row.outbox_id);
  const token = String(row.lease_token);
  if (simulation === "crash_after_claim") {
    return { status: 503, body: { error: "simulated_worker_crash", outbox: row } };
  }

  let result: Awaited<ReturnType<Publish>>;
  try {
    const action = parseAction(String(row.payload_json));
    const digest = await actionHash(action);
    const beforeWrite = () => store.assertPublishable(row, digest, action.type, clock());
    beforeWrite();
    if (simulation === "transient_failure") {
      throw new GitHubPublishError("simulated_dependency_unavailable", "Fixture failure", true);
    }
    result = await publish(String(row.effect_key), action, beforeWrite);
  } catch (error) {
    if (error instanceof ActionConflictError && error.code === "lease_lost") throw error;
    const conflict = error instanceof ActionConflictError;
    const external = error instanceof GitHubPublishError;
    const code = conflict || external ? error.code : "github_publish_failed";
    const permanent = conflict || (external && !error.retryable);
    const failed = store.markDispatchFailure(outboxId, token, code, clock(), permanent, !permanent);
    const status = conflict
      ? 409
      : !permanent
        ? 503
        : ["repository_not_allowed", "github_write_forbidden"].includes(code)
          ? 403
          : 502;
    return {
      status,
      body: { error: code, retryable: failed.status !== "dead_letter", outbox: failed },
    };
  }

  if (simulation === "lost_response" && row.attempt_count === 1) {
    const failed = store.markDispatchFailure(
      outboxId,
      token,
      "remote_result_unknown",
      clock(),
      false,
      true,
    );
    return {
      status: 503,
      body: { error: "remote_result_unknown", outbox: failed, remoteEffectCreated: true },
    };
  }
  // Keep local commit errors outside the publisher catch. A failed commit does
  // not imply a failed remote write. The next owner must reconcile first.
  const outbox = store.markDispatchDelivered(outboxId, token, result.remote, clock());
  return { status: 200, body: { status: "delivered", outbox, publisher: result } };
}
