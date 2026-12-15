import { describe, expect, it, vi } from "vitest";

import type { CommentAction } from "../src/action-store";
import {
  GitHubPublishError,
  HttpGitHubCommentPublisher,
  parseWriteRepositories,
} from "../src/github-publisher";

const action: CommentAction = {
  type: "github.comment",
  repository: "yhl0211/repopilot-sandbox",
  issueNumber: 1,
  body: "Approved staging comment.",
};

describe("GitHub comment publisher", () => {
  it("rejects repositories outside the explicit allowlist before network access", async () => {
    const fetchFn = vi.fn<typeof fetch>();
    const publisher = new HttpGitHubCommentPublisher(
      "test-token",
      ["yhl0211/repopilot-sandbox"],
      fetchFn,
    );

    await expect(
      publisher.publish("github.comment:approval:hash", {
        ...action,
        repository: "someone/production",
      }),
    ).rejects.toMatchObject({ code: "repository_not_allowed" });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("reconciles an existing effect marker instead of posting a duplicate", async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValueOnce(
      Response.json([
        {
          id: 91,
          html_url: "https://github.com/yhl0211/repopilot-sandbox/issues/1#issuecomment-91",
          body: "Already delivered.\n\n<!-- repopilot-effect:github.comment:approval:hash -->",
        },
      ]),
    );
    const publisher = new HttpGitHubCommentPublisher(
      "test-token",
      ["yhl0211/repopilot-sandbox"],
      fetchFn,
    );

    const result = await publisher.publish("github.comment:approval:hash", action);

    expect(result.deduplicated).toBe(true);
    expect(result.remote.id).toBe(91);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(fetchFn.mock.calls[0]?.[1]?.method).toBe("GET");
  });

  it("posts the approved body with a hidden idempotency marker", async () => {
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(
        Response.json(
          {
            id: 92,
            html_url: "https://github.com/yhl0211/repopilot-sandbox/issues/1#issuecomment-92",
          },
          { status: 201 },
        ),
      );
    const publisher = new HttpGitHubCommentPublisher(
      "test-token",
      ["yhl0211/repopilot-sandbox"],
      fetchFn,
    );

    const result = await publisher.publish("github.comment:approval:hash", action);

    expect(result.deduplicated).toBe(false);
    const post = fetchFn.mock.calls[1];
    expect(post?.[1]?.method).toBe("POST");
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({
      body: "Approved staging comment.\n\n<!-- repopilot-effect:github.comment:approval:hash -->",
    });
  });

  it("classifies transport failures as retryable", async () => {
    const publisher = new HttpGitHubCommentPublisher(
      "test-token",
      ["yhl0211/repopilot-sandbox"],
      vi.fn<typeof fetch>().mockRejectedValue(new Error("connection reset")),
    );

    const promise = publisher.publish("github.comment:approval:hash", action);
    await expect(promise).rejects.toBeInstanceOf(GitHubPublishError);
    await expect(promise).rejects.toMatchObject({
      code: "github_write_network_error",
      retryable: true,
    });
  });

  it("invokes the default runtime fetch with the Cloudflare global receiver", async () => {
    const runtimeFetch = vi.fn(function (
      this: unknown,
      _input: RequestInfo | URL,
      init?: RequestInit,
    ): Promise<Response> {
      if (this !== globalThis) {
        return Promise.reject(new TypeError("Illegal invocation"));
      }
      return Promise.resolve(
        init?.method === "POST"
          ? Response.json(
              {
                id: 93,
                html_url: "https://github.com/yhl0211/repopilot-sandbox/issues/1#issuecomment-93",
              },
              { status: 201 },
            )
          : Response.json([]),
      );
    });
    vi.stubGlobal("fetch", runtimeFetch);

    try {
      const publisher = new HttpGitHubCommentPublisher("test-token", [
        "yhl0211/repopilot-sandbox",
      ]);
      await expect(publisher.publish("github.comment:approval:runtime", action)).resolves.toMatchObject({
        remote: { id: 93 },
      });
      expect(runtimeFetch).toHaveBeenCalledTimes(2);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("normalizes the configured allowlist", () => {
    expect([...parseWriteRepositories(" YHL0211/RepoPilot-Sandbox,example/other ")]).toEqual([
      "yhl0211/repopilot-sandbox",
      "example/other",
    ]);
  });
});

describe("comment reconciliation pagination", () => {
  it("checks the second page before posting", async () => {
    const http = vi.fn()
      .mockResolvedValueOnce(Response.json([], {
        headers: { link: '<https://api.github.com/repositories/7/issues/1/comments?page=2>; rel="next"' },
      }))
      .mockResolvedValueOnce(Response.json([{ id: 17, html_url: "https://github.com/a",
        body: "Approved staging comment.\n\n<!-- repopilot-effect:abc -->" }]));
    const publisher = new HttpGitHubCommentPublisher("fixture", [action.repository], http);
    expect((await publisher.publish("abc", action)).remote.id).toBe(17);
    expect(http.mock.calls.map(c => c[1].method)).toEqual(["GET", "GET"]);
  });

  it("rejects an off-origin next page before a second authenticated request", async () => {
    const http = vi.fn().mockResolvedValueOnce(Response.json([], {
      headers: { link: '<https://example.invalid/comments>; rel="next"' },
    }));
    const publisher = new HttpGitHubCommentPublisher("fixture", [action.repository], http);
    await expect(publisher.publish("abc", action)).rejects.toMatchObject({ code: "invalid_pagination" });
    expect(http).toHaveBeenCalledTimes(1);
  });
});
