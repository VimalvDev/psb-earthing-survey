// Route loading skeletons, shaped like each page so nothing jumps when content arrives.
// Shown by each route's loading.tsx while its page loads; the sidebar stays mounted.

const bar = "animate-pulse rounded bg-gray-100"
const block = "animate-pulse rounded-xl border border-gray-100 bg-gray-50"

function Header({ actions = 2 }: { actions?: number }) {
  return (
    <div className="mb-2 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex flex-col gap-2">
        <div className={`${bar} h-7 w-56`} />
        <div className={`${bar} h-3.5 w-72 max-w-full`} />
      </div>
      <div className="flex gap-2.5">
        {Array.from({ length: actions }, (_, i) => (
          <div key={i} className={`${bar} h-9 w-28 rounded-lg`} />
        ))}
      </div>
    </div>
  )
}

function Tabs({ count = 2 }: { count?: number }) {
  return (
    <div className="flex gap-4 border-b border-gray-200 pb-2.5">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={`${bar} h-4 w-28`} />
      ))}
    </div>
  )
}

function Rows({ count, height = "h-16" }: { count: number; height?: string }) {
  return (
    <div className="flex flex-col gap-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={`${block} ${height}`} />
      ))}
    </div>
  )
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div aria-busy="true" aria-label="Loading" className="flex flex-col gap-6">
      {children}
    </div>
  )
}

export function DashboardSkeleton() {
  return (
    <Frame>
      <Header actions={3} />
      <Tabs />
      <div className="flex justify-between gap-2">
        <div className={`${bar} h-10 w-44 rounded-xl`} />
        <div className={`${bar} h-10 w-72 rounded-xl max-sm:hidden`} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className={`${block} h-[290px]`} />
        <div className={`${block} h-[290px]`} />
      </div>
      <div className={`${block} h-[460px]`} />
    </Frame>
  )
}

export function ListSkeleton({ tabs = 2 }: { tabs?: number }) {
  return (
    <Frame>
      <Header />
      <Tabs count={tabs} />
      <div className="flex gap-3">
        <div className={`${bar} h-9 flex-1 rounded-lg sm:max-w-md`} />
        <div className={`${bar} h-9 w-24 rounded-lg`} />
        <div className={`${bar} h-9 w-32 rounded-lg`} />
      </div>
      <Rows count={8} />
    </Frame>
  )
}

export function DetailSkeleton() {
  return (
    <Frame>
      <div className={`${bar} h-4 w-28`} />
      <Header />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className={`${block} h-[320px]`} />
        <div className={`${block} h-[320px]`} />
      </div>
      <div className={`${block} h-[220px]`} />
    </Frame>
  )
}

export function FormSkeleton() {
  return (
    <Frame>
      <Header actions={1} />
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
        <div className="flex flex-col gap-4 lg:gap-6">
          <div className={`${block} h-[300px]`} />
          <div className={`${block} h-[220px]`} />
        </div>
        <div className="flex flex-col gap-4 lg:gap-6">
          <div className={`${block} h-[340px]`} />
          <div className={`${block} h-[180px]`} />
        </div>
      </div>
    </Frame>
  )
}

export function TableSkeleton() {
  return (
    <Frame>
      <Header actions={1} />
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className={`${bar} h-9 w-28 rounded-lg`} />
        ))}
      </div>
      <Rows count={8} height="h-14" />
    </Frame>
  )
}

export function SettingsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-2">
        <div className={`${bar} h-7 w-32`} />
        <div className={`${bar} h-3.5 w-64`} />
      </div>
      <div className={`${block} h-[360px]`} />
      <div className={`${block} h-[220px]`} />
    </div>
  )
}
