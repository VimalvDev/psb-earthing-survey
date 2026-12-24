// A template remounts on every navigation, so each page's content fades in and rises 6px
// (180ms, CSS only). It sits inside <main>, so the sidebar never moves.
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="motion-page flex-1 min-w-0">{children}</div>
}
