import { useEffect, useState } from "react";

// Subscribes to a CSS media query from JS, for the cases where a layout
// decision has to be made in the component rather than in the stylesheet —
// i.e. when something shouldn't just be hidden at a breakpoint, but never
// mounted or downloaded at all (listPage's map, which is display:none below
// the desktop layout yet was still pulling Leaflet onto every phone).
//
// Returns false until mounted so the first render is stable, then settles to
// the real answer; anything using it should be safe to render either way.
export function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia(query).matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const list = window.matchMedia(query);
    const onChange = (e) => setMatches(e.matches);
    setMatches(list.matches);
    // addListener is the pre-Safari-14 spelling; still worth keeping since
    // this app ships inside a WebView whose version isn't ours to choose.
    if (list.addEventListener) list.addEventListener("change", onChange);
    else list.addListener(onChange);
    return () => {
      if (list.removeEventListener) list.removeEventListener("change", onChange);
      else list.removeListener(onChange);
    };
  }, [query]);

  return matches;
}
