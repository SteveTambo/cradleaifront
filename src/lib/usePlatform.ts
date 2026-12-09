import { useState, useEffect } from "react";
import { Capacitor } from "@capacitor/core";

export function getPlatformInfo() {
  if (typeof window === "undefined") {
    return { isPWA: false, isMobile: false, isMobileWeb: false };
  }

  const isCapacitorAndroid =
    Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";

  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true ||
    (document.referrer && document.referrer.startsWith("android-app://"));

  const isPwaEnv = isCapacitorAndroid || isStandalone;

  const userAgentMobile =
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent,
    );
  const isSmallScreen = window.innerWidth <= 767;
  const isMobileEnv = userAgentMobile || isSmallScreen;

  return {
    isPWA: isPwaEnv,
    isMobile: isMobileEnv,
    isMobileWeb: isMobileEnv && !isPwaEnv,
  };
}

export function usePlatform() {
  const [platform, setPlatform] = useState(getPlatformInfo);

  useEffect(() => {
    const handleUpdate = () => {
      setPlatform(getPlatformInfo());
    };

    window.addEventListener("resize", handleUpdate);

    const mediaQuery = window.matchMedia("(display-mode: standalone)");
    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener("change", handleUpdate);
    } else if (mediaQuery.addListener) {
      mediaQuery.addListener(handleUpdate);
    }

    return () => {
      window.removeEventListener("resize", handleUpdate);
      if (mediaQuery.removeEventListener) {
        mediaQuery.removeEventListener("change", handleUpdate);
      } else if (mediaQuery.removeListener) {
        mediaQuery.removeListener(handleUpdate);
      }
    };
  }, []);

  return platform;
}
