export default function EventCardSkeleton({ count = 6 }) {
  return (
    <div aria-hidden="true" className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, index) => (
        <div className="card overflow-hidden" key={index}>
          <div className="skeleton-shimmer h-44 w-full" />
          <div className="flex gap-4 p-5">
            <div className="w-12 space-y-2">
              <div className="skeleton-shimmer h-3 w-10 rounded" />
              <div className="skeleton-shimmer h-6 w-10 rounded" />
            </div>
            <div className="flex-1 space-y-2.5">
              <div className="skeleton-shimmer h-5 w-3/4 rounded" />
              <div className="skeleton-shimmer h-3.5 w-1/2 rounded" />
              <div className="skeleton-shimmer h-3.5 w-2/3 rounded" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
