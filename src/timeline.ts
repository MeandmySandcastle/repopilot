// Report elapsed wall time. An unobserved boundary must never appear as a zero.
type Row = Record<string, SqlStorageValue>;
function ms(start: unknown, end: unknown) {
  if (typeof start !== "string" || typeof end !== "string") return null;
  const elapsed = Date.parse(end) - Date.parse(start);
  return Number.isFinite(elapsed) && elapsed >= 0 ? elapsed : null;
}

export function ticketTimeline(storage: DurableObjectStorage, ticketId: string) {
  const sql = storage.sql;
  const ticket = sql.exec<Row>("SELECT ticket_id,state,created_at,operation_id FROM tickets WHERE ticket_id=?",ticketId).toArray()[0];
  if (!ticket) return null;
  const events = sql.exec<Row>(
    "SELECT event_type,created_at, CASE WHEN event_type='ticket_created' THEN json_extract(data_json,'$.ingressAt') END AS ingress FROM ticket_events WHERE ticket_id=? ORDER BY event_id",ticketId
  ).toArray();
  const ingress = events[0]?.ingress ?? null;
  const started = events.find(e=>e.event_type==="analysis_submitted")?.created_at;
  const completed = events.find(e=>e.event_type==="analysis_completed")?.created_at;
  const traces = sql.exec<Row>(
    "SELECT trace_id,operation_id,model,status,started_at,ended_at,export_status FROM agent_traces WHERE ticket_id=? ORDER BY started_at",ticketId
  ).toArray().map(t=>({...t,elapsedMs:ms(t.started_at,t.ended_at)}));
  const reviews = sql.exec<Row>(
    "SELECT a.approval_id,a.action_type,a.status,a.requested_at,a.decided_at,r.outcome,r.replacement_id,o.outbox_id,o.created_at AS queued_at,o.status AS dispatch_status,o.updated_at AS updated_at FROM approvals a LEFT JOIN review_events r ON r.approval_id=a.approval_id LEFT JOIN outbox o ON o.approval_id=a.approval_id WHERE a.ticket_id=? ORDER BY a.rowid",ticketId
  ).toArray();
  const attempts = sql.exec<Row>(
    "SELECT d.* FROM delivery_attempts d JOIN outbox o USING(outbox_id) JOIN approvals a ON o.approval_id=a.approval_id WHERE a.ticket_id=? ORDER BY d.outbox_id,d.attempt",ticketId
  ).toArray();
  const roots = new Map<SqlStorageValue,SqlStorageValue>();
  const actions = reviews.map(r=>{
    const first = roots.get(r.approval_id) ?? r.requested_at;
    if (r.replacement_id) roots.set(r.replacement_id,first);
    const runs: Row[] = attempts.filter(a=>a.outbox_id===r.outbox_id)
      .map(a=>({...a,attemptMs:ms(a.claimed_at,a.finished_at)}));
    const receipt = r.dispatch_status==="delivered" ? r.updated_at : null;
    return {
      approvalId:r.approval_id, type:r.action_type, status:r.status, feedback:r.outcome,
      replacementId:r.replacement_id, requestedAt:r.requested_at, decidedAt:r.decided_at,
      outboxId:r.outbox_id, queuedAt:r.queued_at, delivery:r.dispatch_status, receiptAt:receipt,
      draftToProposalMs:ms(completed,first), reviewMs:ms(first,r.decided_at),
      versionReviewMs:ms(r.requested_at,r.decided_at),
      dispatchWaitMs:ms(r.queued_at,runs[0]?.claimed_at), dispatchThroughReceiptMs:ms(runs[0]?.claimed_at,receipt),
      endToEndMs:ms(ingress,receipt), attempts:runs,
    };
  });
  return {
    ticketId, traces, state:ticket.state, operationId:ticket.operation_id, receivedAt:ingress,
    admittedAt:ticket.created_at, admissionMs:ms(ingress,ticket.created_at),
    queueMs:ms(ticket.created_at,started),analysisThroughDraftMs:ms(started,completed),
    events:events.map(e=>({event:e.event_type,at:e.created_at})), actions,
  };
}

// All newly instrumented signed webhook tickets with analysis started, including unresolved ones.
// Multiple proposals per ticket are possible. Count outcomes by action and takeovers by distinct ticket.
export function feedbackSummary(storage: DurableObjectStorage) {
  const row = storage.sql.exec<Row>(
    "WITH cohort AS (SELECT DISTINCT e.ticket_id FROM ticket_events e WHERE e.event_type='ticket_created' AND json_extract(e.data_json,'$.ingressAt') IS NOT NULL AND EXISTS(SELECT 1 FROM ticket_events s WHERE s.ticket_id=e.ticket_id AND s.event_type='analysis_submitted')) " +
    "SELECT count(DISTINCT c.ticket_id) AS total, count(DISTINCT CASE WHEN r.outcome='taken_over' THEN c.ticket_id END) AS taken, " +
    "count(DISTINCT CASE WHEN r.outcome IN ('approved_direct','approved_edited','rejected','taken_over') THEN c.ticket_id END) AS resolved, "+
    "count(CASE WHEN r.outcome='approved_direct' THEN 1 END) AS direct, count(CASE WHEN r.outcome='approved_edited' THEN 1 END) AS edited, "+
    "count(CASE WHEN r.outcome='rejected' THEN 1 END) AS rejected, count(CASE WHEN r.outcome='taken_over' THEN 1 END) AS takeover "+
    "FROM cohort c LEFT JOIN approvals a ON a.ticket_id=c.ticket_id LEFT JOIN review_events r ON r.approval_id=a.approval_id"
  ).toArray()[0];
  const total = Number(row.total);
  return { scope:"instrumented_webhook_analysis_tickets",tickets:total,
    unresolved:total-Number(row.resolved),takeoverTickets:row.taken,
    takeoverRate:total ? Number(row.taken)/total : null,
    decisions:{approved_direct:row.direct,approved_edited:row.edited,rejected:row.rejected,taken_over:row.takeover} };
}
