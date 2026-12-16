import { DatabaseSync } from "node:sqlite";
import { ActionStore, actionHash, type RepositoryAction } from "../src/action-store";

// Use the production SQL and transaction boundaries with a deterministic local database.
export function fixture() {
  const db = new DatabaseSync(":memory:");
  db.exec(
    "PRAGMA foreign_keys=ON; CREATE TABLE tickets(ticket_id TEXT PRIMARY KEY); INSERT INTO tickets VALUES ('t')",
  );
  const storage = {
    sql: {
      exec(sql: string, ...args: (number | string | null)[]) {
        const rows = db.prepare(sql).all(...args);
        return { toArray: () => rows };
      },
    },
    transactionSync<T>(fn: () => T) {
      db.exec("BEGIN IMMEDIATE");
      try {
        const result = fn();
        db.exec("COMMIT");
        return result;
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
  } as unknown as DurableObjectStorage;
  const store = new ActionStore(storage);
  store.migrate();
  const comment = {
    type: "github.comment",
    repository: "org/repo",
    issueNumber: 1,
    body: "Reviewed",
  } as const;
  async function approve(action: RepositoryAction = comment) {
    const hash = await actionHash(action);
    const { approval } =
      action.type === "github.comment"
        ? store.createCommentApproval("t", action, hash)
        : store.createDraftPrApproval("t", action, hash);
    const id = String(approval.approval_id);
    const approved = store.decideApproval(id, "approve", "reviewer", hash);
    return String(approved.outbox!.outbox_id);
  }
  return { store, storage, db, approve, comment };
}
