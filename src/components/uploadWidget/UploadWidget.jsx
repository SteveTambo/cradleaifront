import { createContext, useEffect, useRef, useState } from "react";
import "./uploadWidget.scss";

// Create a context to manage the script loading state
const CloudinaryScriptContext = createContext();

// Cloudinary's own modal close button is a known, longstanding bug on
// mobile (see e.g. community.cloudinary.com discussions of the widget
// shipping with an unreachable close button in modal mode) — its internals
// render inside the widget's own overlay, which isn't something we can
// restyle or reach with our CSS. On this app specifically it's made worse
// by Android edge-to-edge (targetSdkVersion 36 draws WebView content under
// the status bar), which pushes the widget's top edge — including its
// close button — under the system status bar entirely.
//
// Rather than fight the widget's internals, we render our OWN close button
// as a sibling element with a very high z-index (guaranteed above whatever
// z-index the widget uses for its overlay) and safe-area-aware top offset,
// and have it call the widget instance's own .close() method. This only
// needs .pageTransition's animation to not use fill-mode: forwards/both
// (it doesn't — see layout.scss) so this stays fixed to the real viewport
// rather than an animated ancestor.
const CLOSE_BUTTON_Z_INDEX = 2147483647; // max safe CSS z-index

function UploadWidget({ uwConfig, setState }) {
  const [loaded, setLoaded] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const widgetRef = useRef(null);

  useEffect(() => {
    if (loaded) return;

    // The tag being in the document doesn't mean the script has finished
    // running. Treating those as the same thing is what made this crash:
    // the second mount found the tag the first mount had just appended,
    // declared the widget ready, and called into window.cloudinary while it
    // was still undefined — taking the whole page down to the error
    // boundary. It happens every time in development (StrictMode mounts
    // twice) and can happen in production to anyone who opens this page,
    // navigates away before the script lands, and comes back.
    if (window.cloudinary) {
      setLoaded(true);
      return;
    }

    const existing = document.getElementById("uw");
    if (existing) {
      // Someone else already started it; wait for the same load event they
      // are waiting for rather than assuming it's done.
      const onLoad = () => setLoaded(true);
      existing.addEventListener("load", onLoad);
      return () => existing.removeEventListener("load", onLoad);
    }

    const script = document.createElement("script");
    script.setAttribute("async", "");
    script.setAttribute("id", "uw");
    script.src = "https://upload-widget.cloudinary.com/global/all.js";
    const onLoad = () => setLoaded(true);
    script.addEventListener("load", onLoad);
    document.body.appendChild(script);
    return () => script.removeEventListener("load", onLoad);
  }, [loaded]);

  // Create the widget instance once the script is ready, not on every
  // button click — the previous version called createUploadWidget() AND
  // attached a fresh "click" listener on every single click, stacking up
  // duplicate listeners (and duplicate widget instances) the more times a
  // user opened the uploader in one session.
  useEffect(() => {
    // Both conditions, not just the flag: a script that 200s without
    // defining window.cloudinary would otherwise throw here.
    if (!loaded || !window.cloudinary) return;

    widgetRef.current = window.cloudinary.createUploadWidget(
      uwConfig,
      (error, result) => {
        if (error) {
          console.log(error);
          return;
        }
        if (!result) return;

        if (result.event === "success") {
          setState((prev) => [...prev, result.info.secure_url]);
        }

        // Keep our custom close button's visibility in sync even when the
        // widget closes itself (e.g. autoClose after a successful upload),
        // not just when our own button triggers it.
        if (result.event === "close") {
          setIsOpen(false);
        }
      },
    );

    return () => {
      widgetRef.current?.destroy();
      widgetRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  const openWidget = () => {
    widgetRef.current?.open();
    setIsOpen(true);
  };

  const closeWidget = () => {
    widgetRef.current?.close();
    setIsOpen(false);
  };

  return (
    <CloudinaryScriptContext.Provider value={{ loaded }}>
      <button
        id="upload_widget"
        className="cloudinary-button"
        onClick={openWidget}
        // Until the script lands this button has nothing to open, and a
        // tap that silently does nothing reads as a broken app.
        disabled={!loaded}
      >
        Upload
      </button>

      {isOpen && (
        <button
          type="button"
          className="cloudinaryCloseOverride"
          style={{ zIndex: CLOSE_BUTTON_Z_INDEX }}
          onClick={closeWidget}
          aria-label="Close upload dialog"
        >
          ×
        </button>
      )}
    </CloudinaryScriptContext.Provider>
  );
}

export default UploadWidget;
export { CloudinaryScriptContext };
