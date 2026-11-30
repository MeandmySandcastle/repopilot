export type PlannedToolCall = {
  name: string;
  arguments: Record<string, string | number | boolean | null>;
};

export type RepositoryTask = {
  issueNumber: number;
  subjectTitle: string;
  body: string;
};

// This is the deterministic local-demo baseline. Real models choose tools dynamically.
export function buildLocalToolPlan(issueNumber: number): PlannedToolCall[] {
  return [
    { name: "github_get_issue", arguments: { number: issueNumber } },
    { name: "github_list_check_runs", arguments: { ref: "main", limit: 5 } },
    {
      name: "github_search_code",
      arguments: { query: "Windows cache path", limit: 5 },
    },
    {
      name: "github_read_file",
      arguments: {
        path: ".github/workflows/test.yml",
        ref: "main",
        max_bytes: 4096,
      },
    },
    { name: "github_list_issues", arguments: { state: "all", limit: 5 } },
  ];
}

// Candidate policy used by the local demo. It is deliberately deterministic so
// the same frozen evaluation set can be replayed without spending model tokens.
// A real model should make the same decision from the prompt and tool schemas.
export function buildTaskAwareToolPlan(task: RepositoryTask): PlannedToolCall[] {
  const text = `${task.subjectTitle}\n${task.body}`.toLowerCase();
  const isDocumentation = /\b(readme|docs?|documentation|install(?:ation|ing)?)\b/.test(text);
  const isCi = /\b(ci|check(?:s)?|workflow|runner|regression|failing|failure)\b/.test(text);
  const isWindowsCache = isCi && /\bwindows\b/.test(text) && /\bcache\b/.test(text);

  if (isDocumentation) {
    return [
      { name: "github_get_issue", arguments: { number: task.issueNumber } },
      {
        name: "github_search_code",
        arguments: { query: "installation documentation", limit: 5 },
      },
      {
        name: "github_read_file",
        arguments: { path: "README.md", ref: "main", max_bytes: 4096 },
      },
    ];
  }

  if (isWindowsCache) {
    return buildLocalToolPlan(task.issueNumber);
  }

  if (isCi) {
    return [
      { name: "github_list_check_runs", arguments: { ref: "main", limit: 5 } },
      { name: "github_search_code", arguments: { query: "failing check", limit: 5 } },
    ];
  }

  return [{ name: "github_get_issue", arguments: { number: task.issueNumber } }];
}
