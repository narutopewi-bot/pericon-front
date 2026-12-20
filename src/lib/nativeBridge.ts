/**
 * Puente de Integración Nativa con la APK de Android (El Pericón)
 * Detecta y aprovecha las funciones nativas de AndroidApp inyectadas en WebView.
 */

declare global {
  interface Window {
    AndroidApp?: {
      isApk(): boolean;
      getVersion?(): string;
      getDeviceId(): string;
      vibrate(milliseconds: number): void;
      vibratePattern(patternCsv: string): void;
      showNotification(title: string, message: string, deepLink?: string): void;
      showToast(msg: string): void;
      keepScreenOn(enable: boolean): void;
      isBatteryExempt?(): boolean;
      requestBatteryExemption?(): void;
      areNotificationsEnabled?(): boolean;
      openNotificationSettings?(): void;
      getSentinelDiagnostics?(): string;
      testSentinelAlert?(): void;
      getFcmToken?(): string;
      syncFcmToken?(userId: number, username: string, isAdmin: boolean): void;
    };
  }
}

export function isApkEnvironment(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(
    window.AndroidApp?.isApk() ||
    (typeof navigator !== "undefined" && navigator.userAgent && navigator.userAgent.includes("ElPericonApp"))
  );
}

export function triggerNativeHaptic(type: 'light' | 'medium' | 'heavy' | 'turn' | 'win'): void {
  if (typeof window === "undefined") return;

  if (window.AndroidApp) {
    try {
      switch (type) {
        case 'light':
          window.AndroidApp.vibrate(15);
          break;
        case 'medium':
          window.AndroidApp.vibrate(40);
          break;
        case 'heavy':
          window.AndroidApp.vibratePattern("0,60,40,90");
          break;
        case 'turn':
          window.AndroidApp.vibratePattern("0,100,60,150");
          break;
        case 'win':
          window.AndroidApp.vibratePattern("0,50,50,50,50,150");
          break;
      }
      return;
    } catch (_) {}
  }

  // Fallback web estándar si el navegador lo permite
  if (typeof navigator !== "undefined" && navigator.vibrate) {
    try {
      switch (type) {
        case 'light':
          navigator.vibrate(15);
          break;
        case 'medium':
          navigator.vibrate(40);
          break;
        case 'heavy':
        case 'turn':
          navigator.vibrate([0, 100, 60, 150]);
          break;
        case 'win':
          navigator.vibrate([0, 50, 50, 50, 50, 150]);
          break;
      }
    } catch (_) {}
  }
}

export function showNativeNotification(title: string, message: string, deepLink?: string): void {
  if (typeof window === "undefined") return;

  if (window.AndroidApp) {
    try {
      window.AndroidApp.showNotification(title, message, deepLink || "");
      return;
    } catch (e) {
      console.warn("[NativeBridge] Error invoking showNotification", e);
    }
  }

  // Fallback en navegador con Notification API
  if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
    try {
      new Notification(title, {
        body: message,
        icon: "/icons/icon-192x192.png"
      });
    } catch (_) {}
  }
}

export function showNativeToast(msg: string): void {
  if (typeof window !== "undefined" && window.AndroidApp) {
    try {
      window.AndroidApp.showToast(msg);
    } catch (_) {}
  }
}

export function areNativeNotificationsEnabled(): boolean {
  if (typeof window !== "undefined" && window.AndroidApp?.areNotificationsEnabled) {
    try {
      return window.AndroidApp.areNotificationsEnabled();
    } catch (_) {}
  }
  return true;
}

export function openNativeNotificationSettings(): void {
  if (typeof window !== "undefined" && window.AndroidApp?.openNotificationSettings) {
    try {
      window.AndroidApp.openNotificationSettings();
    } catch (e) {
      console.warn("[NativeBridge] Error invoking openNotificationSettings", e);
    }
  }
}

export interface SentinelDiagnostics {
  running: boolean;
  isActive?: boolean;
  lastPollEpoch: number;
  secondsSinceLastPoll?: number;
  pollCount?: number;
  consecutiveErrors?: number;
  lastHttpStatus: number;
  lastPendingRecharges?: number;
  lastPendingWithdrawals?: number;
  lastError?: string;
  isBatteryExempt?: boolean;
  areNotificationsEnabled?: boolean;
  currentChannel?: string;
  version: string;
}

export function getNativeSentinelDiagnostics(): SentinelDiagnostics | null {
  if (typeof window !== "undefined" && window.AndroidApp?.getSentinelDiagnostics) {
    try {
      const raw = window.AndroidApp.getSentinelDiagnostics();
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          ...parsed,
          running: Boolean(parsed.running ?? parsed.isActive),
          lastPollEpoch: Number(parsed.lastPollEpoch ?? parsed.lastPollTimestamp ?? 0),
          lastHttpStatus: Number(parsed.lastHttpStatus ?? 0),
          version: parsed.version || "1.3.5",
        };
      }
    } catch (e) {
      console.warn("[NativeBridge] Error reading Sentinel diagnostics", e);
    }
  }
  return null;
}

export function testNativeSentinelAlert(): void {
  if (typeof window !== "undefined" && window.AndroidApp?.testSentinelAlert) {
    try {
      window.AndroidApp.testSentinelAlert();
    } catch (e) {
      console.warn("[NativeBridge] Error invoking testSentinelAlert", e);
    }
  }
}

export function requestNativeBatteryExemption(): void {
  if (typeof window !== "undefined" && window.AndroidApp?.requestBatteryExemption) {
    try {
      window.AndroidApp.requestBatteryExemption();
    } catch (e) {
      console.warn("[NativeBridge] Error invoking requestBatteryExemption", e);
    }
  }
}

export function isNativeBatteryExempt(): boolean {
  if (typeof window !== "undefined" && window.AndroidApp?.isBatteryExempt) {
    try {
      return window.AndroidApp.isBatteryExempt();
    } catch (_) {}
  }
  return true;
}

export function getNativeFcmToken(): string {
  if (typeof window !== "undefined" && window.AndroidApp?.getFcmToken) {
    try {
      return window.AndroidApp.getFcmToken() || "";
    } catch (_) {}
  }
  return "";
}

export function syncNativeFcmToken(userId: number, username: string, isAdmin: boolean): void {
  if (typeof window !== "undefined" && window.AndroidApp?.syncFcmToken) {
    try {
      window.AndroidApp.syncFcmToken(userId || 0, username || "", Boolean(isAdmin));
    } catch (e) {
      console.warn("[NativeBridge] Error invoking syncFcmToken", e);
    }
  }
}
