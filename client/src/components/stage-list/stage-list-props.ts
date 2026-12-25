import type { StageListMessage } from "../../domain/message/stage-list-message.ts";

export interface StageListProps {
  list: StageListMessage;
  onChoose: (feature: string, stageId?: string) => void;
}
