import { useMemo, useState } from 'react'
import { Avatar } from '../components/Avatar'
import { CloseIcon, SearchIcon } from '../components/Icons'
import { PostCard } from '../components/PostCard'
import { useApp } from '../context/AppContext'

type ExploreSubTab = 'all' | 'accounts' | 'tags'

export function ExplorePage() {
  const {
    route,
    navigate,
    accounts,
    accountsMap,
    posts,
    followedIds,
    toggleFollow,
  } = useApp()

  const initialInput =
    route.page === 'explore'
      ? route.tag
        ? `#${route.tag}`
        : route.query
      : ''

  const [inputText, setInputText] = useState(initialInput)
  const [prevRouteKey, setPrevRouteKey] = useState(initialInput)
  const [subTab, setSubTab] = useState<ExploreSubTab>('all')

  // Sync input cleanly when navigating from a hashtag link or sidebar search
  if (initialInput !== prevRouteKey) {
    setPrevRouteKey(initialInput)
    setInputText(initialInput)
  }

  const trimmedQuery = inputText.trim()
  const isTagQuery = trimmedQuery.startsWith('#') && trimmedQuery.length > 1
  const normalizedQuery = trimmedQuery.toLowerCase()
  const normalizedTag = isTagQuery ? trimmedQuery.slice(1).toLowerCase() : ''

  const postCountByAccount = useMemo(() => {
    const map = new Map<string, number>()
    for (const post of posts) {
      map.set(post.accountId, (map.get(post.accountId) ?? 0) + 1)
    }
    return map
  }, [posts])

  const tagTrends = useMemo(() => {
    const counts = new Map<string, number>()
    for (const post of posts) {
      for (const tag of post.tags) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1)
      }
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1])
  }, [posts])

  const matchedAccounts = useMemo(() => {
    if (!trimmedQuery || isTagQuery) return []
    return accounts.filter(
      (acc) =>
        acc.name.toLowerCase().includes(normalizedQuery) ||
        acc.handle.toLowerCase().includes(normalizedQuery) ||
        acc.bio.toLowerCase().includes(normalizedQuery),
    )
  }, [accounts, trimmedQuery, isTagQuery, normalizedQuery])

  const matchedPosts = useMemo(() => {
    if (!trimmedQuery) return []
    if (isTagQuery) {
      return posts.filter((post) =>
        post.tags.some((t) => t.toLowerCase() === normalizedTag),
      )
    }
    return posts.filter((post) => {
      const acc = accountsMap.get(post.accountId)
      return (
        post.text.toLowerCase().includes(normalizedQuery) ||
        post.answer.toLowerCase().includes(normalizedQuery) ||
        post.explanation.toLowerCase().includes(normalizedQuery) ||
        post.tags.some((t) => t.toLowerCase().includes(normalizedQuery)) ||
        (acc?.name.toLowerCase().includes(normalizedQuery) ?? false) ||
        (acc?.handle.toLowerCase().includes(normalizedQuery) ?? false)
      )
    })
  }, [posts, accountsMap, trimmedQuery, isTagQuery, normalizedQuery, normalizedTag])

  const selectTag = (tag: string) => {
    setInputText(`#${tag}`)
    navigate({ page: 'explore', query: '', tag })
  }

  const clearSearch = () => {
    setInputText('')
    navigate({ page: 'explore', query: '', tag: '' })
  }

  return (
    <div>
      <header className="sticky-header">
        <div className="header-bar">
          <h1 className="sr-only" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden' }}>
            検索・アカウント
          </h1>
          <div className="explore-search-wrap">
            <span className="sidebar-search-icon">
              <SearchIcon width={18} height={18} />
            </span>
            <input
              id="explore-search-input"
              type="search"
              className="sidebar-search-input"
              placeholder="キーワードまたは #タグ でリアルタイム検索"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              aria-label="問題を検索"
            />
            {inputText && (
              <button
                type="button"
                className="explore-search-clear"
                aria-label="検索をクリア"
                onClick={clearSearch}
              >
                <CloseIcon width={14} height={14} />
              </button>
            )}
          </div>
        </div>

        {!trimmedQuery && (
          <div className="tab-bar" role="tablist" aria-label="検索カテゴリ">
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'all'}
              className={`tab-item${subTab === 'all' ? ' active' : ''}`}
              onClick={() => setSubTab('all')}
            >
              <span className="tab-item-label">すべて</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'accounts'}
              className={`tab-item${subTab === 'accounts' ? ' active' : ''}`}
              onClick={() => setSubTab('accounts')}
            >
              <span className="tab-item-label">アカウント</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'tags'}
              className={`tab-item${subTab === 'tags' ? ' active' : ''}`}
              onClick={() => setSubTab('tags')}
            >
              <span className="tab-item-label">ハッシュタグ</span>
            </button>
          </div>
        )}
      </header>

      {trimmedQuery ? (
        <div>
          {matchedAccounts.length > 0 && (
            <section aria-label="一致したアカウント">
              <h2 className="section-heading">アカウント</h2>
              {matchedAccounts.map((acc) => {
                const isFollowing = followedIds.has(acc.id)
                return (
                  <div key={acc.id} className="account-row">
                    <button
                      type="button"
                      className="account-row-main"
                      onClick={() =>
                        navigate({ page: 'profile', accountId: acc.id })
                      }
                    >
                      <Avatar avatar={acc.avatar} name={acc.name} />
                      <div className="account-row-info">
                        <div className="post-author-name">{acc.name}</div>
                        <div className="post-author-handle">
                          {acc.handle} · {postCountByAccount.get(acc.id) ?? 0}問
                        </div>
                        {acc.bio && (
                          <p className="account-row-bio">{acc.bio}</p>
                        )}
                      </div>
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${isFollowing ? 'btn-following' : 'btn-dark'}`}
                      onClick={() => void toggleFollow(acc.id)}
                    >
                      {isFollowing ? (
                        <>
                          <span className="label-following">フォロー中</span>
                          <span className="label-unfollow">フォロー解除</span>
                        </>
                      ) : (
                        'フォロー'
                      )}
                    </button>
                  </div>
                )
              })}
            </section>
          )}

          <section aria-label="一致した問題">
            <h2 className="section-heading">
              「{trimmedQuery}」の検索結果（{matchedPosts.length}件）
            </h2>
            {matchedPosts.length === 0 ? (
              <div className="empty-state">
                <h3 className="empty-state-title">該当する問題が見つかりません</h3>
                <p className="empty-state-desc">
                  別のキーワードやハッシュタグで試してみてください。
                </p>
              </div>
            ) : (
              matchedPosts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  account={accountsMap.get(post.accountId)}
                />
              ))
            )}
          </section>
        </div>
      ) : (
        <div>
          {(subTab === 'all' || subTab === 'accounts') && (
            <section aria-label="アカウント一覧">
              <h2 className="section-heading">
                アカウント一覧（{accounts.length}）
              </h2>
              {accounts.length === 0 ? (
                <div className="empty-state">
                  <p className="empty-state-desc">
                    まだアカウントがありません。データ管理から問題をインポートしてください。
                  </p>
                </div>
              ) : (
                accounts.map((acc) => {
                  const isFollowing = followedIds.has(acc.id)
                  return (
                    <div key={acc.id} className="account-row">
                      <button
                        type="button"
                        className="account-row-main"
                        onClick={() =>
                          navigate({ page: 'profile', accountId: acc.id })
                        }
                      >
                        <Avatar avatar={acc.avatar} name={acc.name} />
                        <div className="account-row-info">
                          <div className="post-author-name">{acc.name}</div>
                          <div className="post-author-handle">
                            {acc.handle} · {postCountByAccount.get(acc.id) ?? 0}
                            問
                          </div>
                          {acc.bio && (
                            <p className="account-row-bio">{acc.bio}</p>
                          )}
                        </div>
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm ${isFollowing ? 'btn-following' : 'btn-dark'}`}
                        onClick={() => void toggleFollow(acc.id)}
                      >
                        {isFollowing ? (
                          <>
                            <span className="label-following">フォロー中</span>
                            <span className="label-unfollow">フォロー解除</span>
                          </>
                        ) : (
                          'フォロー'
                        )}
                      </button>
                    </div>
                  )
                })
              )}
            </section>
          )}

          {(subTab === 'all' || subTab === 'tags') && (
            <section aria-label="ハッシュタグ一覧">
              <h2 className="section-heading">
                ハッシュタグ（{tagTrends.length}）
              </h2>
              {tagTrends.length === 0 ? (
                <div className="empty-state">
                  <p className="empty-state-desc">
                    タグが付いた問題はまだありません。
                  </p>
                </div>
              ) : (
                tagTrends.map(([tag, count]) => (
                  <button
                    key={tag}
                    type="button"
                    className="trend-row"
                    onClick={() => selectTag(tag)}
                  >
                    <span className="trend-tag">#{tag}</span>
                    <span className="trend-count">{count}問</span>
                  </button>
                ))
              )}
            </section>
          )}
        </div>
      )}
    </div>
  )
}
