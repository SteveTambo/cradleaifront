import { useContext, useEffect } from "react";
import { AuthContext } from "../../context/AuthContext";
import apiRequest from "../../lib/apiRequest";

// Loads the Chatwoot website widget script once, site-wide, and links it to
// the logged-in Cradle user (name/email + a server-issued identity hash so
// visitors can't be impersonated). Configure via .env:
//   VITE_CHATWOOT_BASE_URL      e.g. https://chat.yourdomain.com
//   VITE_CHATWOOT_WEBSITE_TOKEN the inbox's website token (Inbox settings)
//
// Desktop only — see MOBILE_BREAKPOINT below. On iOS, Chatwoot's mobile
// widget renders full-screen and positions itself off window.innerHeight,
// which doesn't account for the notch/home-indicator area once the app is
// running full-screen from the Home Screen. That left the widget's own
// header and close button (both rendered inside Chatwoot's iframe, so not
// something we can restyle) partly off-screen with no reliable way to fix
// from the outside. Simplest correct fix: don't show it on mobile.

const baseUrl = import.meta.env.VITE_CHATWOOT_BASE_URL;
const websiteToken = import.meta.env.VITE_CHATWOOT_WEBSITE_TOKEN;

// Matches the `sm` breakpoint in src/responsive.scss.
const MOBILE_BREAKPOINT = "(max-width: 767px)";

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

    if (window.matchMedia(MOBILE_BREAKPOINT).matches) {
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
