//random-state 3×3 scrambles from cubing.js, with the next one prepared ahead of time
export type Generator = () => Promise<string>;

const cubingGenerator: Generator = async () => {
  const { randomScrambleForEvent } = await import("cubing/scramble");
  return (await randomScrambleForEvent("333")).toString();
};

export class ScrambleQueue {
  private ready: Promise<string> | null = null;
  constructor(private generate: Generator = cubingGenerator) {}
  prepare() {
    if (this.ready) return;
    this.ready = this.generate();
    this.ready.catch(() => {});
  }
  async take(): Promise<string> {
    this.prepare();
    const mine = this.ready!;
    this.ready = null;
    try {
      return await mine;
    } finally {
      this.prepare();
    }
  }
}

export const scrambles = new ScrambleQueue();
