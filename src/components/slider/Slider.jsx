import { useState } from "react";
import Lightbox from "yet-another-react-lightbox";
import Thumbnails from "yet-another-react-lightbox/plugins/thumbnails";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import "yet-another-react-lightbox/styles.css";
import "yet-another-react-lightbox/plugins/thumbnails.css";
import "./slider.scss";
import { cloudinaryImage } from "../../lib/imageUrl";

function Slider({ images }) {
  const [activeIndex, setActiveIndex] = useState(null);

  const total = images?.length ?? 0;

  if (!total) return null;

  const thumbs = images.slice(1, 5);
  const extraCount = total - 5;
  const slides = images.map((src) => ({ src }));

  return (
    <div className="slider">
      <div className="gallery">
        <div className="gallery__hero" onClick={() => setActiveIndex(0)}>
          {/* The gallery is a preview -- the lightbox below is what
              actually needs full resolution, so the hero and thumbs ask
              for renditions matching the size they're drawn at. */}
          <img src={cloudinaryImage(images[0], 1200)} alt="" decoding="async" />
        </div>

        {thumbs.length > 0 && (
          <div className={`gallery__grid gallery__grid--${thumbs.length}`}>
            {thumbs.map((image, index) => {
              const isLastVisible = index === thumbs.length - 1 && extraCount > 0;
              return (
                <div
                  className="gallery__cell"
                  key={index}
                  onClick={() => setActiveIndex(index + 1)}
                >
                  <img
                    src={cloudinaryImage(image, 500)}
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

        {total > 1 && (
          <button
            type="button"
            className="gallery__viewAll"
            onClick={() => setActiveIndex(0)}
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
            View all {total} photos
          </button>
        )}
      </div>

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
        plugins={[Thumbnails, Zoom]}
        thumbnails={{
          position: "bottom",
          border: 0,
          borderRadius: 8,
          padding: 0,
          gap: 8,
        }}
        zoom={{ maxZoomPixelRatio: 3, scrollToZoom: true }}
        carousel={{ finite: total <= 1 }}
      />
    </div>
  );
}

export default Slider;
