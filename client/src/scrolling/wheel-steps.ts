const NOTCH_WHEEL_DELTA = 120;
const STEP_PX = 100;

export function isWheelNotch(event: WheelEvent): boolean {
  const wheelDelta = Math.abs((event as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY ?? 0);
  return wheelDelta > 0 && wheelDelta % NOTCH_WHEEL_DELTA === 0;
}

export function wheelSteps(event: WheelEvent, distancePx: number): number {
  return isWheelNotch(event) ? 1 : Math.abs(distancePx) / STEP_PX;
}
