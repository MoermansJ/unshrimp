import type { ApprovalAction } from "../../../../domain/approval/approval-action.ts";

export type RequestApproval = (action: ApprovalAction) => Promise<boolean>;
