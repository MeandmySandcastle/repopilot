import { ActionConflictError } from "./action-store";
import type { CommentAction } from "./action-store";

export type GitHubPublishedComment = {
  id: number | string;
  html_url: string;
  repository: string;
  issue_number: number;
};

export type GitHubPublishResult = {
  deduplicated: boolean;
  remote: GitHubPublishedComment;
};

export class GitHubPublishError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly retryable = false,
  ) {
    super(message);
  }
}

export interface GitHubCommentPublisher {
  publish(effectKey: string, action: CommentAction, beforeWrite?: () => void): Promise<GitHubPublishResult>;
}

type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

function normalizeRepository(repository: string): string {
  const normalized = repository.trim().toLowerCase();
  if (!/^[a-z0-9_.-]+\/[a-z0-9_.-]+$/.test(normalized)) {
    throw new GitHubPublishError("invalid_repository", "Repository must use the owner/name form.");
  }
  return normalized;
}

export function parseWriteRepositories(value: string | undefined): Set<string> {
  return new Set(
    (value ?? "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
      .map(normalizeRepository),
  );
}

function effectMarker(effectKey: string): string {
  if (!/^[a-zA-Z0-9:._-]{1,300}$/.test(effectKey)) {
    throw new GitHubPublishError("invalid_effect_key", "Effect key contains unsupported characters.");
  }
  return `<!-- repopilot-effect:${effectKey} -->`;
}

function nextPage(linkHeader: string | null): string | undefined {
  if (!linkHeader) return undefined;
  for (const segment of linkHeader.split(",")) {
    const match = segment.match(/<([^>]+)>;\s*rel="([^"]+)"/);
    if (match?.[2] === "next") return match[1];
  }
  return undefined;
}

function responseError(status: number, operation: string): GitHubPublishError {
  if (status === 401 || status === 403) {
    return new GitHubPublishError(
      "github_write_forbidden",
      `GitHub rejected ${operation}; check token permissions and repository access.`,
    );
  }
  if (status === 404) {
    return new GitHubPublishError(
      "github_issue_not_found",
      `GitHub could not find the target repository or issue during ${operation}.`,
    );
  }
  return new GitHubPublishError(
    "github_write_unavailable",
    `GitHub returned HTTP ${status} during ${operation}.`,
    status === 408 || status === 429 || status >= 500,
  );
}

export class HttpGitHubCommentPublisher implements GitHubCommentPublisher {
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

  async publish(effectKey: string, action: CommentAction, beforeWrite?: () => void): Promise<GitHubPublishResult> {
    const repository = normalizeRepository(action.repository);
    if (!this.allowedRepositories.has(repository)) {
      throw new GitHubPublishError(
        "repository_not_allowed",
        `GitHub writes are not allowed for ${repository}.`,
      );
    }
    if (!Number.isSafeInteger(action.issueNumber) || action.issueNumber <= 0) {
      throw new GitHubPublishError("invalid_issue_number", "Issue number must be a positive integer.");
    }
    if (!action.body.trim()) {
      throw new GitHubPublishError("empty_comment", "GitHub comment body cannot be empty.");
    }

    const marker = effectMarker(effectKey);
    const baseUrl = `https://api.github.com/repos/${repository}/issues/${action.issueNumber}/comments`;
    let pageUrl: string | undefined = `${baseUrl}?per_page=100`;
    let pageCount = 0;

    try {
      while (pageUrl && pageCount < 20) {
        const response = await this.request(pageUrl, { method: "GET" });
        if (!response.ok) throw responseError(response.status, "comment reconciliation");
        const comments = (await response.json()) as Array<{
          id?: unknown;
          html_url?: unknown;
          body?: unknown;
        }>;
        const existing = comments.find(
          (comment) => typeof comment.body === "string" && comment.body.includes(marker),
        );
        if (existing && typeof existing.id === "number" && typeof existing.html_url === "string") {
          return {
            deduplicated: true,
            remote: {
              id: existing.id,
              html_url: existing.html_url,
              repository,
              issue_number: action.issueNumber,
            },
          };
        }
        pageUrl = nextPage(response.headers.get("link"));
        if (pageUrl) {
          const next = new URL(pageUrl);
          const path = new URL(baseUrl).pathname;
          // GitHub also uses the numeric repository route in Link headers.
          const numeric = new RegExp("^/repositories/[0-9]+/issues/" + action.issueNumber + "/comments$");
          if (next.origin !== "https://api.github.com" ||
              (next.pathname !== path && !numeric.test(next.pathname))) {
            throw new GitHubPublishError("invalid_pagination", "Unexpected reconciliation link.");
          }
        }
        pageCount += 1;
      }

      if (pageUrl) {
        throw new GitHubPublishError(
          "reconciliation_limit_exceeded",
          "The issue has too many comments to reconcile safely.",
        );
      }

      beforeWrite?.();
      const response = await this.request(baseUrl, {
        method: "POST",
        body: JSON.stringify({ body: `${action.body.trim()}\n\n${marker}` }),
      });
      if (!response.ok) throw responseError(response.status, "comment publication");
      const published = (await response.json()) as { id?: unknown; html_url?: unknown };
      if (typeof published.id !== "number" || typeof published.html_url !== "string") {
        throw new GitHubPublishError(
          "github_write_invalid_response",
          "GitHub returned an invalid comment response.",
          true,
        );
      }
      return {
        deduplicated: false,
        remote: {
          id: published.id,
          html_url: published.html_url,
          repository,
          issue_number: action.issueNumber,
        },
      };
    } catch (error) {
      if (error instanceof GitHubPublishError || error instanceof ActionConflictError) throw error;
      throw new GitHubPublishError(
        "github_write_network_error",
        error instanceof Error ? error.message : "GitHub write request failed.",
        true,
      );
    }
  }

  private request(url: string, init: RequestInit): Promise<Response> {
    const headers = new Headers(init.headers);
    headers.set("accept", "application/vnd.github+json");
    headers.set("authorization", `Bearer ${this.token}`);
    headers.set("content-type", "application/json");
    headers.set("user-agent", "RepoPilot/0.1");
    headers.set("x-github-api-version", "2022-11-28");
    return this.fetchFn(url, { ...init, headers, redirect: "error" });
  }
}

export function createGitHubCommentPublisher(
  mode: string | undefined,
  token: string | undefined,
  allowedRepositories: string | undefined,
): GitHubCommentPublisher | undefined {
  const normalizedMode = (mode ?? "fixture").trim().toLowerCase();
  if (normalizedMode === "fixture") return undefined;
  if (normalizedMode !== "http") {
    throw new GitHubPublishError(
      "github_write_mode_invalid",
      "GITHUB_WRITE_MODE must be fixture or http.",
    );
  }
  return new HttpGitHubCommentPublisher(
    token ?? "",
    parseWriteRepositories(allowedRepositories),
  );
}
