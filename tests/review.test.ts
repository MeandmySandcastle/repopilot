import { describe, expect, it } from "vitest";
import { fixture } from "./sqlite-fixture";
import { actionHash } from "../src/action-store";

async function setup() {
  const env=fixture();
  const hash=await actionHash(env.comment);
  const id=String(env.store.createCommentApproval("t",env.comment,hash).approval.approval_id);
  return {...env,hash,id};
}
describe("Review outcomes",()=>{
  it.each(["deny","takeover"] as const)("never schedules an external write on %s",async d=>{
    const {store,id,hash}=await setup();
    expect(store.decideApproval(id,d,"alex",hash,"bad evidence").outbox).toBeNull();
    expect(()=>store.decideApproval(id,"approve","alex",hash)).toThrow();
    expect(store.listOutbox()).toHaveLength(0);
  });
  it("requires an explicit reason for takeover",async()=>{
    const {store,id,hash}=await setup();
    expect(()=>store.decideApproval(id,"takeover","alex",hash)).toThrow();
    expect(store.getApproval(id)?.status).toBe("pending");
  });
  it("serializes concurrent revisions without authorizing the edited text",async()=>{
    const {store,id,hash}=await setup();
    const edits=await Promise.allSettled(["One","Two"].map(body=>store.reviseBody(id,"alex",hash,body,"fix")));
    expect(edits.filter(x=>x.status==="fulfilled")).toHaveLength(1);
    expect(store.getApproval(id)?.status).toBe("superseded");
    expect(store.listOutbox()).toHaveLength(0);
    expect(()=>store.decideApproval(id,"approve","lily",hash)).toThrow();
  });
  it("rolls back feedback and status together if enqueue fails",async()=>{
    const {store,id,hash,db}=await setup();
    db.exec("CREATE TRIGGER fail BEFORE INSERT ON outbox BEGIN SELECT RAISE(ABORT,'stop'); END");
    expect(()=>store.decideApproval(id,"approve","alex",hash)).toThrow();
    expect(db.prepare("SELECT * FROM review_events").all()).toHaveLength(0);
    expect(store.getApproval(id)?.status).toBe("pending");
  });
  it("preserves claim history and ignores an expired owner after reassignment",async()=>{
    const {store,id,hash,db}=await setup();
    const oid=String(store.decideApproval(id,"approve","a",hash).outbox!.outbox_id);
    const a=store.claimNext("a",1000,100,oid)!;
    const b=store.claimNext("b",1101,100,oid)!;
    expect(()=>store.markDispatchDelivered(oid,String(a.lease_token),{},1103)).toThrow();
    store.markDispatchDelivered(oid,String(b.lease_token),{},1110);
    expect(db.prepare("SELECT result FROM delivery_attempts ORDER BY attempt").all()).toEqual([{result:"lease_expired"},{result:"delivered"}]);
    store.migrate();
    expect(store.getOutbox(oid)?.status).toBe("delivered");
  });
});