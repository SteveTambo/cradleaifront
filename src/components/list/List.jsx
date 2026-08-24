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
