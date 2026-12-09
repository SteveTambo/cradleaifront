import { useEffect, useRef, useState } from "react";
import "./list.scss";
import Card from "../card/Card";
import Pagination from "../pagination/Pagination";

function List({
  posts,
  perPage = 5,
  showDeleteButton = false,
  onDeleted,
  showUnsaveButton = false,
  onUnsaved,
  showAvailabilityToggle = false,
  teamMembers = [],
  // Controlled/server-pagination mode: pass `page` + `totalPages` +
  // `onPageChange` when `posts` is already just the current page's worth
  // of items (e.g. fetched from a paginated API). When `page` is provided,
  // List trusts the caller for pagination state entirely instead of
  // slicing `posts` itself — the caller is responsible for fetching the
  // right page's data. Omit these three props (the profilePage usage) to
  // keep the original behavior: List takes one full array and paginates it
  // client-side.
  page,
  totalPages: controlledTotalPages,
  onPageChange,
  // What to say when there's nothing to show. The default is written for
  // the search results page; the profile passes its own, since "no listings
  // matched" is the wrong sentence for a section that's simply empty.
  emptyTitle = "No listings matched",
  emptyMessage = "Try a different area, a wider price range, or fewer bedrooms.",
}) {
  const isControlled = page !== undefined;

  const [internalPage, setInternalPage] = useState(1);
  const listRef = useRef(null);

  const currentPage = isControlled ? page : internalPage;
  const totalPages = isControlled
    ? Math.max(1, controlledTotalPages || 1)
    : Math.max(1, Math.ceil(posts.length / perPage));

  // Whenever the underlying post count changes (new filter results, a fresh
  // profile load, a post added/removed, etc.) snap back to page 1 rather
  // than stranding the user on a page that may no longer exist. Keyed on
  // length rather than the array itself — callers may pass a brand-new
  // array reference (e.g. built with .filter()) on every render even when
  // the actual items haven't changed, and we don't want that to bounce the
  // user back to page 1 while they're browsing. Only applies in
  // client-paginated mode — in controlled mode the caller (URL/loader) owns
  // what "page 1" means.
  useEffect(() => {
    if (!isControlled) setInternalPage(1);
  }, [posts.length, isControlled]);

  const visiblePosts = isControlled
    ? posts
    : posts.slice((internalPage - 1) * perPage, internalPage * perPage);

  const handlePageChange = (nextPage) => {
    if (isControlled) {
      onPageChange?.(nextPage);
    } else {
      setInternalPage(nextPage);
    }
    // Scroll back to the top of this list's cards so a page change always
    // starts the user at card one, instead of leaving them mid-scroll.
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // Rendering nothing at all was the old behaviour: a search with no
  // matches left a blank page under the filter with no explanation, and the
  // profile's empty sections were just a heading over white space.
  if (visiblePosts.length === 0) {
    return (
      <div className="listWrapper">
        <div className="listEmpty">
          <svg
            className="listEmpty__icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 10.5 12 4l9 6.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" />
            <path d="M9.5 14.5h5" />
          </svg>
          <p className="listEmpty__title">{emptyTitle}</p>
          <p className="listEmpty__message">{emptyMessage}</p>
        </div>
        {/* Kept below the message: on a server-paginated list you can land
            on a page that no longer has anything on it, and the controls
            are the way back. Pagination hides itself at a single page. */}
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={handlePageChange}
        />
      </div>
    );
  }

  return (
    <div className="listWrapper">
      <div className="list" ref={listRef}>
        {visiblePosts.map((item) => (
          <Card
            key={item.id}
            item={item}
            showDeleteButton={showDeleteButton}
            onDeleted={onDeleted}
            showUnsaveButton={showUnsaveButton}
            onUnsaved={onUnsaved}
            showAvailabilityToggle={showAvailabilityToggle}
            teamMembers={teamMembers}
          />
        ))}
      </div>
      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={handlePageChange}
      />
    </div>
  );
}

export default List;
