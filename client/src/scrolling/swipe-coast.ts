const WINDOW_MS = 100;
const PAUSE_MS = 150;
const SLOWER = 0.7;
const FASTER = 1.4;
const NOISE_PX = 4;

export class SwipeCoast {
  private movements: { at: number; distance: number }[] = [];
  private fastest = 0;
  private slowest = 0;
  private isCoasting = false;

  add(delta: number, now: number): boolean {
    const last = this.movements.at(-1);
    if (last === undefined || now - last.at >= PAUSE_MS || Math.sign(delta) !== Math.sign(last.distance)) {
      this.movements = [];
      this.fastest = 0;
      this.isCoasting = false;
    }
    this.movements = this.movements.filter(({ at }) => at > now - WINDOW_MS);
    this.movements.push({ at: now, distance: delta });

    const speed = this.movements.reduce((total, { distance }) => total + Math.abs(distance), 0);
    if (!this.isCoasting) {
      this.fastest = Math.max(this.fastest, speed);
      this.slowest = speed;
      this.isCoasting = speed < this.fastest * SLOWER;
      return this.isCoasting;
    }
    this.slowest = Math.min(this.slowest, speed);
    if (speed > this.slowest * FASTER + NOISE_PX) {
      this.fastest = speed;
      this.isCoasting = false;
    }
    return this.isCoasting;
  }
}
