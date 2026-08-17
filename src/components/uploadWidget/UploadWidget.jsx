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
    // Check if the script is already loaded
    if (!loaded) {
      const uwScript = document.getElementById("uw");
      if (!uwScript) {
        // If not loaded, create and load the script
        const script = document.createElement("script");
        script.setAttribute("async", "");
        script.setAttribute("id", "uw");
        script.src = "https://upload-widget.cloudinary.com/global/all.js";
        script.addEventListener("load", () => setLoaded(true));
        document.body.appendChild(script);
      } else {
        // If already loaded, update the state
        setLoaded(true);
      }
    }
  }, [loaded]);

  // Create the widget instance once the script is ready, not on every
  // button click — the previous version called createUploadWidget() AND
  // attached a fresh "click" listener on every single click, stacking up
  // duplicate listeners (and duplicate widget instances) the more times a
  // user opened the uploader in one session.
  useEffect(() => {
    if (!loaded) return;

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
