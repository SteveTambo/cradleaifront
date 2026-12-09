import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "./infoTooltip.scss";

const GAP = 8; // space between the badge and the popover
const VIEWPORT_MARGIN = 12; // never render flush against the screen edge

/**
 * variant: "default" — small gradient "i" bubble (used next to the
 *          "Messages" header for the assistant prompt tips).
 *          "dot"     — minimal small dot, the style most apps use for a
 *          lightweight inline info hint (used next to Token Balance).
 */
function InfoTooltip({ label, children, variant = "default" }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const badgeRef = useRef(null);
  const popoverRef = useRef(null);

  // Two-pass placement: render off-screen first so we can measure the
  // popover's real rendered size, then place it for real relative to the
  // badge — flipping above/below and clamping left/right so it always
  // stays fully inside the viewport regardless of where the badge sits.
  useLayoutEffect(() => {
    if (!open) return;

    setPos({ top: -9999, left: -9999, visibility: "hidden" });

    const raf = requestAnimationFrame(() => {
      const badgeRect = badgeRef.current?.getBoundingClientRect();
      const popRect = popoverRef.current?.getBoundingClientRect();
      if (!badgeRect || !popRect) return;

      const vw = window.innerWidth;
      const vh = window.innerHeight;

      const spaceBelow = vh - badgeRect.bottom;
      const spaceAbove = badgeRect.top;
      const openUpward =
        spaceBelow < popRect.height + GAP && spaceAbove > spaceBelow;

      let top = openUpward
        ? badgeRect.top - popRect.height - GAP
        : badgeRect.bottom + GAP;
      top = Math.min(
        Math.max(top, VIEWPORT_MARGIN),
        vh - popRect.height - VIEWPORT_MARGIN,
      );

      let left = badgeRect.left;
      left = Math.min(
        Math.max(left, VIEWPORT_MARGIN),
        vw - popRect.width - VIEWPORT_MARGIN,
      );

      setPos({ top, left, visibility: "visible" });
    });

    return () => cancelAnimationFrame(raf);
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (e) => {
      if (
        badgeRef.current?.contains(e.target) ||
        popoverRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    };
    // Closing on scroll (rather than re-measuring) keeps this cheap and
    // avoids jitter — these are short-lived tips, not persistent UI.
    const handleDismiss = () => setOpen(false);

    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("scroll", handleDismiss, true);
    window.addEventListener("resize", handleDismiss);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("scroll", handleDismiss, true);
      window.removeEventListener("resize", handleDismiss);
    };
  }, [open]);

  return (
    <span className={`infoTooltip infoTooltip--${variant}`}>
      <button
        type="button"
        ref={badgeRef}
        className="infoTooltipBadge"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        {variant === "default" && "i"}
      </button>
      {open &&
        createPortal(
          <div
            ref={popoverRef}
            className="infoTooltipPopover"
            role="tooltip"
            style={
              pos
                ? { top: pos.top, left: pos.left, visibility: pos.visibility }
                : { visibility: "hidden" }
            }
          >
            {children}
          </div>,
          document.body,
        )}
    </span>
  );
}

export default InfoTooltip;
