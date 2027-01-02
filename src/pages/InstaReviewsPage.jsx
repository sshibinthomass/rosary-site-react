import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import SEO from '../components/SEO';
import Icon from '../components/Icon';
import { EmptyState } from '../components/storefront';
import logo from '../assets/logo.png';
import { INSTAGRAM_HANDLE, INSTAGRAM_URL } from '../config/constants';
import { getInstaReviewsExitAction } from '../utils/navResilience';
import { getNextStoryIndex, getPrevStoryIndex } from '../utils/storyNavigation';

const STORY_DURATION = 5000; // 5 seconds per story
const UPDATE_INTERVAL = 50; // Update progress every 50ms
const ADVANCE_GUARD_MS = 180; // Prevent rapid double-advance from touch + click or timer race

function normalizeStoryUrl(entry) {
  const raw = typeof entry === 'string' ? entry.trim() : '';
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw) || raw.startsWith('/insta_reviews/')) return raw;
  const filename = raw.replace(/^\/+/, '').replace(/^insta_reviews\//, '');
  return filename ? `/insta_reviews/${encodeURIComponent(filename)}` : null;
}

export default function InstaReviewsPage() {
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const hasExitedRef = useRef(false);
  const progressRef = useRef(0);
  const lastStepAtRef = useRef(0);

  const exitStories = useCallback(() => {
    if (hasExitedRef.current) return;
    hasExitedRef.current = true;

    const action = getInstaReviewsExitAction({
      locationState: location.state,
      historyIdx: typeof window !== 'undefined' ? window.history.state?.idx : undefined,
      historyLength: typeof window !== 'undefined' ? window.history.length : 0,
      referrer: typeof document !== 'undefined' ? document.referrer : '',
      origin: typeof window !== 'undefined' ? window.location.origin : '',
    });

    if (action.type === 'back') {
      navigate(-1);
    } else {
      navigate(action.to, { replace: true });
    }
  }, [navigate, location.state]);

  useEffect(() => {
    let active = true;

    fetch('/insta_reviews/manifest.json')
      .then((response) => (response.ok ? response.json() : []))
      .then((payload) => {
        if (!active) return;
        const list = Array.isArray(payload)
          ? payload
          : Array.isArray(payload?.files)
            ? payload.files
            : Array.isArray(payload?.images)
              ? payload.images
              : [];
        const urls = list.map(normalizeStoryUrl).filter(Boolean);
        setImages(urls);
      })
      .catch(() => {
        if (active) setImages([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const nextStory = useCallback(() => {
    const now = Date.now();
    if (now - lastStepAtRef.current < ADVANCE_GUARD_MS) return;
    lastStepAtRef.current = now;

    progressRef.current = 0;
    setProgress(0);
    setCurrentIndex((prev) => {
      const next = getNextStoryIndex(prev, images.length);
      if (next === null) {
        exitStories();
        return prev;
      }
      return next;
    });
  }, [images.length, exitStories]);

  const prevStory = useCallback(() => {
    const now = Date.now();
    if (now - lastStepAtRef.current < ADVANCE_GUARD_MS) return;
    lastStepAtRef.current = now;

    progressRef.current = 0;
    setProgress(0);
    setCurrentIndex((prev) => getPrevStoryIndex(prev));
  }, []);

  useEffect(() => {
    if (images.length === 0 || isPaused) return undefined;

    const timer = setInterval(() => {
      const next = progressRef.current + (UPDATE_INTERVAL / STORY_DURATION) * 100;
      if (next >= 100) {
        nextStory();
        return;
      }
      progressRef.current = next;
      setProgress(next);
    }, UPDATE_INTERVAL);

    return () => clearInterval(timer);
  }, [currentIndex, isPaused, images.length, nextStory]);

  useEffect(() => {
    if (images.length === 0) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        prevStory();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        nextStory();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        exitStories();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [images.length, prevStory, nextStory, exitStories]);

  const handleTouchStart = () => setIsPaused(true);
  const handleTouchEnd = () => setIsPaused(false);

  const handleTapStory = (event) => {
    if (event.target.closest('button, a')) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const clickX = event.clientX - rect.left;
    if (clickX < rect.width * 0.3) {
      prevStory();
    } else {
      nextStory();
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[var(--color-sage-900)] text-[#f9f4ed]">
        <SEO title="Customer Stories" canonicalUrl="https://rosaryplanthouse.com/insta-reviews" noindex />
        <p className="font-display text-lg">Loading customer stories…</p>
      </div>
    );
  }

  if (images.length === 0) {
    return (
      <div className="animate-fade-in mx-auto max-w-3xl pb-16">
        <SEO title="Customer Stories" canonicalUrl="https://rosaryplanthouse.com/insta-reviews" noindex />
        <EmptyState
          icon="camera"
          title="No stories yet"
          description="Customer unboxings live here. Nothing is queued up right now, so come back after the next dispatch."
        >
          <button
            type="button"
            onClick={exitStories}
            className="btn btn-primary !bg-[#9e5324] hover:!bg-[#85441c] dark:!bg-[var(--color-terracotta)]"
          >
            ← Back to reviews
          </button>
        </EmptyState>

        <section className="mt-8 rounded-[28px] bg-[var(--color-accent-200)] p-5">
          <h2 className="mb-1.5 font-display text-[18px] text-[var(--color-accent-900)]">Post yours, get a free plant</h2>
          <p className="mb-4 text-[13px] leading-relaxed text-[var(--color-accent-800)]">
            Share a story from a previous order, tag us, and we add a complimentary plant to your next one.
          </p>
          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2.5 rounded-full bg-[var(--color-accent-700)] px-[18px] text-sm font-semibold text-[var(--color-accent-100)] transition-opacity hover:opacity-90"
          >
            <Icon name="instagram" className="h-[17px] w-[17px]" />
            Follow {INSTAGRAM_HANDLE}
          </a>
        </section>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex w-full flex-col items-center justify-center overflow-hidden bg-[#151a0f]">
      <SEO title="Customer Stories" canonicalUrl="https://rosaryplanthouse.com/insta-reviews" noindex />

      {/* Desktop top bar */}
      <div className="hidden w-full max-w-[440px] items-center justify-between px-2 pb-3 pt-2 text-[#f9f4ed] md:flex">
        <button
          type="button"
          onClick={exitStories}
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white/10 px-4 text-sm font-semibold text-[#f9f4ed] transition-colors hover:bg-white/20"
        >
          <Icon name="arrow-left" className="h-4 w-4" />
          Back to reviews
        </button>
        <span className="text-xs font-semibold text-[#f9f4ed]/90">
          Use ← / → keys to browse
        </span>
      </div>

      {/* Story container */}
      <div className="relative flex h-full w-full items-center justify-center md:h-[85vh] md:w-auto">
        {/* Desktop outside Previous button */}
        <button
          type="button"
          onClick={prevStory}
          disabled={currentIndex === 0}
          aria-label="Previous story"
          className="mr-4 hidden h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/15 text-[#f9f4ed] transition-colors hover:bg-white/25 disabled:opacity-30 md:flex"
        >
          <Icon name="chevron-left" className="h-6 w-6" />
        </button>

        <div
          className="relative flex h-full w-full flex-col overflow-hidden bg-[#1b2212] md:aspect-[9/16] md:h-full md:w-auto md:max-w-[420px] md:rounded-[28px] md:shadow-[var(--shadow-lifted)]"
          onMouseDown={handleTouchStart}
          onMouseUp={handleTouchEnd}
          onMouseLeave={handleTouchEnd}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onClick={handleTapStory}
        >
          {/* Progress Bars */}
          <div className="relative z-20 flex shrink-0 gap-0.5 px-3 pt-3 md:pt-4">
            {images.map((_, index) => (
              <div key={index} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/35">
                <div
                  className="h-full rounded-full bg-[#f9f4ed] transition-all duration-[50ms] ease-linear"
                  style={{
                    width: `${
                      index < currentIndex ? 100
                      : index === currentIndex ? progress
                      : 0
                    }%`,
                  }}
                />
              </div>
            ))}
          </div>

          {/* Header Overlay (sits above the image so it never covers captions) */}
          <div className="relative z-20 flex shrink-0 items-center justify-between gap-2 px-3 py-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  exitStories();
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-black/55 px-3 text-xs font-semibold text-[#f9f4ed] transition-colors hover:bg-black/75 md:hidden"
              >
                <Icon name="arrow-left" className="h-3.5 w-3.5" />
                Reviews
              </button>
              <img
                src={logo}
                alt="Rosary Plant House"
                width="28"
                height="28"
                className="h-7 w-7 shrink-0 rounded-full bg-[#f9f4ed] object-contain"
              />
              <span className="truncate text-xs font-bold text-[#f9f4ed]">
                {INSTAGRAM_HANDLE}
              </span>
              <span className="shrink-0 rounded-full bg-black/55 px-2.5 py-0.5 text-xs font-semibold text-[#f9f4ed]">
                {currentIndex + 1} / {images.length}
              </span>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                exitStories();
              }}
              aria-label="Close stories"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-black/55 text-[#f9f4ed] transition-colors hover:bg-black/75"
            >
              <Icon name="x" className="h-5 w-5" />
            </button>
          </div>

          {/* Story image — object-contain keeps captions uncropped and readable */}
          <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-1">
            <img
              key={currentIndex}
              src={images[currentIndex]}
              alt={`Customer Instagram review story ${currentIndex + 1} of ${images.length}`}
              width="400"
              height="711"
              className="max-h-full max-w-full select-none object-contain"
              draggable="false"
            />

            {/* Clickable Previous / Next buttons inside mobile frame */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                prevStory();
              }}
              disabled={currentIndex === 0}
              aria-label="Previous story"
              className="absolute left-2 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-[#f9f4ed] transition-colors hover:bg-black/80 disabled:opacity-30 md:hidden"
            >
              <Icon name="chevron-left" className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                nextStory();
              }}
              aria-label="Next story"
              className="absolute right-2 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-[#f9f4ed] transition-colors hover:bg-black/80 md:hidden"
            >
              <Icon name="chevron-right" className="h-5 w-5" />
            </button>
          </div>

          {/* Bottom bar (sits below the image so it never overlaps captions) */}
          <div className="relative z-20 flex shrink-0 items-center justify-between px-4 py-3 text-xs text-[#f9f4ed]/90">
            <span>Tap or use arrows to browse</span>
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-black/55 px-3.5 py-2 font-semibold text-[#f9f4ed] hover:bg-black/75"
            >
              <Icon name="instagram" className="h-3.5 w-3.5" />
              Instagram
            </a>
          </div>
        </div>

        {/* Desktop outside Next button */}
        <button
          type="button"
          onClick={nextStory}
          aria-label="Next story"
          className="ml-4 hidden h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/15 text-[#f9f4ed] transition-colors hover:bg-white/25 md:flex"
        >
          <Icon name="chevron-right" className="h-6 w-6" />
        </button>
      </div>
    </div>
  );
}
