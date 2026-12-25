export interface StagePort {
  show(feature: string | undefined, stageId: string | undefined): Promise<void>;
  hide(): void;
  openStep(feature: string, stageId: string, stepId: string): Promise<void>;
  openDiff(feature: string, stageId: string): Promise<void>;
}
