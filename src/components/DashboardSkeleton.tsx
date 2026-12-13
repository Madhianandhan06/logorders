import { tw } from '../lib/tailwindStyles'
import Skeleton from './Skeleton'

export default function DashboardSkeleton() {
  return (
    <section className={tw('page-section')} role="status" aria-label="Loading admin workspace">
      <div className={tw('stat-grid')}>
        {[0, 1, 2].map((item) => (
          <div className={tw('panel stat-card stat-card--month')} key={item}>
            <div className={tw('stat-card-top')}>
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-7 w-7 rounded-lg" />
            </div>
            <Skeleton className="mt-1 h-6 w-12" />
            <div className={tw('stat-card-bottom')}>
              <Skeleton className="h-7 w-full rounded-md" />
            </div>
          </div>
        ))}
      </div>

      <div className={tw('dashboard-columns')}>
        <div className={tw('order-composer')}>
          <div className="flex flex-col gap-2">
            <Skeleton className="h-3 w-12" />
            <Skeleton className="h-10 w-full" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
          <Skeleton className="h-11 w-full rounded-md" />
        </div>

        <section className={tw('panel recent-panel')} aria-hidden="true">
          <Skeleton className="h-5 w-32" />
          <div className={tw('recent-list')}>
            {[0, 1, 2].map((item) => (
              <div className={tw('recent-item')} key={item}>
                <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <Skeleton className="h-3 w-32 max-w-full" />
                  <Skeleton className="h-3 w-44 max-w-full" />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </section>
  )
}
