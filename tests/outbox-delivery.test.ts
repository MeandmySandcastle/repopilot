import { afterEach, describe, expect, it, vi } from "vitest";
import { actionHash, type RepositoryAction } from "../src/action-store";
import { HttpGitHubCommentPublisher, GitHubPublishError } from "../src/github-publisher";
import { deliver, type DeliveryOptions } from "../src/outbox-delivery";
import { fixture } from "./sqlite-fixture";

function commentAdapter(github: HttpGitHubCommentPublisher) {
  return (key: string, action: RepositoryAction, beforeWrite: () => void) => {
    if (action.type !== "github.comment") throw new Error("Expected a comment");
    return github.publish(key, action, beforeWrite);
  };
}

const cleanups: (() => void)[] = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

async function scenario() {
  const f = fixture();
  cleanups.push(() => f.db.close());
  const id = await f.approve();
  let now = 1_800_000_000_000;
  const clock = () => now;
  const advance = (ms: number) => {
    now += ms;
  };
  const remote = {
    id: 77,
    html_url: "https://github.com/org/repo/issues/1#issuecomment-77",
    repository: "org/repo",
    issue_number: 1,
  };
  const publish = vi.fn(async () => ({ deduplicated: false, remote }));
  const direct = { id, worker: "manual", clock, leaseMs: 500 };
  const queue = { worker: "queue", clock, leaseMs: 500 };
  const run = (options: DeliveryOptions = direct) => deliver(f.store, publish, options);
  const current = () => f.store.getOutbox(id)!;
  return { ...f, id, advance, remote, direct, queue, run, current, publish, clock };
}

describe("shared SQLite outbox delivery", () => {
  it("commits approval and outbox atomically when enqueue fails", async () => {
    const { db, store, comment } = await scenario();
    const proposal = { ...comment, body: "Second" };
    const hash = await actionHash(proposal);
    const id = String(store.createCommentApproval("t", proposal, hash).approval.approval_id);
    db.exec(
      "CREATE TRIGGER fail BEFORE INSERT ON outbox BEGIN SELECT RAISE(ABORT,'abort enqueue'); END",
    );
    expect(() => store.decideApproval(id, "approve", "reviewer", hash)).toThrow();
    expect(store.getApproval(id)?.status).toBe("pending");
    expect(store.getOutboxByApproval(id)).toBeUndefined();
  });

  it.each(["direct", "queue"])("admits one of 32 overlapping attempts, %s first", async (first) => {
    const { store, direct, queue, current, remote } = await scenario();
    const http = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) =>
      init?.method === "POST" ? Response.json(remote, { status: 201 }) : Response.json([]),
    );
    const publisher = new HttpGitHubCommentPublisher("fixture", ["org/repo"], http);
    const order = first === "direct" ? [direct, queue] : [queue, direct];
    const calls = Array.from({ length: 32 }, (_, i) =>
      deliver(store, commentAdapter(publisher), order[i % 2]),
    );
    const results = await Promise.all(calls);
    expect(results.filter((r) => r.body.status === "delivered")).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(first === "direct" ? 15 : 16);
    expect(results.filter((r) => r.body.status === "idle")).toHaveLength(
      first === "direct" ? 16 : 15,
    );
    expect(current()).toMatchObject({ status: "delivered", attempt_count: 1 });
    expect(http.mock.calls.map((c) => c[1]?.method)).toEqual(["GET", "POST"]);
    const replay = await Promise.all(
      Array.from({ length: 10 }, () => deliver(store, commentAdapter(publisher), direct)),
    );
    expect(replay.every((r) => r.body.replayed)).toBe(true);
    expect(replay[0].body.publisher).toMatchObject({ deduplicated: true, remote: { id: 77 } });
    expect(http).toHaveBeenCalledTimes(2);
    expect(current().attempt_count).toBe(1);
  });

  it("targets exactly the requested action even with a backlog", async () => {
    const { approve, comment, run, direct, current, store } = await scenario();
    const second = await approve({ ...comment, issueNumber: 2 });
    await run({ ...direct, id: second });
    expect(current().status).toBe("pending");
    expect(store.getOutbox(second)?.status).toBe("delivered");
    await expect(run({ ...direct, id: "missing" })).rejects.toMatchObject({
      code: "outbox_not_found",
    });
  });

  it.each([
    "UPDATE outbox SET payload_json = json_set(payload_json, '$.body', 'changed')",
    "UPDATE outbox SET payload_json = '{'",
    "UPDATE outbox SET effect_key = 'unrelated'",
    "UPDATE outbox SET action_type = 'github.draft_pr'",
    "UPDATE approvals SET status = 'denied'",
    "UPDATE approvals SET action_payload_json = '{}'",
    "UPDATE approvals SET action_hash = 'altered'",
    "UPDATE outbox SET payload_json=json_set(payload_json, '$.issueNumber', 3); UPDATE approvals SET action_payload_json=(SELECT payload_json FROM outbox)",
  ])("quarantines invalid delivery before network access %#", async (change) => {
    const { run, db, publish, current, queue } = await scenario();
    db.exec(change);
    expect((await run()).status).toBe(409);
    expect(current().status).toBe("dead_letter");
    expect((await run(queue)).body.status).toBe("idle");
    expect((await run()).status).toBe(409);
    expect(publish).not.toHaveBeenCalled();
  });

  it("reconciles after the remote accepted a POST but the response was lost", async () => {
    const { store, remote, advance, direct, current, queue } = await scenario();
    const comments: unknown[] = [];
    const http = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "GET") return Response.json(comments);
      comments.push({ ...remote, ...JSON.parse(String(init?.body)) });
      throw new Error("simulated disconnect after commit");
    });
    const github = new HttpGitHubCommentPublisher("fixture", ["org/repo"], http);
    const send = commentAdapter(github);
    expect((await deliver(store, send, direct)).status).toBe(503);
    expect(current().status).toBe("uncertain");
    advance(249);
    expect((await deliver(store, send, direct)).status).toBe(409);
    advance(1);
    const recovered = await deliver(store, send, queue);
    expect(recovered.body.publisher).toMatchObject({ deduplicated: true, remote: { id: 77 } });
    expect(current()).toMatchObject({ status: "delivered", attempt_count: 2 });
    expect(http.mock.calls.map((c) => c[1]?.method)).toEqual(["GET", "POST", "GET"]);
    expect(comments).toHaveLength(1);
  });

  it("checks authority again after comment lookup", async () => {
    const { db, store, direct, current } = await scenario();
    const http = vi.fn(async () => {
      db.exec("UPDATE approvals SET status='denied'");
      return Response.json([]);
    });
    const github = new HttpGitHubCommentPublisher("fixture", ["org/repo"], http);
    expect((await deliver(store, commentAdapter(github), direct)).status).toBe(409);
    expect(http).toHaveBeenCalledTimes(1);
    expect(current().status).toBe("dead_letter");
  });

  it("stops a late publisher before POST and rejects stale completion and failure", async () => {
    const { store, direct, current, advance, run, queue, remote, id } = await scenario();
    let token = "";
    const http = vi.fn(async () => {
      token = String(current().lease_token);
      advance(500);
      await run(queue);
      return Response.json([]);
    });
    const github = new HttpGitHubCommentPublisher("fixture", ["org/repo"], http);
    await expect(deliver(store, commentAdapter(github), direct)).rejects.toMatchObject({
      code: "lease_lost",
    });
    expect(http).toHaveBeenCalledTimes(1);
    expect(() => store.markDispatchDelivered(id, token, remote)).toThrow(/lease/);
    expect(() => store.markDispatchFailure(id, token, "late")).toThrow(/lease/);
    expect(current()).toMatchObject({ status: "delivered", attempt_count: 2 });
  });

  it("stops on lease expiry even when another worker has not yet claimed", async () => {
    const { store, direct, advance, run, queue } = await scenario();
    await expect(
      deliver(
        store,
        async (_key, _action, guard) => {
          advance(500);
          guard();
          throw new Error("should not publish");
        },
        direct,
      ),
    ).rejects.toMatchObject({ code: "lease_lost" });
    expect((await run(queue)).body.status).toBe("delivered");
  });

  it("moves the last expired lease to dead letter on the next poll", async () => {
    const { run, queue, current, advance, publish } = await scenario();
    for (let i = 1; i <= 3; i++) {
      await run({ ...queue, simulation: "crash_after_claim" });
      expect((await run()).status).toBe(409);
      expect(current().attempt_count).toBe(i);
      advance(500);
    }
    expect((await run(queue)).body.status).toBe("idle");
    expect(current()).toMatchObject({ status: "dead_letter", lease_token: null, attempt_count: 3 });
    expect(publish).not.toHaveBeenCalled();
  });

  it("does not retry permanent GitHub rejections", async () => {
    const { run, publish, current } = await scenario();
    publish.mockRejectedValueOnce(new GitHubPublishError("github_write_forbidden", "forbidden"));
    expect((await run()).status).toBe(403);
    expect(current().status).toBe("dead_letter");
    expect((await run()).status).toBe(409);
    expect(publish).toHaveBeenCalledTimes(1);
  });

  it("isolates interrupted legacy deliveries", async () => {
    const { db, store, run, current } = await scenario();
    db.exec("UPDATE outbox SET status='delivering'");
    store.migrate();
    store.migrate();
    expect((await run()).status).toBe(409);
    expect(current().last_error).toBe("legacy_delivery_check_remote");
  });
});

describe("retry budget across entry points", () => {
  it("respects 250 ms and 500 ms delays and stops after three attempts", async () => {
    const { run, advance, direct, queue, publish, current } = await scenario();
    publish.mockRejectedValue(new GitHubPublishError("unavailable", "unavailable", true));
    await run(queue);
    advance(249);
    expect((await run(direct)).status).toBe(409);
    advance(1);
    await run(direct);
    advance(499);
    expect((await run(queue)).body.status).toBe("idle");
    advance(1);
    expect((await run(queue)).body.retryable).toBe(false);
    advance(60000);
    expect((await run()).status).toBe(409);
    expect(current()).toMatchObject({ status: "dead_letter", attempt_count: 3 });
    expect(publish).toHaveBeenCalledTimes(3);
  });
});
