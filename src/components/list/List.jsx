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
}) {
  const [currentPage, setCurrentPage] = useState(1);
  const listRef = useRef(null);

  const totalPages = Math.max(1, Math.ceil(posts.length / perPage));

  // Whenever the underlying post count changes (new filter results, a fresh
  // profile load, a post added/removed, etc.) snap back to page 1 rather
  // than stranding the user on a page that may no longer exist. Keyed on
  // length rather than the array itself — callers may pass a brand-new
  // array reference (e.g. built with .filter()) on every render even when
  // the actual items haven't changed, and we don't want that to bounce the
  // user back to page 1 while they're browsing.
  useEffect(() => {
    setCurrentPage(1);
  }, [posts.length]);

  const startIndex = (currentPage - 1) * perPage;
  const visiblePosts = posts.slice(startIndex, startIndex + perPage);

  const handlePageChange = (page) => {
    setCurrentPage(page);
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
