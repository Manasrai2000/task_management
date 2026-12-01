type Listener = (count: number) => void;

class LoadingBus {
  private pendingCount = 0;
  private listeners = new Set<Listener>();

  start(): () => void {
    this.pendingCount += 1;
    this.emit();
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.pendingCount = Math.max(0, this.pendingCount - 1);
      this.emit();
    };
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.pendingCount);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.pendingCount);
    }
  }
}

export const loadingBus = new LoadingBus();
