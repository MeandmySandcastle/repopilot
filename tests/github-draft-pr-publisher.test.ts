import { describe, expect, it, vi } from "vitest";

import type { DraftPrAction } from "../src/action-store";
import {
  HttpGitHubDraftPrPublisher,
  validateDraftPrAction,
} from "../src/github-draft-pr-publisher";

const action: DraftPrAction = {
  type: "github.draft_pr",
  repository: "MeandmySandcastle/repopilot-sandbox",
  base: "main",
  branch: "repopilot/evidence-v1",
  path: "artifacts/repopilot-evidence.md",
  content: "# RepoPilot evidence\n",
  commitMessage: "docs: add RepoPilot evidence",
  title: "docs: add RepoPilot evidence",
  body: "Human-reviewed staging change.",
};

describe("validateDraftPrAction", () => {
  it("accepts a constrained single-file draft PR action", () => {
    expect(validateDraftPrAction(action)).toMatchObject({
      repository: "meandmysandcastle/repopilot-sandbox",
      branch: "repopilot/evidence-v1",
    });
  });

  it.each([
    { branch: "feature/uncontrolled" },
    { branch: "repopilot/../main" },
    { path: "../secret.txt" },
    { content: "" },
  ])("rejects an unsafe action override %#", (override) => {
    expect(() => validateDraftPrAction({ ...action, ...override })).toThrow();
  });
});

describe("HttpGitHubDraftPrPublisher", () => {
  it("creates a branch, one file commit, and a draft PR", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify([]), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ object: { sha: "base-sha" } }), { status: 200 }),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ ref: "refs/heads/repopilot/evidence-v1" }), { status: 201 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: "Not Found" }), { status: 404 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ commit: { sha: "commit-sha" } }), { status: 201 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ id: 91, number: 7, html_url: "https://github.com/example/pull/7", draft: true }),
          { status: 201 },
        ),
      );
    const publisher = new HttpGitHubDraftPrPublisher(
      "token",
      ["MeandmySandcastle/repopilot-sandbox"],
      fetchFn,
    );

    const guardedAt: number[] = [];
    const beforeWrite = () => { guardedAt.push(fetchFn.mock.calls.length); };
    await expect(publisher.publish("github.draft_pr:approval:hash", action, beforeWrite)).resolves.toEqual({
      deduplicated: false,
      remote: {
        id: 91,
        number: 7,
        html_url: "https://github.com/example/pull/7",
        repository: "meandmysandcastle/repopilot-sandbox",
        branch: "repopilot/evidence-v1",
        path: "artifacts/repopilot-evidence.md",
        draft: true,
      },
    });
    expect(guardedAt).toEqual([2, 4, 5]);
    expect(fetchFn).toHaveBeenCalledTimes(6);
    const pullBody = JSON.parse(String(fetchFn.mock.calls[5][1]?.body));
    expect(pullBody.draft).toBe(true);
    expect(pullBody.body).toContain("repopilot-effect:github.draft_pr:approval:hash");
  });

  it("reconciles a matching remote PR before creating a branch", async () => {
    const marker = "<!-- repopilot-effect:github.draft_pr:approval:hash -->";
    const fetchFn = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify([
          { id: 91, number: 7, html_url: "https://github.com/example/pull/7", body: marker },
        ]),
        { status: 200 },
      ),
    );
    const publisher = new HttpGitHubDraftPrPublisher(
      "token",
      ["MeandmySandcastle/repopilot-sandbox"],
      fetchFn,
    );

    const result = await publisher.publish("github.draft_pr:approval:hash", action);
    expect(result.deduplicated).toBe(true);
    expect(result.remote.number).toBe(7);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it("recovers when the branch and approved file commit exist but PR creation was interrupted", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify([]), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ object: { sha: "base-sha" } }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: "Reference already exists" }), { status: 422 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ object: { sha: "approved-commit" } }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ total_commits: 1, files: [{ filename: action.path }] }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            sha: "file-sha",
            encoding: "base64",
            content: Buffer.from(action.content, "utf8").toString("base64"),
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ id: 92, number: 8, html_url: "https://github.com/example/pull/8" }),
          { status: 201 },
        ),
      );
    const publisher = new HttpGitHubDraftPrPublisher(
      "token",
      ["MeandmySandcastle/repopilot-sandbox"],
      fetchFn,
    );

    const result = await publisher.publish("github.draft_pr:approval:retry", action);
    expect(result.remote.number).toBe(8);
    expect(fetchFn).toHaveBeenCalledTimes(7);
    expect(fetchFn.mock.calls.some(([url, init]) => String(url).includes("/contents/") && init?.method === "PUT")).toBe(false);
  });

  it("rejects a repository outside the exact allowlist", async () => {
    const publisher = new HttpGitHubDraftPrPublisher("token", ["example/allowed"], vi.fn());
    await expect(publisher.publish("effect", action)).rejects.toMatchObject({
      code: "repository_not_allowed",
      retryable: false,
    });
  });

  it("invokes the default runtime fetch with the Cloudflare global receiver", async () => {
    const runtimeFetch = vi.fn(function (
      this: unknown,
      _input: RequestInfo | URL,
      _init?: RequestInit,
    ): Promise<Response> {
      if (this !== globalThis) {
        return Promise.reject(new TypeError("Illegal invocation"));
      }
      return Promise.resolve(
        new Response(
          JSON.stringify([
            {
              id: 94,
              number: 9,
              html_url: "https://github.com/example/pull/9",
              body: "<!-- repopilot-effect:github.draft_pr:approval:runtime -->",
            },
          ]),
          { status: 200 },
        ),
      );
    });
    vi.stubGlobal("fetch", runtimeFetch);

    try {
      const publisher = new HttpGitHubDraftPrPublisher("token", [
        "MeandmySandcastle/repopilot-sandbox",
      ]);
      await expect(
        publisher.publish("github.draft_pr:approval:runtime", action),
      ).resolves.toMatchObject({ deduplicated: true, remote: { number: 9 } });
      expect(runtimeFetch).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
