import { Link } from "react-router-dom";

// Shared by Chat.jsx (the full Messages page) and AssistantWidget.jsx (the
// floating launcher) — both render the exact same message shapes coming
// back from cradleaiback (plain text, or Urus's bot replies, which embed
// "• " bullet lists, "— View listing: /id" links, and "/list?..." filtered-
// search links as plain text markers rather than real markup). Extracted
// here instead of duplicated so the two surfaces can never drift apart on
// how a reply renders.

// Renders one "chunk" of text — either a plain sentence, or a single
// listing entry (text + optional "View Property Details" button).
function renderChunk(chunk, key) {
  const trimmed = chunk.trim();
  if (!trimmed) return null;

  if (trimmed.includes("— View listing:")) {
    const [listingText, rest] = trimmed.split("— View listing:");
    const urlMatch = rest?.match(/(\/(?:c[a-z0-9]+|[a-z0-9-]+))/i);
    const url = urlMatch ? urlMatch[1] : null;

    return (
      <div key={key} className="messageChunk">
        <span>{listingText.trim()}</span>
        {url && (
          <div style={{ marginTop: "6px" }}>
            <Link to={url} className="listingLinkBtn">
              <span>🏠 View Property Details</span>
              <span>➔</span>
            </Link>
          </div>
        )}
      </div>
    );
  }

  return (
    <div key={key} className="messageChunk">
      {trimmed}
    </div>
  );
}

export function renderMessageText(text) {
  if (!text) return null;
  const lines = text.split("\n");
  const nodes = [];
  let key = 0;

  lines.forEach((line) => {
    // 1. "How do I…" answers end with a line pointing at the page that
    // answers them (cradleaiback's HOW_TO_TOPICS emits "— Go to <label>:
    // <url>"). Matched before the /list rule below, or "— Go to Listings:
    // /list" would come out as the filtered-search button and lose its
    // label. A line that doesn't match falls through and renders as the
    // plain sentence it already reads as.
    const pageLinkMatch = line.match(/^—\s*Go to (.+?):\s*(\/[\w/-]*)\s*$/);
    if (pageLinkMatch) {
      const [, label, url] = pageLinkMatch;
      nodes.push(
        <div key={key++} className="pageLinkWrap">
          <Link to={url} className="pageLinkBtn">
            <span>{label}</span>
            <span>➔</span>
          </Link>
        </div>,
      );
      return;
    }

    // 2. Long filter URL button replacement — its own line, own button.
    if (line.includes("/list")) {
      const listMatch = line.match(/(\/list\?[^\s]+|\/list\b)/);
      if (listMatch) {
        const url = listMatch[1];
        nodes.push(
          <div key={key++} className="filterLinkWrap">
            <Link to={url} className="filterLinkBtn">
              <span>🔍 Open Filtered Listings Page</span>
              <span>➔</span>
            </Link>
          </div>,
        );
        return;
      }
    }

    // 3. Break a line into bullet items — handles both "• a • b" all on
    // one line, and a line that's just one bullet already.
    const bulletParts = line.split("•").filter((p) => p.trim());

    if (bulletParts.length > 1) {
      nodes.push(
        <ul key={key++} className="messageList">
          {bulletParts.map((part, i) => (
            <li key={i}>{renderChunk(part, `${key}-${i}`)}</li>
          ))}
        </ul>,
      );
    } else if (bulletParts.length === 1) {
      nodes.push(renderChunk(bulletParts[0], key++));
    }
  });

  return nodes;
}
