import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import "./slider.scss";

function Slider({ images }) {
  const [activeIndex, setActiveIndex] = useState(null);

  const total = images?.length ?? 0;
  const isOpen = activeIndex !== null;

  const goTo = useCallback(
    (index) => {
      if (total === 0) return;
      setActiveIndex(((index % total) + total) % total);
    },
    [total],
  );

  const showPrev = useCallback(() => goTo(activeIndex - 1), [activeIndex, goTo]);
  const showNext = useCallback(() => goTo(activeIndex + 1), [activeIndex, goTo]);

  // Keyboard nav + lock page scroll while the lightbox is open.
  useEffect(() => {
    if (!isOpen) return;

    const handleKey = (e) => {
      if (e.key === "Escape") setActiveIndex(null);
      if (e.key === "ArrowLeft") showPrev();
      if (e.key === "ArrowRight") showNext();
    };

    document.addEventListener("keydown", handleKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, showPrev, showNext]);

  if (!total) return null;

  const thumbs = images.slice(1, 5);
  const extraCount = total - 5;

  return (
    <div className="slider">
      {isOpen &&
        createPortal(
          <div className="lightbox" onClick={() => setActiveIndex(null)}>
          <div className="lightbox__top">
            <span className="lightbox__count">
              {activeIndex + 1} / {total}
            </span>
            <button
              type="button"
              className="lightbox__close"
              onClick={(e) => {
                e.stopPropagation();
                setActiveIndex(null);
              }}
              aria-label="Close gallery"
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
                <path
                  d="M6 6l12 12M18 6L6 18"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>

          <div className="lightbox__stage" onClick={(e) => e.stopPropagation()}>
            {total > 1 && (
              <button
                type="button"
                className="lightbox__arrow lightbox__arrow--prev"
                onClick={showPrev}
                aria-label="Previous photo"
              >
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none">
                  <path
                    d="M15 6l-6 6 6 6"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            )}

            <img
              key={activeIndex}
              src={images[activeIndex]}
              alt=""
              className="lightbox__image"
            />

            {total > 1 && (
              <button
                type="button"
                className="lightbox__arrow lightbox__arrow--next"
                onClick={showNext}
                aria-label="Next photo"
              >
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none">
                  <path
                    d="M9 6l6 6-6 6"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            )}
          </div>

          {total > 1 && (
            <div className="lightbox__filmstrip" onClick={(e) => e.stopPropagation()}>
              {images.map((image, index) => (
                <button
                  type="button"
                  key={index}
                  className={`lightbox__thumb${index === activeIndex ? " is-active" : ""}`}
                  onClick={() => setActiveIndex(index)}
                  aria-label={`Go to photo ${index + 1}`}
                >
                  <img src={image} alt="" />
                </button>
              ))}
            </div>
          )}
          </div>,
          document.body,
        )}

      <div className="gallery">
        <div className="gallery__hero" onClick={() => setActiveIndex(0)}>
          <img src={images[0]} alt="" />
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
                  <img src={image} alt="" />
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
    </div>
  );
}

export default Slider;
