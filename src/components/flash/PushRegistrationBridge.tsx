"use client";

import { useEffect } from "react";

import { registerNativePush, subscribeWebPush } from "@/lib/notifications/client";

export function PushRegistrationBridge() {
  useEffect(() => {
    // Push registration is not on the critical path. Defer it until the first
    // paint and only pull Firebase into memory when alerts are already allowed.
    const timer = window.setTimeout(() => {
      void registerNativePush();
      void subscribeWebPush(false);
      if ("Notification" in window && Notification.permission === "granted") {
        void import("@/lib/notifications/firebase")
          .then(({ registerFirebasePush }) => registerFirebasePush())
          .catch(() => undefined);
      }
    }, 1500);

    return () => window.clearTimeout(timer);
  }, []);
  return null;
}
