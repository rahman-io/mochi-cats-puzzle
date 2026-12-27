/**
 * Lightweight native-feel haptic vibration helper for Android/iOS WebView/PWA.
 * Gracefully no-ops on browsers that do not support the Vibration API.
 */
class HapticsEngine {
  public enabled = true;

  private pulse(pattern: number | number[]): void {
    if (!this.enabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // ignore unsupported errors
      }
    }
  }

  /** Crisp tiny click for marking X or toggling buttons */
  public light(): void {
    this.pulse(12);
  }

  /** Warm tactile thump when a cute cat drops onto a tile */
  public drop(): void {
    this.pulse([16, 22, 10]);
  }

  /** Soft double buzz when placing a cat in an invalid/blocked cell */
  public warning(): void {
    this.pulse([35, 35, 40]);
  }

  /** Cheerful celebratory rhythm on level victory */
  public victory(): void {
    this.pulse([20, 30, 20, 30, 45]);
  }
}

export const haptics = new HapticsEngine();
