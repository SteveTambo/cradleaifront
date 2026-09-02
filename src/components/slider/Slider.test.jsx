import { describe, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import Slider from "./Slider.jsx";

// The gallery renders one DOM for two layouts: a hero-plus-tiles grid on
// desktop, and a full-width swipe strip on mobile where every photo is an
// item. That means every photo has to be in the DOM regardless of what the
// desktop grid has room for — the count the "+N" overlay reports is what
// tells the two apart, and jsdom can check both without layout.

const photo = (n) =>
  `https://res.cloudinary.com/demo/image/upload/v1699887766/posts/p${n}.jpg`;

const photos = (n) => Array.from({ length: n }, (_, i) => photo(i + 1));

function galleryImages() {
  return document.querySelectorAll(".gallery img");
}

describe("Slider gallery", () => {
  test("renders nothing without photos", () => {
    const { container } = render(<Slider images={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  test("renders every photo, not just the five the desktop grid shows", () => {
    render(<Slider images={photos(9)} />);
    // Nine photos, nine elements — the mobile strip swipes through all of
    // them; CSS hides the surplus on desktop.
    expect(galleryImages()).toHaveLength(9);
  });

  test("counts the photos the desktop grid can't show", () => {
    render(<Slider images={photos(9)} />);
    // Hero + four tiles = five shown, so four remain behind the overlay.
    expect(screen.getByText("+4")).toBeInTheDocument();
  });

  test("no overlay when every photo fits the grid", () => {
    render(<Slider images={photos(5)} />);
    expect(screen.queryByText(/^\+\d+$/)).toBeNull();
  });

  test("asks Cloudinary for sized renditions rather than the originals", () => {
    render(<Slider images={photos(3)} />);
    const [hero, ...tiles] = galleryImages();
    expect(hero.getAttribute("src")).toContain("/f_auto,q_auto,c_limit,w_1200/");
    for (const tile of tiles) {
      expect(tile.getAttribute("src")).toContain("/f_auto,q_auto,c_limit,w_900/");
    }
  });

  test("offers to open the viewer, starting from the photo in view", () => {
    render(<Slider images={photos(4)} />);
    const button = screen.getByRole("button", { name: "View all 4 photos" });
    // Both labels live in the button; CSS shows whichever the layout wants.
    expect(button).toHaveTextContent("View all 4 photos");
    expect(button).toHaveTextContent("1 / 4");
  });

  test("a single photo needs no viewer affordance", () => {
    render(<Slider images={photos(1)} />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(galleryImages()).toHaveLength(1);
  });
});
