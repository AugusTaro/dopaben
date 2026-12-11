import { getScAccountId, SC_EXAM_SESSIONS } from './prompts'
import type { ScExamSession } from './prompts'
import type { Account, FollowRecord, Post, TimelineTab } from '../types/models'

export const ACCOUNT_TAB_PREFIX = 'account:'
export const SC_AM2_EXPECTED_QUESTIONS = 25

export interface ScAm2SessionStatus {
  session: ScExamSession
  accountId: string
  account: Account | undefined
  importedCount: number
  expectedCount: number
  state: 'complete' | 'partial' | 'empty'
  isFollowing: boolean
}

export interface ScAm2ProgressSummary {
  completedSessions: number
  importedSessions: number
  totalSessions: number
  totalPosts: number
  expectedTotalPosts: number
}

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

export function buildScAm2SessionStatuses(
  accountsMap: ReadonlyMap<string, Account>,
  posts: readonly Post[],
  followedIds: ReadonlySet<string>,
): ScAm2SessionStatus[] {
  const countByAccountId = new Map<string, number>()
  for (const post of posts) {
    countByAccountId.set(
      post.accountId,
      (countByAccountId.get(post.accountId) ?? 0) + 1,
    )
  }

  return SC_EXAM_SESSIONS.map((session) => {
    const accountId = getScAccountId(session.id, 'am2')
    const account = accountsMap.get(accountId)
    const importedCount = countByAccountId.get(accountId) ?? 0
    const state: ScAm2SessionStatus['state'] =
      importedCount >= SC_AM2_EXPECTED_QUESTIONS
        ? 'complete'
        : importedCount > 0
          ? 'partial'
          : 'empty'

    return {
      session,
      accountId,
      account,
      importedCount,
      expectedCount: SC_AM2_EXPECTED_QUESTIONS,
      state,
      isFollowing: followedIds.has(accountId),
    }
  })
}

export function summarizeScAm2Progress(
  statuses: readonly ScAm2SessionStatus[],
): ScAm2ProgressSummary {
  let completedSessions = 0
  let importedSessions = 0
  let totalPosts = 0

  for (const s of statuses) {
    if (s.state === 'complete') completedSessions += 1
    if (s.importedCount > 0) importedSessions += 1
    totalPosts += Math.min(s.importedCount, s.expectedCount)
  }

  return {
    completedSessions,
    importedSessions,
    totalSessions: statuses.length,
    totalPosts,
    expectedTotalPosts: statuses.length * SC_AM2_EXPECTED_QUESTIONS,
  }
}
