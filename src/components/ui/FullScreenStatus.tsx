import { LogoMark } from './Logo'

export default function FullScreenStatus({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-paper px-6 text-center text-muted" role="status">
      <LogoMark className="h-10 w-10 animate-pulse" />
      <p className="text-sm">{children}</p>
    </div>
  )
}
