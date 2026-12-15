import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { summarize } from "./bench.mjs";

const read = (name) => readFile(new URL(name, import.meta.url));
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const raw = await read("tasks.json"),
  tasks = JSON.parse(raw);
const reports = [
  JSON.parse(await read("before.json")),
  JSON.parse(await (process.argv[2] ? readFile(resolve(process.argv[2])) : read("after.json"))),
];
const ids = tasks.map((t) => t.id);
assert.equal(ids.length, new Set(ids).size);
const [before, after] = reports;
for (const rep of reports) {
  assert.equal(rep.incomplete, undefined, "Incomplete run");
  assert.equal(rep.mode, "local-demo", "Live and deterministic results must stay separate");
  assert.equal(rep.taskSHA256, hash(raw), "Dataset mismatch");
  assert.equal(rep.repeat, 1, "This comparison is for single runs");
  for (const f of ["bench.mjs", "run.mjs", "../../package-lock.json"]) {
    assert.equal(
      rep.versions[f],
      hash(await read(f)),
      "Evaluation logic or dependencies changed: " + f,
    );
  }
  assert.deepEqual(
    rep.rows.map((r) => r.id),
    ids,
    "Cases or ordering differ",
  );
  rep.rows.forEach((r, i) => {
    assert.equal(r.split, tasks[i].split);
    assert.equal(r.group, tasks[i].group);
    assert.equal(r.error, null);
    assert.ok(r.calls.length <= 8 && r.turns <= 4);
  });
  for (const split of ["dev", "test"]) {
    assert.deepEqual(summarize(rep.rows.filter((r) => r.split === split)), rep[split]);
  }
}
for (const [file, value] of Object.entries(after.versions)) {
  assert.equal(hash(await read(file)), value, "Rerun the benchmark after changing " + file);
}
for (const field of ["sourceAttempted", "validDrafts", "matchedAnswer", "passed", "toolCalls"]) {
  console.log(field, before.test[field], "->", after.test[field]);
}
const failed = after.rows.filter((r) => !r.pass).map((r) => r.id);
assert.deepEqual(failed, [], "Unexpected regression in deterministic fixtures");
console.log("Verified both reports against the same evaluation code, lock file and task manifest.");
