import { describe, expect, test } from "vitest";
import { cloudinaryImage } from "./imageUrl";

const RAW =
  "https://res.cloudinary.com/demo/image/upload/v1699887766/listings/house.jpg";

describe("cloudinaryImage", () => {
  test("asks Cloudinary for a sized, auto-format rendition", () => {
    expect(cloudinaryImage(RAW, 600)).toBe(
      "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_600/v1699887766/listings/house.jpg",
    );
  });

  test("leaves a URL that already carries a transformation alone", () => {
    const transformed =
      "https://res.cloudinary.com/demo/image/upload/c_fill,w_300/v1699887766/listings/house.jpg";
    expect(cloudinaryImage(transformed, 600)).toBe(transformed);
  });

  test("passes through anything that isn't a Cloudinary delivery URL", () => {
    // Card.jsx's Pexels fallback, and the shapes a missing image can take.
    const pexels =
      "https://images.pexels.com/photos/1918291/pexels-photo-1918291.jpeg?auto=compress";
    expect(cloudinaryImage(pexels, 600)).toBe(pexels);
    expect(cloudinaryImage("/noavatar.jpg", 600)).toBe("/noavatar.jpg");
    expect(cloudinaryImage("", 600)).toBe("");
    expect(cloudinaryImage(undefined, 600)).toBe(undefined);
    expect(cloudinaryImage(null, 600)).toBe(null);
  });

  test("doesn't mistake a versioned asset path for a transformation", () => {
    // "v1699887766" starts with a letter but has no underscore -- it's the
    // asset's version, not a `k_v` transformation pair.
    expect(cloudinaryImage(RAW, 400)).toContain("/f_auto,q_auto,c_limit,w_400/v1699887766/");
  });
});
