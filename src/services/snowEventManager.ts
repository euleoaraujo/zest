type SnowLandingListener = (xPercent: number, cardLevel: 1 | 2) => void;
type SnowStopListener = () => void;

class SnowEventManager {
  private landingListeners: Set<SnowLandingListener> = new Set();
  private stopListeners: Set<SnowStopListener> = new Set();
  private isStopped: boolean = false;

  subscribe(listener: SnowLandingListener): () => void {
    if (this.isStopped) return () => {};
    this.landingListeners.add(listener);
    return () => {
      this.landingListeners.delete(listener);
    };
  }

  subscribeStop(listener: SnowStopListener): () => void {
    if (this.isStopped) {
      listener();
      return () => {};
    }
    this.stopListeners.add(listener);
    return () => {
      this.stopListeners.delete(listener);
    };
  }

  emitLand(xPercent: number, cardLevel: 1 | 2) {
    if (this.isStopped) return;
    this.landingListeners.forEach((listener) => {
      try {
        listener(xPercent, cardLevel);
      } catch (err) {
        // Ignora erros para manter estabilidade
      }
    });
  }

  emitStop() {
    this.isStopped = true;
    this.landingListeners.clear();
    this.stopListeners.forEach((listener) => {
      try {
        listener();
      } catch (err) {
        // Ignora erros
      }
    });
  }

  reset() {
    this.isStopped = false;
    this.landingListeners.clear();
    this.stopListeners.clear();
  }
}

export const snowEventManager = new SnowEventManager();
