import { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import reviewsData from '../data/reviews.json';
import SEO from '../components/SEO';
import Icon, { GoogleMark } from '../components/Icon';
import { ChipRail, DeepPanel, PageBar } from '../components/storefront';
import { buildOrganizationSchema } from '../utils/siteSeo';
import { STORE_REVIEWS_SUMMARY } from '../utils/storeReviews';

const GOOGLE_REVIEWS_URL = 'https://maps.app.goo.gl/h5ziUGAuvC4FZZqn8';
const FACEBOOK_REVIEWS_URL = 'https://www.facebook.com/rosaryplanthouse/reviews';
const INSTAGRAM_PROFILE_URL = 'https://www.instagram.com/rosary_plant_house';

/** The only qualifier the review data can honestly support. */
const REPEAT_BUYER_PATTERN = /\b(second|third|fourth|2nd|3rd|4th|repeat|again|another order|every time|each time|regular customer|many times|multiple times|order more|ordered more)\b/i;

const reviewEntries = reviewsData.map((review, index) => ({
  id: `${index}-${review.author}`,
  review,
  repeatBuyer: REPEAT_BUYER_PATTERN.test(review.text || ''),
  hasPhotos: Array.isArray(review.images) && review.images.length > 0,
}));

const {
  totalCount,
  averageRating,
  formattedAverage,
  allFiveStars,
  distribution,
} = STORE_REVIEWS_SUMMARY;

const reviewSchema = {
  ...buildOrganizationSchema({ includeAggregateRating: true, reviews: reviewsData }),
  image: 'https://rosaryplanthouse.com/og-image.jpg',
  description: 'Customer reviews and feedback for Rosary Plant House, Coonoor, The Nilgiris.',
  review: reviewsData.map((rev) => ({
    '@type': 'Review',
    author: {
      '@type': 'Person',
      name: rev.author,
    },
    reviewRating: {
      '@type': 'Rating',
      ratingValue: Number(rev.rating) || 5,
      bestRating: 5,
    },
    reviewBody: rev.text,
  })),
};

function StarRow({ className = '' }) {
  return (
    <div className={`flex gap-0.5 ${className}`} aria-hidden="true">
      {[...Array(5)].map((_, index) => (
        <Icon key={index} name="star" filled className="h-[13px] w-[13px]" />
      ))}
    </div>
  );
}

function ReviewCard({ entry }) {
  const { review, repeatBuyer } = entry;
  // Render date, city, and source strictly when present in real data.
  const metaParts = [
    repeatBuyer ? 'Repeat customer' : null,
    review.city || null,
    review.date || null,
    review.source || null,
  ].filter(Boolean);

  return (
    <article className="rounded-[24px] bg-[var(--bg-secondary)] p-[18px]">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-[var(--color-sage-200)] font-display text-[15px] text-[var(--color-sage-800)]">
            {review.author.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-[var(--text-primary)]">{review.author}</p>
            {metaParts.length > 0 && (
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{metaParts.join(' · ')}</p>
            )}
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--color-sage-200)] px-2.5 py-1 text-xs font-bold text-[var(--color-sage-800)]">
          <Icon name="star" filled className="h-3 w-3" />
          {Number(review.rating).toFixed(1)}
        </span>
      </div>

      <p className="text-sm leading-relaxed text-[var(--text-secondary)]">&ldquo;{review.text}&rdquo;</p>

      {entry.hasPhotos && (
        <div className="no-scrollbar mt-3 flex gap-2.5 overflow-x-auto pb-1">
          {review.images.map((image, index) => (
            <img
              key={image}
              src={image}
              alt={`Photo ${index + 1} from ${review.author}`}
              loading="lazy"
              width="96"
              height="96"
              className="washed h-24 w-24 shrink-0 rounded-[18px] object-cover"
            />
          ))}
        </div>
      )}

      {review.link && (
        <a
          href={review.link}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex text-sm font-semibold text-[var(--color-accent-700)] hover:underline dark:text-[var(--color-accent-300)]"
        >
          View full review
        </a>
      )}
    </article>
  );
}

export default function ReviewsPage() {
  const location = useLocation();
  const [filter, setFilter] = useState('all');

  const photoCount = reviewEntries.filter((entry) => entry.hasPhotos).length;
  const repeatCount = reviewEntries.filter((entry) => entry.repeatBuyer).length;

  const filterChips = [
    { id: 'all', label: 'All', count: reviewEntries.length },
    ...(repeatCount > 0 ? [{ id: 'repeat', label: 'Repeat buyers', count: repeatCount }] : []),
    ...(photoCount > 0 ? [{ id: 'photos', label: 'With photos', count: photoCount }] : []),
  ];

  const visibleReviews = useMemo(() => reviewEntries.filter((entry) => {
    if (filter === 'repeat') return entry.repeatBuyer;
    if (filter === 'photos') return entry.hasPhotos;
    return true;
  }), [filter]);

  return (
    <div className="animate-fade-in mx-auto max-w-3xl pb-16">
      <SEO
        title="Customer Reviews"
        description={`Read all ${totalCount} customer reviews for Rosary Plant House. Rated ${formattedAverage} stars from Coonoor, Nilgiris.`}
        canonicalUrl="https://rosaryplanthouse.com/reviews"
        schemaData={reviewSchema}
      />

      <PageBar title="Reviews" />

      <DeepPanel>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="shrink-0">
              <p className="font-display text-[42px] leading-none text-[var(--panel-deep-text)]">
                {formattedAverage}
              </p>
              <StarRow className="mt-1 text-[var(--color-accent-400)]" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-[20px] leading-tight text-[var(--panel-deep-text)]">
                {totalCount} store {totalCount === 1 ? 'review' : 'reviews'}
                {allFiveStars ? ', all five stars' : `, ${averageRating.toFixed(1)} average`}
              </p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--panel-deep-muted)]">
                Store-level reviews collected from customers. Individual plants do not carry separate ratings.
              </p>
            </div>
          </div>

          {totalCount > 0 && (
            <ul className="w-full space-y-1 sm:max-w-[180px]" aria-label="Rating distribution">
              {[5, 4, 3, 2, 1].map((stars) => {
                const count = distribution[stars] || 0;
                const pct = totalCount > 0 ? Math.round((count / totalCount) * 100) : 0;
                return (
                  <li key={stars} className="flex items-center gap-2 text-xs text-[var(--panel-deep-muted)]">
                    <span className="w-5 shrink-0 text-right font-semibold">{stars}★</span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-white/15">
                      <span
                        className="block h-full rounded-full bg-[var(--color-accent-400)]"
                        style={{ width: `${pct}%` }}
                      />
                    </span>
                    <span className="w-6 shrink-0 text-right tabular-nums">{count}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </DeepPanel>

      {/* One clear primary review action + quiet source links */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/insta-reviews"
          state={{ from: location.pathname }}
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#9e5324] px-5 font-display text-[15px] text-[#f5ead8] transition-opacity hover:opacity-90 dark:bg-[var(--color-terracotta)] dark:text-[#201e1d]"
        >
          <Icon name="instagram" className="h-[17px] w-[17px]" />
          Watch story reviews
        </Link>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <a
            href={GOOGLE_REVIEWS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
          >
            <GoogleMark className="h-4 w-4" />
            Google
          </a>
          <a
            href={INSTAGRAM_PROFILE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
          >
            <Icon name="instagram" className="h-4 w-4" />
            Instagram
          </a>
          <a
            href={FACEBOOK_REVIEWS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline"
          >
            <Icon name="facebook" filled className="h-4 w-4 text-[#1877F2]" />
            Facebook
          </a>
        </div>
      </div>

      {filterChips.length > 1 && (
        <ChipRail
          className="mt-3"
          options={filterChips}
          value={filter}
          onChange={setFilter}
          ariaLabel="Filter reviews"
        />
      )}

      <div className="mt-4 flex flex-col gap-3">
        {visibleReviews.map((entry) => (
          <ReviewCard key={entry.id} entry={entry} />
        ))}
      </div>

      <section className="mt-6 rounded-[24px] bg-[var(--bg-secondary)] px-5 py-[18px]">
        <h2 className="mb-1.5 font-display text-[18px] text-[var(--text-primary)]">Bought from us before?</h2>
        <p className="mb-4 text-[13px] leading-relaxed text-[var(--text-secondary)]">
          Post a story of your plants and tag us, and we will add a complimentary plant to your next order.
        </p>
        <div className="flex flex-wrap gap-2.5">
          <a
            href={GOOGLE_REVIEWS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center rounded-full bg-[#9e5324] px-[17px] font-display text-sm text-[#f5ead8] transition-opacity hover:opacity-90 dark:bg-[var(--color-terracotta)] dark:text-[#201e1d]"
          >
            Leave a review on Google
          </a>
        </div>
      </section>
    </div>
  );
}
