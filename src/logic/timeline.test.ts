import { describe, expect, it } from 'vitest'
import {
  buildScAm2SessionStatuses,
  filterPostsForTab,
  getAccountIdFromTab,
  getOrderedFollowedAccounts,
  makeAccountTab,
  parseTimelineTabSetting,
  resolveValidTimelineTab,
  summarizeScAm2Progress,
} from './timeline'
import type { Account, FollowRecord, Post } from '../types/models'

function makeAccount(id: string, name: string): Account {
  return {
    id,
    name,
    handle: `@${id}`,
    bio: '',
    avatar: '🛡️',
    createdAt: 1000,
    updatedAt: 1000,
  }
}

function makePost(id: string, accountId: string): Post {
  return {
    id,
    accountId,
    text: `Q ${id}`,
    images: [],
    answer: '正解：ア',
    explanation: '',
    explanationImages: [],
    tags: [],
    sourceUrl: '',
    order: 0,
    createdAt: 1000,
    updatedAt: 1000,
  }
}

describe('timeline tab helpers', () => {
  it('builds and parses account timeline tab keys', () => {
    const tab = makeAccountTab('sc_2024_autumn_am2')
    expect(tab).toBe('account:sc_2024_autumn_am2')
    expect(getAccountIdFromTab(tab)).toBe('sc_2024_autumn_am2')
    expect(getAccountIdFromTab('recommended')).toBeNull()
    expect(getAccountIdFromTab('following')).toBeNull()

    expect(parseTimelineTabSetting('account:sc_2024_autumn_am2')).toBe(
      'account:sc_2024_autumn_am2',
    )
    expect(parseTimelineTabSetting('following')).toBe('following')
    expect(parseTimelineTabSetting('account:')).toBe('recommended')
    expect(parseTimelineTabSetting('unknown')).toBe('recommended')
  })

  it('falls back to recommended when an account tab is unfollowed or deleted', () => {
    const acc1 = makeAccount('sc_r06_autumn', 'SC 令和6年秋 午前Ⅱ')
    const acc2 = makeAccount('sc_r06_spring', 'SC 令和6年春 午前Ⅱ')
    const accountsMap = new Map([
      [acc1.id, acc1],
      [acc2.id, acc2],
    ])
    const followedIds = new Set([acc1.id])

    expect(
      resolveValidTimelineTab(makeAccountTab(acc1.id), followedIds, accountsMap),
    ).toBe('account:sc_r06_autumn')
    expect(
      resolveValidTimelineTab(makeAccountTab(acc2.id), followedIds, accountsMap),
    ).toBe('recommended')
    expect(
      resolveValidTimelineTab(
        makeAccountTab('deleted_id'),
        followedIds,
        accountsMap,
      ),
    ).toBe('recommended')
  })

  it('filters posts for recommended, following, and specific followed account tabs', () => {
    const posts = [
      makePost('p1', 'sc_r06_autumn'),
      makePost('p2', 'sc_r06_spring'),
      makePost('p3', 'sc_r05_autumn'),
    ]
    const followedIds = new Set(['sc_r06_autumn', 'sc_r06_spring'])

    expect(
      filterPostsForTab(posts, 'recommended', followedIds).map((p) => p.id),
    ).toEqual(['p1', 'p2', 'p3'])
    expect(
      filterPostsForTab(posts, 'following', followedIds).map((p) => p.id),
    ).toEqual(['p1', 'p2'])
    expect(
      filterPostsForTab(
        posts,
        makeAccountTab('sc_r06_autumn'),
        followedIds,
      ).map((p) => p.id),
    ).toEqual(['p1'])
    expect(
      filterPostsForTab(
        posts,
        makeAccountTab('sc_r06_spring'),
        followedIds,
      ).map((p) => p.id),
    ).toEqual(['p2'])
  })

  it('orders followed accounts stably by followedAt ascending', () => {
    const acc1 = makeAccount('sc_r06_autumn', 'SC 令和6年秋 午前Ⅱ')
    const acc2 = makeAccount('sc_r06_spring', 'SC 令和6年春 午前Ⅱ')
    const accountsMap = new Map([
      [acc1.id, acc1],
      [acc2.id, acc2],
    ])
    const follows: FollowRecord[] = [
      { accountId: acc2.id, followedAt: 200 },
      { accountId: 'missing', followedAt: 50 },
      { accountId: acc1.id, followedAt: 100 },
    ]

    expect(
      getOrderedFollowedAccounts(follows, accountsMap).map((a) => a.id),
    ).toEqual(['sc_r06_autumn', 'sc_r06_spring'])
  })

  it('tracks import status and progress across all 10 SC AM2 sessions', () => {
    const accComplete = makeAccount('sc_2024_autumn_am2', 'SC 令和6年秋 午前Ⅱ')
    const accPartial = makeAccount('sc_2024_spring_am2', 'SC 令和6年春 午前Ⅱ')
    const accountsMap = new Map([
      [accComplete.id, accComplete],
      [accPartial.id, accPartial],
    ])
    const posts: Post[] = [
      ...Array.from({ length: 25 }, (_, i) =>
        makePost(`q_a_${i}`, 'sc_2024_autumn_am2'),
      ),
      ...Array.from({ length: 10 }, (_, i) =>
        makePost(`q_s_${i}`, 'sc_2024_spring_am2'),
      ),
    ]
    const followedIds = new Set(['sc_2024_autumn_am2'])

    const statuses = buildScAm2SessionStatuses(accountsMap, posts, followedIds)
    expect(statuses).toHaveLength(10)

    const autumn = statuses.find((s) => s.accountId === 'sc_2024_autumn_am2')
    const spring = statuses.find((s) => s.accountId === 'sc_2024_spring_am2')
    const empty = statuses.find((s) => s.accountId === 'sc_2025_autumn_am2')

    expect(autumn?.state).toBe('complete')
    expect(autumn?.importedCount).toBe(25)
    expect(autumn?.isFollowing).toBe(true)

    expect(spring?.state).toBe('partial')
    expect(spring?.importedCount).toBe(10)
    expect(spring?.isFollowing).toBe(false)

    expect(empty?.state).toBe('empty')
    expect(empty?.importedCount).toBe(0)

    const summary = summarizeScAm2Progress(statuses)
    expect(summary).toEqual({
      completedSessions: 1,
      importedSessions: 2,
      totalSessions: 10,
      totalPosts: 35,
      expectedTotalPosts: 250,
    })
  })
})
