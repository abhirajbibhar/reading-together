import { lazy, Suspense, useEffect } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuthStore } from './stores/authStore'
import { useReaderStore } from './stores/readerStore'
import HomePage from './pages/HomePage'
import BookLobby from './pages/BookLobby'
import LoginPage from './pages/LoginPage'
import FullScreenStatus from './components/ui/FullScreenStatus'

// The reader pulls in the whole PDF engine (~2 MB). Load it only when a book is opened,
// so the home and sign-in pages stay fast on shared hosting.
const ReaderPage = lazy(() => import('./pages/ReaderPage'))

export default function App() {
  const hydrate = useAuthStore((s) => s.hydrate)
  const loading = useAuthStore((s) => s.loading)
  const darkMode = useReaderStore((s) => s.darkMode)

  useEffect(() => {
    hydrate()
  }, [hydrate])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode)
  }, [darkMode])

  if (loading) return <FullScreenStatus>Loading Reading Together…</FullScreenStatus>

  return (
    <Suspense fallback={<FullScreenStatus>Opening the reader…</FullScreenStatus>}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/book/:id" element={<BookLobby />} />
        <Route path="/read/:id" element={<ReaderPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}
