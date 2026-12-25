import type { Finding } from "../../../../usecase/port/outbound/scan-log-port/finding.ts";
import type { Scan } from "../../../../usecase/port/outbound/scan-log-port/scan.ts";

const SCAN_HOOK = "ast-grep-scan";
const REPORT = "ast-grep findings for ";
const FINDING = /^(?:error|warning)\[([\w-]+)\][\s\S]*?\n\s*\d+\s*│ (.*)$/gm;

export function readReportedScan(log: string, stepId: string, sessionId: string, time: number, file: string): Scan | undefined {
  const findings: Finding[] = [...log.matchAll(FINDING)].map(([, rule = "", text = ""]) => ({ rule, text: text.trim() }));
  return log.includes(REPORT) && findings.length > 0
    ? { id: `reported-${stepId}`, hook: SCAN_HOOK, sessionId, stepId, time, file, findings, log }
    : undefined;
}
