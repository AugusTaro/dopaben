import type { Account, FollowRecord, Post, TimelineTab } from '../types/models'

export const ACCOUNT_TAB_PREFIX = 'account:'

export function makeAccountTab(accountId: string): TimelineTab {
  return `${ACCOUNT_TAB_PREFIX}${accountId}`
}

export function getAccountIdFromTab(tab: TimelineTab): string | null {
  if (tab.startsWith(ACCOUNT_TAB_PREFIX)) {
    const id = tab.slice(ACCOUNT_TAB_PREFIX.length)
    return id.length > 0 ? id : null
  }
  return null
}

export function parseTimelineTabSetting(value: unknown): TimelineTab {
  if (value === 'following') return 'following'
  if (
    typeof value === 'string' &&
    value.startsWith(ACCOUNT_TAB_PREFIX) &&
    value.length > ACCOUNT_TAB_PREFIX.length
  ) {
    return value as TimelineTab
  }
  return 'recommended'
}

export function resolveValidTimelineTab(
  tab: TimelineTab,
  followedIds: ReadonlySet<string>,
  accountsMap: ReadonlyMap<string, Account>,
): TimelineTab {
  const accountId = getAccountIdFromTab(tab)
  if (!accountId) return tab
  if (followedIds.has(accountId) && accountsMap.has(accountId)) {
    return tab
  }
  return 'recommended'
}

export function filterPostsForTab(
  posts: readonly Post[],
  tab: TimelineTab,
  followedIds: ReadonlySet<string>,
): Post[] {
  if (tab === 'recommended') {
    return [...posts]
  }
  if (tab === 'following') {
    return posts.filter((post) => followedIds.has(post.accountId))
  }
  const accountId = getAccountIdFromTab(tab)
  if (accountId) {
    return posts.filter((post) => post.accountId === accountId)
  }
  return [...posts]
}

export function getOrderedFollowedAccounts(
  follows: readonly FollowRecord[],
  accountsMap: ReadonlyMap<string, Account>,
): Account[] {
  const sorted = [...follows].sort((a, b) => a.followedAt - b.followedAt)
  const result: Account[] = []
  for (const record of sorted) {
    const account = accountsMap.get(record.accountId)
    if (account) {
      result.push(account)
    }
  }
  return result
}
