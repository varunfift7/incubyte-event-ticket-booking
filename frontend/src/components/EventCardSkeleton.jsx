export default function EventCardSkeleton({ count = 6 }) {
  return (
    <div aria-hidden="true" className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, index) => (
        <div className="card overflow-hidden" key={index}>
          <div className="skeleton-shimmer h-32 w-full" />
          <div className="space-y-3 p-5">
            <div className="flex gap-2">
              <div className="skeleton-shimmer h-5 w-20 rounded-full" />
              <div className="skeleton-shimmer h-5 w-24 rounded-full" />
            </div>
            <div className="skeleton-shimmer h-6 w-3/4 rounded-md" />
            <div className="space-y-2 pt-1">
              <div className="skeleton-shimmer h-4 w-2/3 rounded-md" />
              <div className="skeleton-shimmer h-4 w-1/2 rounded-md" />
            </div>
            <div className="flex items-center justify-between pt-4">
              <div className="skeleton-shimmer h-6 w-16 rounded-md" />
              <div className="skeleton-shimmer h-10 w-28 rounded-xl" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
