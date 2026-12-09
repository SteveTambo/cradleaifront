import "./blockedBadge.scss";

// Small "Blocked" status pill — shown next to a contact's name wherever a
// blocked user shows up in chat (the inbox row and the open chat header).
// Reuses the same no-entry glyph as the Block User confirmation dialog in
// Chat.jsx, so it reads as the same action everywhere it appears. Kept
// neutral/gray on purpose: it's a status label, not another destructive
// action, so it shouldn't compete visually with the red "Block"/"Report"
// buttons.
function BlockedBadge({ className = "" }) {
  return (
    <span
      className={`blockedBadge ${className}`.trim()}
      title="You've blocked this user"
    >
      <svg
        className="blockedIcon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="10" />
        <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
      </svg>
      <span className="blockedText">Blocked</span>
    </span>
  );
}

export default BlockedBadge;
