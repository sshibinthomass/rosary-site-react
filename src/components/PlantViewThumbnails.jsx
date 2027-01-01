export default function PlantViewThumbnails({
  images,
  activeIndex,
  onSelect,
  title,
  className = '',
}) {
  if (!Array.isArray(images) || images.length < 2) return null;

  const layoutClass =
    images.length <= 3 ? 'justify-center' : 'justify-start overflow-y-auto no-scrollbar';

  return (
    <div
      className={`absolute bottom-9 right-3 top-[62px] z-20 flex flex-col items-end gap-1.5 sm:bottom-11 sm:gap-2 ${layoutClass} ${className}`}
      role="group"
      aria-label="Plant views"
    >
      {images.map((item, index) => {
        const isActive = index === activeIndex;
        const viewLabel = item.label || `Photo ${index + 1}`;
        return (
          <button
            key={`${item.src}-${index}`}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(index);
            }}
            aria-label={`Show ${viewLabel} view`}
            aria-pressed={isActive}
            className={`relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border-2 bg-black/30 shadow-[var(--shadow-soft)] backdrop-blur-sm transition-all sm:h-14 sm:w-14 ${
              isActive
                ? 'scale-105 border-[var(--color-terracotta)] ring-2 ring-[#f9f4ed]/70'
                : 'border-[#f9f4ed]/65 opacity-85 hover:opacity-100'
            }`}
          >
            <img
              src={item.src}
              alt={`${title} - ${viewLabel}`}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          </button>
        );
      })}
    </div>
  );
}
