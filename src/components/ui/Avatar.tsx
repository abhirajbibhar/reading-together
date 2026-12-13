const HUES = [18, 32, 150, 200, 260, 330, 80, 170]

export default function Avatar({ id, name, size = 'h-9 w-9' }: { id: string; name: string; size?: string }) {
  let h = 0
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const hue = HUES[h % HUES.length]
  return (
    <span
      className={`flex ${size} shrink-0 items-center justify-center rounded-full text-sm font-semibold`}
      style={{ background: `hsl(${hue} 55% 88%)`, color: `hsl(${hue} 60% 25%)` }}
      aria-hidden="true"
    >
      {name.charAt(0).toUpperCase()}
    </span>
  )
}
