import { Moon, Sun } from 'lucide-react'
import { useReaderStore } from '../../stores/readerStore'

export default function ThemeToggle() {
  const darkMode = useReaderStore((s) => s.darkMode)
  const toggleDark = useReaderStore((s) => s.toggleDark)
  return (
    <button
      type="button"
      onClick={toggleDark}
      className="icon-btn"
      aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
      title={darkMode ? 'Light theme' : 'Dark theme'}
    >
      {darkMode ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
    </button>
  )
}
