import { Layout } from './components/Layout'
import { Lightbox } from './components/Lightbox'
import { QuickImportModal } from './components/QuickImportModal'
import { Toast } from './components/Toast'
import { AppProvider, useApp } from './context/AppContext'
import { BookmarksPage } from './pages/BookmarksPage'
import { DataPage } from './pages/DataPage'
import { ExplorePage } from './pages/ExplorePage'
import { HomePage } from './pages/HomePage'
import { ProfilePage } from './pages/ProfilePage'

function AppRouter() {
  const { ready, route } = useApp()

  if (!ready) {
    return (
      <Layout>
        <div className="empty-state">
          <p className="empty-state-desc">読み込み中...</p>
        </div>
      </Layout>
    )
  }

  let content = <HomePage />
  if (route.page === 'explore') {
    content = <ExplorePage />
  } else if (route.page === 'bookmarks') {
    content = <BookmarksPage />
  } else if (route.page === 'data') {
    content = <DataPage />
  } else if (route.page === 'profile') {
    content = <ProfilePage accountId={route.accountId} />
  }

  return (
    <>
      <Layout>{content}</Layout>
      <QuickImportModal />
      <Lightbox />
      <Toast />
    </>
  )
}

export default function App() {
  return (
    <AppProvider>
      <AppRouter />
    </AppProvider>
  )
}
