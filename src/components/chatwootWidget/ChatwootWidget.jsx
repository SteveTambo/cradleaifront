import { useContext, useEffect } from "react";
import { AuthContext } from "../../context/AuthContext";
import apiRequest from "../../lib/apiRequest";
import "./chatwootOverrides.scss";

// Loads the Chatwoot website widget script once, site-wide, and links it to
// the logged-in Cradle user (name/email + a server-issued identity hash so
// visitors can't be impersonated). Configure via .env:
//   VITE_CHATWOOT_BASE_URL      e.g. https://chat.yourdomain.com
//   VITE_CHATWOOT_WEBSITE_TOKEN the inbox's website token (Inbox settings)

const baseUrl = import.meta.env.VITE_CHATWOOT_BASE_URL;
const websiteToken = import.meta.env.VITE_CHATWOOT_WEBSITE_TOKEN;

function loadScript(onLoad) {
  if (document.getElementById("chatwoot-sdk")) {
    onLoad();
    return;
  }

  const script = document.createElement("script");
  script.id = "chatwoot-sdk";
  script.src = `${baseUrl}/packs/js/sdk.js`;
  script.async = true;
  script.defer = true;
  script.onload = onLoad;
  document.body.appendChild(script);
}

export default function ChatwootWidget() {
  const { currentUser } = useContext(AuthContext);

  useEffect(() => {
    if (!baseUrl || !websiteToken) {
      console.warn(
        "[chatwoot] VITE_CHATWOOT_BASE_URL / VITE_CHATWOOT_WEBSITE_TOKEN not set, widget disabled",
      );
      return;
    }

    // Must be set before the SDK script runs — it reads this on load.
    // hideMessageBubble keeps the widget invisible until we explicitly
    // reveal it below — otherwise, on some reloads, Chatwoot's own
    // container briefly renders in its unstyled default spot (top-right)
    // before its script finishes applying `position: "left"`, showing as
    // a flash of a dark box before it settles into place.
    window.chatwootSettings = {
      position: "left", // "left" or "right"
      locale: "en",
      type: "standard", // "standard" or "expanded_bubble"
      hideMessageBubble: true,
    };

    loadScript(() => {
      window.chatwootSDK?.run({
        websiteToken,
        baseUrl,
      });
    });

    const revealBubble = () => {
      window.$chatwoot?.toggleBubbleVisibility("show");
    };

    if (window.$chatwoot) {
      revealBubble();
    } else {
      window.addEventListener("chatwoot:ready", revealBubble, { once: true });
      return () =>
        window.removeEventListener("chatwoot:ready", revealBubble);
    }
  }, []);

  // Keep the widget's iframe inside the visible screen on iOS standalone.
  //
  // The widget UI (including its own close/back button) is rendered INSIDE
  // that iframe by Chatwoot's own servers — cross-origin content we can't
  // restyle. All we control from here is the iframe's own box: its
  // position and size on our page. On mobile, Chatwoot expands that iframe
  // to cover the screen, positioned/sized off window.innerHeight — which,
  // in an iOS Home Screen app, includes the area behind the notch/Dynamic
  // Island and the home indicator (there's no Safari chrome left to absorb
  // it). So we pin the iframe's top/height to the actual safe area
  // ourselves, directly, instead of guessing Chatwoot's internal CSS class
  // names (a previous attempt at a stylesheet-only fix relied on a
  // "woot-widget--expanded" class that turned out not to be real, so it
  // never matched anything).
  //
  // A MutationObserver re-applies this any time Chatwoot's own script
  // touches the iframe again (e.g. on open/close, resize), since a
  // one-time fix would just get overwritten by their next style update.
  useEffect(() => {
    if (!baseUrl || !websiteToken) return;

    const applySafeArea = () => {
      const iframe =
        document.getElementById("chatwoot_live_chat_widget") ||
        document.querySelector(`iframe[src*="${baseUrl}"]`);

      if (!iframe) return;

      iframe.style.setProperty(
        "top",
        "env(safe-area-inset-top, 0px)",
        "important",
      );
      iframe.style.setProperty(
        "max-height",
        "calc(100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px))",
        "important",
      );
    };

    applySafeArea();

    // Catches: the iframe being created/replaced, and Chatwoot's script
    // rewriting its style/class attributes when the widget opens or resizes.
    const observer = new MutationObserver(applySafeArea);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["style", "class"],
    });

    window.addEventListener("resize", applySafeArea);
    window.addEventListener("orientationchange", applySafeArea);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", applySafeArea);
      window.removeEventListener("orientationchange", applySafeArea);
    };
  }, []);

  // Once the widget is ready and we know who's logged in, identify them so
  // their chat history follows them across devices/sessions.
  useEffect(() => {
    if (!baseUrl || !websiteToken) return;

    const identify = async () => {
      if (!window.$chatwoot || !currentUser) return;

      try {
        const { data } = await apiRequest.get("/chatwoot/identify-hash");
        window.$chatwoot.setUser(currentUser.id, {
          name: currentUser.username,
          email: currentUser.email,
          identifier_hash: data.identifierHash,
        });
      } catch {
        // Identity validation isn't configured server-side yet — fine,
        // the widget still works, just without a signed identity.
        window.$chatwoot.setUser(currentUser.id, {
          name: currentUser.username,
          email: currentUser.email,
        });
      }
    };

    if (window.$chatwoot) {
      identify();
    } else {
      window.addEventListener("chatwoot:ready", identify, { once: true });
      return () => window.removeEventListener("chatwoot:ready", identify);
    }
  }, [currentUser]);

  return null;
}
