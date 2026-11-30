export type AdmissionInput = {
  signatureValid: boolean;
  repositoryAllowed: boolean;
  senderAllowed: boolean;
  addressedToAgent: boolean;
  proactiveRuleMatched?: boolean;
  proactiveMode?: "off" | "dry_run" | "auto";
};

export type AdmissionDecision =
  | { direction: "accept"; reason: string }
  | { direction: "reject"; reason: string }
  | { direction: "ignore"; reason: string }
  | { direction: "dry_run"; reason: string };

export function decideAdmission(input: AdmissionInput): AdmissionDecision {
  if (!input.signatureValid) {
    return { direction: "reject", reason: "invalid_webhook_signature" };
  }
  if (!input.repositoryAllowed) {
    return { direction: "reject", reason: "repository_not_allowed" };
  }

  if (input.addressedToAgent) {
    return input.senderAllowed
      ? { direction: "accept", reason: "authorized_human_request" }
      : { direction: "reject", reason: "sender_not_allowed" };
  }

  if (input.proactiveRuleMatched) {
    if (input.proactiveMode === "auto") {
      return { direction: "accept", reason: "authorized_proactive_rule" };
    }
    if (input.proactiveMode === "dry_run") {
      return { direction: "dry_run", reason: "proactive_rule_observation" };
    }
  }

  return { direction: "ignore", reason: "not_addressed_and_no_active_rule" };
}

