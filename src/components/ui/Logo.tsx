import { Link } from 'react-router-dom'

export function LogoMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="14" className="fill-accent" />
      <path d="M32 20c-5-3.2-11-3.6-17-2.4v26c6-1.2 12-.8 17 2.4 5-3.2 11-3.6 17-2.4v-26c-6-1.2-12-.8-17 2.4z" className="fill-accent-ink" />
      <path d="M32 20v26" className="stroke-accent" strokeWidth="2.4" strokeLinecap="round" fill="none" />
    </svg>
  )
}

export default function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5 rounded-lg">
      <LogoMark />
      <span className="font-display text-lg font-semibold leading-none tracking-tight">Reading Together</span>
    </Link>
  )
}
