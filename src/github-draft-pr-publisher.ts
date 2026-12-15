import { ActionConflictError } from "./action-store";
import type { DraftPrAction } from "./action-store";
import { GitHubPublishError, parseWriteRepositories } from "./github-publisher";

type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export type GitHubPublishedDraftPr = {
  id: number;
  number: number;
  html_url: string;
  repository: string;
  branch: string;
  path: string;
  draft: true;
};

export type GitHubDraftPrPublishResult = {
  deduplicated: boolean;
  remote: GitHubPublishedDraftPr;
};

function normalizeRepository(repository: string): string {
  const normalized = repository.trim().toLowerCase();
  if (!/^[a-z0-9_.-]+\/[a-z0-9_.-]+$/.test(normalized)) {
    throw new GitHubPublishError("invalid_repository", "Repository must use the owner/name form.");
  }
  return normalized;
}

function marker(effectKey: string): string {
  if (!/^[a-zA-Z0-9:._-]{1,300}$/.test(effectKey)) {
    throw new GitHubPublishError("invalid_effect_key", "Effect key contains unsupported characters.");
  }
  return `<!-- repopilot-effect:${effectKey} -->`;
}

function encodeRef(ref: string): string {
  return ref.split("/").map(encodeURIComponent).join("/");
}

function responseError(status: number, operation: string): GitHubPublishError {
  if (status === 401 || status === 403) {
    return new GitHubPublishError(
      "github_write_forbidden",
      `GitHub rejected ${operation}; check token permissions and repository access.`,
    );
  }
  if (status === 404) {
    return new GitHubPublishError("github_resource_not_found", `GitHub could not find ${operation}.`);
  }
  return new GitHubPublishError(
    "github_write_unavailable",
    `GitHub returned HTTP ${status} during ${operation}.`,
    status === 408 || status === 429 || status >= 500,
  );
}

function utf8Base64(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64Utf8(value: string): string {
  const binary = atob(value.replace(/\s/g, ""));
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

export function validateDraftPrAction(action: DraftPrAction): DraftPrAction {
  const repository = normalizeRepository(action.repository);
  if (!/^[A-Za-z0-9._/-]{1,200}$/.test(action.base) || action.base.includes("..")) {
    throw new GitHubPublishError("invalid_base_ref", "Base ref contains unsupported characters.");
  }
  if (
    !/^repopilot\/[a-z0-9][a-z0-9._/-]{0,120}$/i.test(action.branch) ||
    action.branch.includes("..") ||
    action.branch.endsWith("/")
  ) {
    throw new GitHubPublishError(
      "invalid_branch",
      "Draft PR branches must use the repopilot/ prefix and a safe relative name.",
    );
  }
  if (
    !action.path ||
    action.path.length > 240 ||
    action.path.startsWith("/") ||
    action.path.includes("..") ||
    action.path.includes("\\")
  ) {
    throw new GitHubPublishError("invalid_path", "Draft PR path must be a safe repository-relative path.");
  }
  const contentBytes = new TextEncoder().encode(action.content).byteLength;
  if (contentBytes === 0 || contentBytes > 65_536) {
    throw new GitHubPublishError("invalid_content", "Draft PR content must be between 1 byte and 64 KiB.");
  }
  if (!action.title.trim() || action.title.length > 200) {
    throw new GitHubPublishError("invalid_pr_title", "Draft PR title must be between 1 and 200 characters.");
  }
  if (!action.commitMessage.trim() || action.commitMessage.length > 200) {
    throw new GitHubPublishError(
      "invalid_commit_message",
      "Commit message must be between 1 and 200 characters.",
    );
  }
  if (action.body.length > 20_000) {
    throw new GitHubPublishError("invalid_pr_body", "Draft PR body exceeds 20,000 characters.");
  }
  return { ...action, repository };
}

export class HttpGitHubDraftPrPublisher {
  private readonly allowedRepositories: Set<string>;

  constructor(
    private readonly token: string,
    allowedRepositories: Iterable<string>,
    private readonly fetchFn: FetchLike = (input, init) => globalThis.fetch(input, init),
  ) {
    if (!token.trim()) {
      throw new GitHubPublishError("github_write_token_missing", "GitHub write token is required.");
    }
    this.allowedRepositories = new Set(
      [...allowedRepositories].map((repository) => normalizeRepository(repository)),
    );
    if (this.allowedRepositories.size === 0) {
      throw new GitHubPublishError(
        "github_write_allowlist_empty",
        "At least one GitHub write repository must be explicitly allowed.",
      );
    }
  }

  async publish(effectKey: string, rawAction: DraftPrAction, beforeWrite?: () => void): Promise<GitHubDraftPrPublishResult> {
    const action = validateDraftPrAction(rawAction);
    if (!this.allowedRepositories.has(action.repository)) {
      throw new GitHubPublishError(
        "repository_not_allowed",
        `GitHub writes are not allowed for ${action.repository}.`,
      );
    }
    const effectMarker = marker(effectKey);
    try {
      const existing = await this.findPullRequest(action, effectMarker);
      if (existing) return { deduplicated: true, remote: existing };

      const baseRefResponse = await this.request(
        `/repos/${action.repository}/git/ref/heads/${encodeRef(action.base)}`,
        { method: "GET" },
      );
      if (!baseRefResponse.ok) throw responseError(baseRefResponse.status, "base branch lookup");
      const baseRef = (await baseRefResponse.json()) as { object?: { sha?: unknown } };
      if (typeof baseRef.object?.sha !== "string") {
        throw new GitHubPublishError("github_write_invalid_response", "GitHub returned no base commit SHA.", true);
      }

      beforeWrite?.();
      const branchResponse = await this.request(`/repos/${action.repository}/git/refs`, {
        method: "POST",
        body: JSON.stringify({ ref: `refs/heads/${action.branch}`, sha: baseRef.object.sha }),
      });
      let existingBranchHasOnlyExpectedChange = false;
      if (branchResponse.status === 422) {
        const existingRefResponse = await this.request(
          `/repos/${action.repository}/git/ref/heads/${encodeRef(action.branch)}`,
          { method: "GET" },
        );
        if (!existingRefResponse.ok) {
          throw responseError(existingRefResponse.status, "existing branch lookup");
        }
        const existingRef = (await existingRefResponse.json()) as { object?: { sha?: unknown } };
        if (typeof existingRef.object?.sha !== "string") {
          throw new GitHubPublishError(
            "github_write_invalid_response",
            "GitHub returned no existing branch SHA.",
            true,
          );
        }
        if (existingRef.object.sha !== baseRef.object.sha) {
          const compareResponse = await this.request(
            `/repos/${action.repository}/compare/${encodeURIComponent(action.base)}...${encodeURIComponent(action.branch)}`,
            { method: "GET" },
          );
          if (!compareResponse.ok) throw responseError(compareResponse.status, "branch comparison");
          const comparison = (await compareResponse.json()) as {
            total_commits?: unknown;
            files?: Array<{ filename?: unknown }>;
          };
          existingBranchHasOnlyExpectedChange =
            comparison.total_commits === 1 &&
            comparison.files?.length === 1 &&
            comparison.files[0]?.filename === action.path;
          if (!existingBranchHasOnlyExpectedChange) {
            throw new GitHubPublishError(
              "branch_conflict",
              `Branch ${action.branch} contains changes outside the approved single-file action.`,
            );
          }
        }
      } else if (!branchResponse.ok) {
        throw responseError(branchResponse.status, "branch creation");
      }

      const encodedPath = action.path.split("/").map(encodeURIComponent).join("/");
      const contentResponse = await this.request(
        `/repos/${action.repository}/contents/${encodedPath}?ref=${encodeURIComponent(action.branch)}`,
        { method: "GET" },
      );
      let existingSha: string | undefined;
      let existingContentMatches = false;
      if (contentResponse.ok) {
        const current = (await contentResponse.json()) as {
          sha?: unknown;
          encoding?: unknown;
          content?: unknown;
        };
        if (typeof current.sha === "string") existingSha = current.sha;
        if (current.encoding === "base64" && typeof current.content === "string") {
          existingContentMatches = base64Utf8(current.content) === action.content;
        }
      } else if (contentResponse.status !== 404) {
        throw responseError(contentResponse.status, "target file lookup");
      }

      if (existingBranchHasOnlyExpectedChange && !existingContentMatches) {
        throw new GitHubPublishError(
          "branch_conflict",
          `Branch ${action.branch} does not contain the approved file content.`,
        );
      }

      if (!existingContentMatches) {
        beforeWrite?.();
        const updateResponse = await this.request(`/repos/${action.repository}/contents/${encodedPath}`, {
          method: "PUT",
          body: JSON.stringify({
            message: action.commitMessage.trim(),
            content: utf8Base64(action.content),
            branch: action.branch,
            ...(existingSha ? { sha: existingSha } : {}),
          }),
        });
        if (!updateResponse.ok) throw responseError(updateResponse.status, "file update");
      }

      beforeWrite?.();
      const pullResponse = await this.request(`/repos/${action.repository}/pulls`, {
        method: "POST",
        body: JSON.stringify({
          title: action.title.trim(),
          body: `${action.body.trim()}\n\n${effectMarker}`,
          head: action.branch,
          base: action.base,
          draft: true,
        }),
      });
      if (!pullResponse.ok) throw responseError(pullResponse.status, "draft pull request creation");
      const pull = (await pullResponse.json()) as Record<string, unknown>;
      return { deduplicated: false, remote: this.toRemote(action, pull) };
    } catch (error) {
      if (error instanceof GitHubPublishError || error instanceof ActionConflictError) throw error;
      throw new GitHubPublishError(
        "github_write_network_error",
        error instanceof Error ? error.message : "GitHub draft PR request failed.",
        true,
      );
    }
  }

  private async findPullRequest(
    action: DraftPrAction,
    effectMarker: string,
  ): Promise<GitHubPublishedDraftPr | undefined> {
    const owner = action.repository.split("/", 1)[0];
    const response = await this.request(
      `/repos/${action.repository}/pulls?state=all&head=${encodeURIComponent(`${owner}:${action.branch}`)}&per_page=100`,
      { method: "GET" },
    );
    if (!response.ok) throw responseError(response.status, "draft PR reconciliation");
    const pulls = (await response.json()) as Array<Record<string, unknown>>;
    const existing = pulls.find((pull) => typeof pull.body === "string" && pull.body.includes(effectMarker));
    return existing ? this.toRemote(action, existing) : undefined;
  }

  private toRemote(action: DraftPrAction, pull: Record<string, unknown>): GitHubPublishedDraftPr {
    if (
      typeof pull.id !== "number" ||
      typeof pull.number !== "number" ||
      typeof pull.html_url !== "string"
    ) {
      throw new GitHubPublishError("github_write_invalid_response", "GitHub returned an invalid PR response.", true);
    }
    return {
      id: pull.id,
      number: pull.number,
      html_url: pull.html_url,
      repository: action.repository,
      branch: action.branch,
      path: action.path,
      draft: true,
    };
  }

  private request(path: string, init: RequestInit): Promise<Response> {
    const headers = new Headers(init.headers);
    headers.set("accept", "application/vnd.github+json");
    headers.set("authorization", `Bearer ${this.token}`);
    headers.set("content-type", "application/json");
    headers.set("user-agent", "RepoPilot/0.1");
    headers.set("x-github-api-version", "2022-11-28");
    return this.fetchFn(`https://api.github.com${path}`, { ...init, headers });
  }
}

export function createGitHubDraftPrPublisher(
  mode: string | undefined,
  token: string | undefined,
  allowedRepositories: string | undefined,
): HttpGitHubDraftPrPublisher | undefined {
  const normalizedMode = (mode ?? "fixture").trim().toLowerCase();
  if (normalizedMode === "fixture") return undefined;
  if (normalizedMode !== "http") {
    throw new GitHubPublishError("github_write_mode_invalid", "GITHUB_WRITE_MODE must be fixture or http.");
  }
  return new HttpGitHubDraftPrPublisher(token ?? "", parseWriteRepositories(allowedRepositories));
}
