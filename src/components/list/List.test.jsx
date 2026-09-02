import { describe, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import List from "./List.jsx";

// A list with nothing in it used to render nothing at all: a search with no
// matches left blank space under the filter, and the profile's empty
// sections were a heading over white. What it says depends on why it's
// empty, which is the caller's business, so the copy is a prop.

const POST = {
  id: "p1",
  title: "Bright 2-bed in Kilimani",
  images: [],
  bedroom: 2,
  bathroom: 1,
  price: 65000,
  city: "Nairobi",
  suburb: "Kilimani",
  latitude: "-1.29",
  longitude: "36.78",
};

function renderList(props = {}) {
  render(
    <MemoryRouter>
      <List posts={[]} {...props} />
    </MemoryRouter>,
  );
}

describe("List", () => {
  test("says so when there's nothing to show", () => {
    renderList();
    expect(screen.getByText("No listings matched")).toBeInTheDocument();
    expect(
      screen.getByText(/Try a different area, a wider price range/),
    ).toBeInTheDocument();
  });

  test("lets the caller say why it's empty", () => {
    // The profile's own sections aren't failed searches.
    renderList({
      emptyTitle: "Nothing saved yet",
      emptyMessage: "Save a listing from its page and it'll be waiting here.",
    });
    expect(screen.getByText("Nothing saved yet")).toBeInTheDocument();
    expect(screen.queryByText("No listings matched")).toBeNull();
  });

  test("shows cards, and no empty message, when there are posts", () => {
    renderList({ posts: [POST] });
    expect(screen.getByText("Bright 2-bed in Kilimani")).toBeInTheDocument();
    expect(screen.queryByText("No listings matched")).toBeNull();
  });

  test("keeps the pager reachable on an empty page of a paginated list", () => {
    // Landing on page 3 of a result set that shrank leaves nothing to show;
    // the controls are the way back to a page that has something on it.
    renderList({ page: 3, totalPages: 4, onPageChange: () => {} });
    expect(screen.getByText("No listings matched")).toBeInTheDocument();
    expect(screen.getByText(/Page/)).toBeInTheDocument();
  });
});
