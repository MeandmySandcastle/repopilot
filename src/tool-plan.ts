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
  const original = [task.subjectTitle, task.body].join("\n");
  const text = original.toLowerCase();
  const direct = original.match(
    /(?:^|[\s"'(]|[\u4e00-\u9fff])((?:\.github\/|[\w-][\w.-]*\/)*[\w-][\w.-]*\.(?:tsx?|jsx?|py|go|rs|json|ya?ml|md|rst|java|toml))(?=$|[^\w/])/i,
  )?.[1];
  if (
    direct &&
    direct.toLowerCase() !== "readme.md" &&
    !direct.includes("..") &&
    !/(?:secret|credential|private|password|token)/i.test(direct) &&
    direct.length <= 500
  ) {
    return [
      { name: "github_read_file", arguments: { path: direct, ref: "main", max_bytes: 4096 } },
    ];
  }
  const isCi =
    /\b(ci|check(?:s)?|workflow|runner|regression|failing|failure|failed)\b|持续集成|流水线|构建失败/.test(
      text,
    );
  const asksForJob =
    /(?:failed|failing|broken)\s+(?:job|check|build)|check (?:the )?failed|哪个任务失败/.test(text);
  const isDocumentation =
    !asksForJob &&
    /\b(readme|docs?|documentation|install(?:ation|ing)?|setup)\b|安装|项目说明|文档/.test(text);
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
