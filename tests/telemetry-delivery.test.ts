import { afterEach, expect, it, vi } from "vitest";
import type { EntryRecord } from "@earendil-works/pi-durable";
import { fixture } from "./sqlite-fixture";
import { LangfuseOtlpExporter, TelemetryStore } from "../src/telemetry";

afterEach(() => vi.unstubAllGlobals());

function setup() {
  const { storage, db } = fixture();
  const store = new TelemetryStore(storage);
  store.migrate();
  const trace = store.startAnalysis({
    ticketId: "t", sessionId: "s", operationId: "op", repository: "org/repo",
    model: "glm-5.3-flash", promptCharacters: 40, memoryIds: [],
  });
  const id = String(trace.trace_id);
  const exporter = new LangfuseOtlpExporter({
    LANGFUSE_BASE_URL: "https://test.invalid", LANGFUSE_PUBLIC_KEY: "public",
    LANGFUSE_SECRET_KEY: "private",
  }, store);
  return { db, store, id, exporter };
}

function turn(cost = 0.001, reported = false) {
  const timestamp = Date.now();
  const assistant = { role: "assistant", timestamp, usage: {
    input: 8, output: 4, reasoning: 2, cacheRead: 2, cacheWrite: 1, totalTokens: 15,
    cost: { total: cost, totalFromProvider: reported },
  }};
  const tool = { role: "toolResult", toolName: "github_read_file", timestamp,
    toolCallId: "call-1", isError: false, durationMs: 30, content: [{ text: "private-file-content" }] };
  return [{ model: [{role:"user"}, assistant, tool] }, { model: [
    {role:"user"}, assistant, tool, {...tool, toolCallId:"call-2",isError:true}, assistant,
  ]}] as unknown as EntryRecord[];
}

it("exports one span per current tool call without copying file contents or counting previous turns", () => {
  const { store, id, db } = setup();
  store.captureTurn("op", turn());
  store.captureTurn("op", turn());
  store.completeAnalysis("op", {}, true);
  const payload = store.toOtlp(id);
  const spans = payload.resourceSpans[0].scopeSpans[0].spans;
  const gen = spans.find(s => s.name === "model-generation")!;
  const tools = spans.filter(s => s.name === "github_read_file");
  expect(tools.map(t => t.status.code).sort()).toEqual([1,2]);
  expect(tools.every(t => t.parentSpanId === gen.spanId)).toBe(true);
  expect(JSON.stringify(payload)).not.toContain("private-file-content");
  expect(store.getByTicket("t")?.generation).toMatchObject({
    usage:{input:16,output:8,cache_read:4,cache_write:2,total:30},modelCalls:2,costUsd:0.002,costSource:"catalog"
  });
  expect(gen.attributes.find(a=>a.key.endsWith("cost_details"))?.value.stringValue).toBe('{"total":0.002}');
  db.close();
});

it("does not turn unpriced requests into free ones", () => {
  const {store,db}=setup();
  store.captureTurn("op",turn(0));
  expect(store.getByTicket("t")?.generation.costUsd).toBeNull();
  db.close();
});

it("keeps a provider-reported zero distinct from a missing price", () => {
  const {store,db}=setup();
  store.captureTurn("op",turn(0,true));
  expect(store.getByTicket("t")?.generation).toMatchObject({costUsd:0,costSource:"provider"});
  db.close();
});

it("keeps successful scores on partial failure and retries only unaccepted scores using the original ID",async()=>{
  const {store,db,id,exporter}=setup();
  store.completeAnalysis("op",{},true);
  store.addScore(id,"schema_valid",1);
  store.addScore(id,"schema_valid",1);
  store.addScore(id,"evidence_present",0);
  const requests:{id:string;name:string;value:number}[]=[];
  const mock=vi.fn(async(url:string,init:RequestInit)=>{
    if(url.endsWith("/traces"))return Response.json({});
    const body=JSON.parse(String(init.body));
    requests.push(body);
    return Response.json({id:body.id},{status:body.name==="evidence_present"&&requests.length<=2?503:200});
  });
  vi.stubGlobal("fetch",mock);
  expect(await exporter.export(id)).toMatchObject({status:"completed",export_status:"degraded"});
  expect(store.scores(id).map(s=>s.sync_status).sort()).toEqual(["accepted","failed"]);
  expect(await exporter.export(id)).toMatchObject({export_status:"exported"});
  expect(requests).toHaveLength(3);
  expect(requests[2].id).toBe(requests.find(s=>s.name==="evidence_present")?.id);
  expect(requests[2].value).toBe(0);
  db.close();
});

it("does not send scores for a rejected trace and preserves the local draft",async()=>{
  const {store,db,id,exporter}=setup();
  store.completeAnalysis("op",{answer:"ok"},true);
  store.addScore(id,"schema_valid",1);
  const mock=vi.fn(async()=>Response.json({partialSuccess:{rejectedSpans:"1"}}));
  vi.stubGlobal("fetch",mock);
  expect(await exporter.export(id)).toMatchObject({status:"completed",output_json:'{"answer":"ok"}',export_status:"degraded"});
  expect(mock).toHaveBeenCalledTimes(1);
  db.close();
});
