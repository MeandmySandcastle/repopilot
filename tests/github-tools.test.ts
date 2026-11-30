import { describe, expect, it, vi } from "vitest";

import {
  createRepositoryTools,
  FixtureGitHubReadClient,
  REPOSITORY_TOOL_MANIFEST,
  type GitHubReadClient,
} from "../src/github-tools";

describe("read-only repository tool boundary", () => {
  it("publishes exactly five replay-safe read tools without a repository argument", () => {
    const extension = createRepositoryTools("owner/repo", new FixtureGitHubReadClient());

    expect(REPOSITORY_TOOL_MANIFEST).toHaveLength(5);
    expect(extension.tools).toHaveLength(5);
    for (const tool of extension.tools ?? []) {
      expect(tool.replay).toBe("safe");
      const properties = (tool.parameters as { properties?: Record<string, unknown> }).properties;
      expect(properties).not.toHaveProperty("repository");
    }
  });

  it("marks successful tool output as untrusted repository data", async () => {
    const extension = createRepositoryTools("owner/repo", new FixtureGitHubReadClient());
    const tool = extension.tools?.find((candidate) => candidate.name === "github_get_issue");
    const result = await (tool as any).execute({ number: 22 }, {}, {});
    const text = (result.output?.[0] as { text: string }).text;

    expect(JSON.parse(text)).toMatchObject({
      ok: true,
      repository: "owner/repo",
      untrusted_repository_data: true,
    });
  });

  it("rejects traversal before the GitHub client can read a file", async () => {
    const readFile = vi.fn();
    const client = {
      getIssue: vi.fn(),
      listCheckRuns: vi.fn(),
      searchCode: vi.fn(),
      readFile,
      listIssues: vi.fn(),
    } satisfies GitHubReadClient;
    const extension = createRepositoryTools("owner/repo", client);
    const tool = extension.tools?.find((candidate) => candidate.name === "github_read_file");
    const result = await (tool as any).execute(
      { path: "../secret.txt", ref: "main", max_bytes: 1024 },
      {},
      {},
    );

    expect(result.isError).toBe(true);
    expect(readFile).not.toHaveBeenCalled();
    expect((result.output?.[0] as { text: string }).text).toContain("invalid_path");
  });
});
