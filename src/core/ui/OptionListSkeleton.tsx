import { Skeleton } from './Skeleton'

type OptionListSkeletonProps = {
  rows?: number
}

/** Placeholder rows for a list of `Option`s that is loading. Hidden from assistive technology. */
export function OptionListSkeleton({ rows = 4 }: OptionListSkeletonProps) {
  return (
    <div aria-hidden className="flex flex-col gap-4">
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className="flex items-center gap-10 p-8 phone:px-6 phone:py-12"
        >
          <Skeleton className="size-16 rounded-4" />
          <Skeleton className="h-12 w-[120px]" />
        </div>
      ))}
    </div>
  )
}
