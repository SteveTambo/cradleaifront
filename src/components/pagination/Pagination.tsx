import "./pagination.scss";

function PrevIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="15 18 9 12 15 6" />
    </svg>
  );
}

function NextIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="9 18 15 12 9 6" />
    </svg>
  );
}

// Builds a compact page list like [1, "...", 4, 5, 6, "...", 12], always
// keeping the first and last page visible plus a small window around the
// current page so the control doesn't grow unbounded with large result sets.
function getPageNumbers(current, total) {
  const pages = [1];
  const windowStart = Math.max(2, current - 1);
  const windowEnd = Math.min(total - 1, current + 1);

  if (windowStart > 2) pages.push("...");
  for (let i = windowStart; i <= windowEnd; i++) pages.push(i);
  if (windowEnd < total - 1) pages.push("...");
  if (total > 1) pages.push(total);

  return pages;
}

function Pagination({ currentPage, totalPages, onPageChange }) {
  if (!totalPages || totalPages <= 1) return null;

  const pages = getPageNumbers(currentPage, totalPages);

  const goTo = (page) => {
    if (page < 1 || page > totalPages || page === currentPage) return;
    onPageChange(page);
  };

  return (
    <nav className="pagination" aria-label="Pagination">
      <button
        type="button"
        className="pageNavButton"
        onClick={() => goTo(currentPage - 1)}
        disabled={currentPage === 1}
        aria-label="Previous page"
      >
        <PrevIcon />
      </button>

      <div className="pageNumbers">
        {pages.map((p, i) =>
          p === "..." ? (
            <span className="pageDots" key={`dots-${i}`} aria-hidden="true">
              &hellip;
            </span>
          ) : (
            <button
              type="button"
              key={p}
              className={`pageNumberButton ${p === currentPage ? "active" : ""}`}
              onClick={() => goTo(p)}
              aria-current={p === currentPage ? "page" : undefined}
              aria-label={`Page ${p}`}
            >
              {p}
            </button>
          ),
        )}
      </div>

      <span className="pageStatus">
        Page <b>{currentPage}</b> of {totalPages}
      </span>

      <button
        type="button"
        className="pageNavButton"
        onClick={() => goTo(currentPage + 1)}
        disabled={currentPage === totalPages}
        aria-label="Next page"
      >
        <NextIcon />
      </button>
    </nav>
  );
}

export default Pagination;
