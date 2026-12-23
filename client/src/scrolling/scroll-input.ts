export interface ScrollInput {
  delta: number;
  steps: number;
  now: number;
  startsNew?: boolean;
  isCoasting?: boolean;
}
