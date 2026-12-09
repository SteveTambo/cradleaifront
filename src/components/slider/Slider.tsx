import { useRef, useState } from "react";
import Lightbox from "yet-another-react-lightbox";
import Counter from "yet-another-react-lightbox/plugins/counter";
import Thumbnails from "yet-another-react-lightbox/plugins/thumbnails";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import "yet-another-react-lightbox/styles.css";
import "yet-another-react-lightbox/plugins/thumbnails.css";
import "yet-another-react-lightbox/plugins/counter.css";
import "./slider.scss";
import { cloudinaryImage } from "../../lib/imageUrl";

// Gap between photos in the mobile swipe strip — mirrors the `gap` in
// slider.scss's sm block, and is needed here to work out which photo a
// scroll position has landed on.
const MOBILE_STRIP_GAP = 8;

// Desktop shows the hero plus four tiles; anything past that lives behind
// the "+N" overlay. On mobile every photo is in the strip, so this only
// governs the desktop grid.
const DESKTOP_TILES = 4;

function Slider({ images }) {
  const [activeIndex, setActiveIndex] = useState(null);
  const [current, setCurrent] = useState(0);
  const stripRef = useRef(null);

  const total = images?.length ?? 0;

  if (!total) return null;

  // Every photo after the first is rendered, not just the four the desktop
  // grid shows: on mobile the same elements become a full-width swipe
  // strip, and a strip that stopped at five photos would be lying about
  // how many there are. The extras are hidden by CSS on desktop.
  const rest = images.slice(1);
  const extraCount = total - (DESKTOP_TILES + 1);
  const slides = images.map((src) => ({
    // Capped rather than the original upload: these are 3-4000px camera
    // files, and a phone screen can't show more than a fraction of that.
    // f_auto/q_auto do the rest.
    src: cloudinaryImage(src, 1600),
  }));

  // Which photo the strip has settled on. Items are exactly one container
  // wide, so their offsets are multiples of (width + gap).
  const handleStripScroll = (e) => {
    const el = e.currentTarget;
    const step = el.clientWidth + MOBILE_STRIP_GAP;
    if (step <= 0) return;
    const index = Math.min(total - 1, Math.max(0, Math.round(el.scrollLeft / step)));
    setCurrent((prev) => (prev === index ? prev : index));
  };

  return (
    <div className="slider">
      <div className="gallery" ref={stripRef} onScroll={handleStripScroll}>
        <div className="gallery__hero" onClick={() => setActiveIndex(0)}>
          {/* The gallery is a preview -- the lightbox is what needs the
              resolution, so these ask for renditions matching the size
              they're drawn at. */}
          <img src={cloudinaryImage(images[0], 1200)} alt="" decoding="async" />
        </div>

        {rest.length > 0 && (
          <div
            className={`gallery__grid gallery__grid--${Math.min(
              rest.length,
              DESKTOP_TILES,
            )}`}
          >
            {rest.map((image, index) => {
              const isLastVisible = index === DESKTOP_TILES - 1 && extraCount > 0;
              return (
                <div
                  className="gallery__cell"
                  key={index}
                  onClick={() => setActiveIndex(index + 1)}
                >
                  <img
                    src={cloudinaryImage(image, 900)}
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                  {isLastVisible && (
                    <div className="gallery__more">+{extraCount}</div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Outside .gallery, which is a scroll container on mobile — an
          absolutely positioned child of one scrolls away with the content
          instead of staying put over it. */}
      {total > 1 && (
        <button
          type="button"
          className="gallery__viewAll"
          onClick={() => setActiveIndex(current)}
          aria-label={`View all ${total} photos`}
        >
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none">
            <rect x="3.5" y="4.5" width="17" height="15" rx="2" stroke="currentColor" strokeWidth="1.5" />
            <path
              d="M3.5 15.5l4.8-5.2 3.6 3.9L16 10l4.5 5"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
              fill="none"
            />
            <circle cx="8.2" cy="8.5" r="1.3" fill="currentColor" />
          </svg>
          {/* Two labels, one per layout: the desktop grid shows every photo
              it's going to show, so the invitation is to see the rest; the
              mobile strip is one photo at a time, so what's useful is
              knowing where you are in it. */}
          <span className="gallery__viewAllLabel">View all {total} photos</span>
          <span className="gallery__counter">
            {current + 1} / {total}
          </span>
        </button>
      )}

      {/* The library owns focus trapping, keyboard nav, swipe, pinch-zoom,
          and body scroll locking (including on touch devices) internally
          — none of that needs to be hand-rolled anymore. Theming lives in
          slider.scss, targeting the library's own --yarl__* CSS variables
          and class names so it picks up the app's gold accent instead of
          its default blue. */}
      <Lightbox
        open={activeIndex !== null}
        close={() => setActiveIndex(null)}
        index={activeIndex ?? 0}
        slides={slides}
        plugins={[Counter, Thumbnails, Zoom]}
        counter={{ container: { style: { top: "unset", bottom: 0 } } }}
        thumbnails={{
          position: "bottom",
          border: 0,
          borderRadius: 8,
          padding: 0,
          gap: 8,
          // Lets the strip be collapsed on a phone, where it costs a fifth
          // of the screen that the photo itself could be using.
          showToggle: true,
        }}
        zoom={{ maxZoomPixelRatio: 3, scrollToZoom: true, doubleTapDelay: 250 }}
        controller={{
          // Both are how a phone photo viewer is expected to close:
          // flick it down, or tap the dark around the photo.
          closeOnPullDown: true,
          closeOnBackdropClick: true,
        }}
        carousel={{ finite: total <= 1, padding: 0, preload: 1 }}
        // Reduced-motion users get no slide animation; everyone else gets a
        // shorter one than the default, which drags on a phone.
        animation={{ fade: 200, swipe: 300 }}
      />
    </div>
  );
}

export default Slider;
