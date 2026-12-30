"use client";

import { useEffect } from "react";

import { useSession } from "@/lib/auth/session";
import {
  nativePushActive,
  registerNativePush,
  subscribeWebPush,
} from "@/lib/notifications/client";

export function PushRegistrationBridge() {
  const { user, loading } = useSession();
  const userId = user?.id ?? null;

  useEffect(() => {
    if (loading || !userId) return;
    // Push registration is not on the critical path. Defer it until the first
    // paint and only pull Firebase into memory when alerts are already allowed.
    const timer = window.setTimeout(() => {
      if (nativePushActive()) {
        void registerNativePush();
        return;
      }
      void subscribeWebPush(false);
      if ("Notification" in window && Notification.permission === "granted") {
        void import("@/lib/notifications/firebase")
          .then(({ registerFirebasePush }) => registerFirebasePush())
          .catch(() => undefined);
      }
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [loading, userId]);
  return null;
}
