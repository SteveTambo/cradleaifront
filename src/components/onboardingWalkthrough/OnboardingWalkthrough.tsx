import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./onboardingWalkthrough.scss";
import { useWalkthroughStore } from "../../lib/walkthroughStore";
import { AuthContext } from "../../context/AuthContext";

// Small line icons drawn in the same stroke style already used elsewhere in
// the app (see the show/hide password icons in register.jsx) so the tour
// feels native to Cradle instead of a bolted-on third-party widget.
const icons = {
  welcome: (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M4 11.5 12 4l8 7.5M6 10v9h12v-9"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M10 19v-5h4v5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  search: (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="10.5" cy="10.5" r="6.5" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M20 20l-4.5-4.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  ),
  filter: (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M4 6h16M7 12h10M10 18h4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="8" cy="6" r="1.6" fill="currentColor" />
      <circle cx="16" cy="12" r="1.6" fill="currentColor" />
      <circle cx="12" cy="18" r="1.6" fill="currentColor" />
    </svg>
  ),
  heart: (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M12 20.2s-7.6-4.6-9.6-9C.9 7.9 2.6 4.5 6 4c2-.3 3.7.7 6 3 2.3-2.3 4-3.3 6-3 3.4.5 5.1 3.9 3.6 7.2-2 4.4-9.6 9-9.6 9z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  ),
  chat: (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M4 5h16v11H9l-4 4V5z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M8 9.5h8M8 12.5h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  ),
  wallet: (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M3 7.5A2.5 2.5 0 0 1 5.5 5h11A2.5 2.5 0 0 1 19 7.5V8H5.5A2.5 2.5 0 0 1 3 5.5v2z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M3 8h15a3 3 0 0 1 3 3v6a2 2 0 0 1-2 2H6a3 3 0 0 1-3-3V8z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="16.5" cy="14" r="1.4" fill="currentColor" />
    </svg>
  ),
  done: (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M8 12.5l2.5 2.5L16 9.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
};

// Each step is intentionally short — this is read on a phone screen, thumb
// on the "Next" button, not a manual. One idea, one action, per card.
const STEPS = [
  {
    icon: "welcome",
    title: "Welcome to Cradle",
    body: "Find furnished or unfurnished rentals in a few taps. Here's how to get around — it only takes a minute.",
    accent: "#6c3ce9",
  },
  {
    icon: "search",
    title: "Search in seconds",
    body: "From the home screen, choose furnished or unfurnished, drop in a city and price range, then tap search.",
    accent: "#2b8ce0",
  },
  {
    icon: "filter",
    title: "Filter and explore",
    body: "On the listings page, narrow results by bedrooms, property type or price — or switch to the map to browse by area.",
    accent: "#2b8ce0",
  },
  {
    icon: "heart",
    title: "Save your favorites",
    body: "Tap \u201cSave the Place\u201d on any listing to bookmark it. Everything you save shows up on your Profile.",
    accent: "#e0527a",
  },
  {
    icon: "chat",
    title: "Message owners directly",
    body: "Tap the chat icon on a listing to message the owner right inside Cradle — no need to leave the app.",
    accent: "#2b8ce0",
  },
  {
    icon: "wallet",
    title: "Connect your wallet",
    body: "Link a Phantom or Solflare wallet from the top bar to see your $HBX balance and unlock chats.",
    accent: "#ff8c00",
  },
  {
    icon: "done",
    title: "You're all set",
    body: "Have a place to rent out? Add it from your Profile. You can replay this tour anytime from the menu.",
    accent: "#fece51",
  },
];

const SWIPE_THRESHOLD = 55;

function OnboardingWalkthrough() {
  const isOpen = useWalkthroughStore((s) => s.isOpen);
  const step = useWalkthroughStore((s) => s.step);
  const next = useWalkthroughStore((s) => s.next);
  const back = useWalkthroughStore((s) => s.back);
  const goTo = useWalkthroughStore((s) => s.goTo);
  const finishStep = useWalkthroughStore((s) => s.finish);

  const { currentUser } = useContext(AuthContext);
  // Wraps the store's finish() so every call site here automatically
  // writes the "seen it" flag against whoever is currently signed in
  // (or the shared guest slot if no one is). Memoized so the keydown
  // effect below (which depends on it) doesn't tear down and re-add its
  // listener on every render -- only when finishStep or the signed-in
  // user actually changes.
  const finish = useCallback(
    () => finishStep(currentUser?.id),
    [finishStep, currentUser?.id],
  );

  const navigate = useNavigate();
  const dialogRef = useRef(null);
  const touchStartX = useRef(null);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const lastIndex = STEPS.length - 1;
  const clampedStep = Math.min(step, lastIndex);
  const current = STEPS[clampedStep];
  const isLast = clampedStep === lastIndex;

  // Lock body scroll while the tour is up, same pattern the mobile nav
  // menu already uses elsewhere in the app.
  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  // Focus the dialog on open so Escape/arrow keys work immediately without
  // requiring a tap first, and so screen readers announce it right away.
  useEffect(() => {
    if (isOpen) dialogRef.current?.focus();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") finish();
      if (e.key === "ArrowRight") {
        if (isLast) finish();
        else next();
      }
      if (e.key === "ArrowLeft") back();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isLast, next, back, finish]);

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
    setIsDragging(true);
  };

  const handleTouchMove = (e) => {
    if (touchStartX.current === null) return;
    const delta = e.touches[0].clientX - touchStartX.current;
    // Resist dragging further past the first/last card so it doesn't feel
    // like it's flying off into nothing.
    const atStart = clampedStep === 0 && delta > 0;
    const atEnd = isLast && delta < 0;
    setDragOffset(atStart || atEnd ? delta / 3 : delta);
  };

  const handleTouchEnd = () => {
    if (dragOffset <= -SWIPE_THRESHOLD && !isLast) {
      next();
    } else if (dragOffset >= SWIPE_THRESHOLD && clampedStep > 0) {
      back();
    }
    setDragOffset(0);
    setIsDragging(false);
    touchStartX.current = null;
  };

  const handlePrimaryAction = () => {
    if (isLast) finish();
    else next();
  };

  const handleAddListing = () => {
    finish();
    navigate("/add");
  };

  // Precompute a light tint of the active step's accent color for the icon
  // badge background (accent at ~14% opacity over white).
  const badgeStyle = useMemo(
    () => ({
      "--accent": current.accent,
    }),
    [current.accent],
  );

  if (!isOpen) return null;

  return (
    <div className="onboardingOverlay">
      <div className="onboardingBackdrop" onClick={finish} aria-hidden="true" />
      <div
        className="onboardingDialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-title"
        tabIndex={-1}
        ref={dialogRef}
        style={badgeStyle}
      >
        <button
          type="button"
          className="onboardingSkip"
          onClick={finish}
          aria-label="Skip walkthrough"
        >
          Skip
        </button>

        <div
          className="onboardingCard"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          style={{
            transform: `translateX(${dragOffset}px)`,
            transition: isDragging ? "none" : "transform 0.25s ease",
          }}
        >
          <div className="iconBadge">{icons[current.icon]}</div>
          <h2 id="onboarding-title">{current.title}</h2>
          <p>{current.body}</p>

          {isLast && (
            <button
              type="button"
              className="onboardingSecondaryAction"
              onClick={handleAddListing}
            >
              Add a listing now
            </button>
          )}
        </div>

        <div className="onboardingDots" role="tablist" aria-label="Walkthrough progress">
          {STEPS.map((s, i) => (
            <button
              key={s.title}
              type="button"
              role="tab"
              aria-selected={i === clampedStep}
              aria-label={`Go to step ${i + 1}: ${s.title}`}
              className={`dot ${i === clampedStep ? "active" : ""}`}
              onClick={() => goTo(i)}
            />
          ))}
        </div>

        <div className="onboardingActions">
          <button
            type="button"
            className="backBtn"
            onClick={back}
            disabled={clampedStep === 0}
          >
            Back
          </button>
          <button type="button" className="nextBtn" onClick={handlePrimaryAction}>
            {isLast ? "Get started" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default OnboardingWalkthrough;
