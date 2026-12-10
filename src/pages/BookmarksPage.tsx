import { useMemo } from 'react'
import { PostCard } from '../components/PostCard'
import { useApp } from '../context/AppContext'

export function BookmarksPage() {
  const { posts, accountsMap, studyStatesMap, navigate } = useApp()

  const bookmarkedPosts = useMemo(() => {
    return posts
      .filter((post) => studyStatesMap.get(post.id)?.bookmarked)
      .sort((a, b) => {
        const timeA = studyStatesMap.get(a.id)?.bookmarkedAt ?? 0
        const timeB = studyStatesMap.get(b.id)?.bookmarkedAt ?? 0
        return timeB - timeA
      })
  }, [posts, studyStatesMap])

  return (
    <div>
      <header className="sticky-header">
        <div className="header-bar">
          <div>
            <h1 className="header-title">ブックマーク</h1>
            <div className="header-subtitle">{bookmarkedPosts.length}件</div>
          </div>
        </div>
      </header>

      {bookmarkedPosts.length === 0 ? (
        <div className="empty-state">
          <h2 className="empty-state-title">あとで見返す問題を保存しよう</h2>
          <p className="empty-state-desc">
            タイムラインで気になった問題のブックマークアイコンをタップすると、ここに一覧表示されます。
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => navigate({ page: 'home' })}
          >
            ホームに戻る
          </button>
        </div>
      ) : (
        <section aria-label="ブックマーク一覧">
          {bookmarkedPosts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              account={accountsMap.get(post.accountId)}
            />
          ))}
        </section>
      )}
    </div>
  )
}
