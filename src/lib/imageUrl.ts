// Cloudinary serves back exactly what was uploaded unless the delivery URL
// asks for something else -- and what gets uploaded here is whatever came
// off someone's phone camera, often several megabytes of 4000px JPEG. The
// listing cards then paint that into a 200px-tall box.
//
// Inserting a transformation segment into the URL makes Cloudinary do the
// resizing on its side, at its CDN edge, and cache the result:
//
//   f_auto   modern format (AVIF/WebP) when the browser's Accept header
//            says it can take one, original format otherwise
//   q_auto   quality picked per image rather than a fixed number
//   c_limit  scale down to fit the width, never up -- an image already
//            narrower than the target is left alone rather than being
//            blown up and re-encoded
//
// Anything that isn't a Cloudinary delivery URL (the Pexels fallback in
// Card.jsx, a legacy absolute URL, an empty field) is handed back
// untouched, so this is safe to wrap around any image src in the app.

const UPLOAD_MARKER = "/image/upload/";

// A transformation segment is a comma-separated list of `k_v` pairs
// ("w_600", "c_fill,g_face"). The path right after /upload/ is either one
// of those or the asset itself ("v1699.../house.jpg"), and only the former
// starts with a short key followed by an underscore.
const TRANSFORM_SEGMENT = /^[a-z]{1,3}_[^/]*$/;

export function cloudinaryImage(url, width) {
  if (typeof url !== "string" || !url) return url;

  const markerAt = url.indexOf(UPLOAD_MARKER);
  if (markerAt === -1) return url;

  const head = url.slice(0, markerAt + UPLOAD_MARKER.length);
  const rest = url.slice(markerAt + UPLOAD_MARKER.length);
  if (!rest) return url;

  // Already asking for a specific rendition -- leave whoever wrote that
  // alone rather than stacking a second transformation on top of it.
  const firstSegment = rest.split("/")[0];
  if (firstSegment.split(",").some((part) => TRANSFORM_SEGMENT.test(part))) {
    return url;
  }

  return `${head}f_auto,q_auto,c_limit,w_${width}/${rest}`;
}
