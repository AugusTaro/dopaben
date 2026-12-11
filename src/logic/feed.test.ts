import { describe, expect, it } from 'vitest'
import {
  classifyPost,
  computeWeaknessScore,
  extractQuestionNumber,
  generateWave,
} from './feed'
import type { Post, StudyState } from '../types/models'

function makePost(id: string, order = 0): Post {
  return {
    id,
    accountId: 'acc1',
    text: `Question ${id}`,
    images: [],
    answer: '正解：ア',
    explanation: '解説',
    explanationImages: [],
    tags: [],
    sourceUrl: '',
    order,
    createdAt: 1000 + order,
    updatedAt: 1000 + order,
  }
}

function makeState(
  postId: string,
  goodCount: number,
  badCount: number,
): StudyState {
  return {
    postId,
    goodCount,
    badCount,
    bookmarked: false,
    bookmarkedAt: null,
    updatedAt: 2000,
  }
}

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 0x100000000
  }
}

describe('computeWeaknessScore & classifyPost', () => {
  it('computes (badCount * 2) - goodCount', () => {
    expect(computeWeaknessScore(undefined)).toBe(0)
    expect(computeWeaknessScore({ goodCount: 0, badCount: 0 })).toBe(0)
    expect(computeWeaknessScore({ goodCount: 1, badCount: 2 })).toBe(3)
    expect(computeWeaknessScore({ goodCount: 3, badCount: 1 })).toBe(-1)
    expect(computeWeaknessScore({ goodCount: 2, badCount: 1 })).toBe(0)
  })

  it('classifies posts into new, weak, and strong buckets', () => {
    expect(classifyPost(undefined)).toBe('new')
    expect(classifyPost({ goodCount: 0, badCount: 0 })).toBe('new')
    expect(classifyPost({ goodCount: 0, badCount: 1 })).toBe('weak')
    expect(classifyPost({ goodCount: 1, badCount: 1 })).toBe('weak')
    expect(classifyPost({ goodCount: 2, badCount: 1 })).toBe('strong')
    expect(classifyPost({ goodCount: 3, badCount: 0 })).toBe('strong')
  })
})

describe('generateWave', () => {
  it('returns empty array when no posts exist', () => {
    const wave = generateWave([], new Map(), { mode: 'weakness' })
    expect(wave).toEqual([])
  })

  it('targets 55% weak / 30% new / 15% strong mix when all buckets are populated', () => {
    const posts: Post[] = []
    const states = new Map<string, StudyState>()

    for (let i = 0; i < 20; i++) {
      const id = `weak_${i}`
      posts.push(makePost(id, i))
      states.set(id, makeState(id, 0, i + 1))
    }
    for (let i = 0; i < 20; i++) {
      const id = `new_${i}`
      posts.push(makePost(id, 20 + i))
    }
    for (let i = 0; i < 20; i++) {
      const id = `strong_${i}`
      posts.push(makePost(id, 40 + i))
      states.set(id, makeState(id, 4, 0))
    }

    const wave = generateWave(posts, states, {
      mode: 'weakness',
      waveSize: 20,
      rng: createSeededRng(42),
    })

    expect(wave).toHaveLength(20)
    const weakCount = wave.filter((p) => p.id.startsWith('weak_')).length
    const newCount = wave.filter((p) => p.id.startsWith('new_')).length
    const strongCount = wave.filter((p) => p.id.startsWith('strong_')).length

    expect(weakCount).toBe(11) // 55% of 20
    expect(newCount).toBe(6) // 30% of 20
    expect(strongCount).toBe(3) // 15% of 20
    expect(new Set(wave.map((p) => p.id)).size).toBe(20)
  })

  it('redistributes unused slots when weak/strong buckets are empty', () => {
    const posts = Array.from({ length: 8 }, (_, i) => makePost(`p_${i}`, i))
    const wave = generateWave(posts, new Map(), {
      mode: 'weakness',
      waveSize: 15,
      rng: createSeededRng(7),
    })
    expect(wave).toHaveLength(8)
    expect(new Set(wave.map((p) => p.id)).size).toBe(8)
  })

  it('prevents adjacent duplicates across wave boundaries', () => {
    const posts = Array.from({ length: 6 }, (_, i) => makePost(`p_${i}`, i))
    for (let seed = 1; seed <= 30; seed++) {
      const rng = createSeededRng(seed)
      const wave1 = generateWave(posts, new Map(), {
        mode: 'random',
        waveSize: 6,
        rng,
      })
      const tailIds = wave1.slice(-3).map((p) => p.id)
      const wave2 = generateWave(posts, new Map(), {
        mode: 'random',
        waveSize: 6,
        recentPostIds: tailIds,
        rng,
      })
      expect(wave2[0].id).not.toBe(wave1[wave1.length - 1].id)
      expect(tailIds.includes(wave2[0].id)).toBe(false)
    }
  })

  it('supports pure random mode without mutating original posts', () => {
    const posts = Array.from({ length: 10 }, (_, i) => makePost(`p_${i}`, i))
    const originalIds = posts.map((p) => p.id)
    const wave = generateWave(posts, new Map(), {
      mode: 'random',
      waveSize: 10,
      rng: createSeededRng(99),
    })
    expect(posts.map((p) => p.id)).toEqual(originalIds)
    expect(wave).toHaveLength(10)
    expect(new Set(wave.map((p) => p.id)).size).toBe(10)
  })

  it('extracts question numbers and supports sequential ordered mode across split imports', () => {
    expect(
      extractQuestionNumber({ id: 'sc_2024_autumn_am2_q12', text: '', order: 0 }),
    ).toBe(12)
    expect(
      extractQuestionNumber({ id: 'custom_a', text: '【問7】問題文', order: 0 }),
    ).toBe(7)
    expect(
      extractQuestionNumber({ id: 'custom_b', text: 'テスト', order: 4 }),
    ).toBe(5)

    // Out-of-order posts as if Q10, Q2, Q1, Q15 were imported in split batches
    const posts = [
      makePost('sc_2024_autumn_am2_q10', 0),
      makePost('sc_2024_autumn_am2_q02', 1),
      makePost('sc_2024_autumn_am2_q01', 0),
      makePost('sc_2024_autumn_am2_q15', 1),
    ]

    const page1 = generateWave(posts, new Map(), {
      mode: 'ordered',
      waveSize: 2,
      offset: 0,
    })
    const page2 = generateWave(posts, new Map(), {
      mode: 'ordered',
      waveSize: 2,
      offset: 2,
    })

    expect(page1.map((p) => p.id)).toEqual([
      'sc_2024_autumn_am2_q01',
      'sc_2024_autumn_am2_q02',
    ])
    expect(page2.map((p) => p.id)).toEqual([
      'sc_2024_autumn_am2_q10',
      'sc_2024_autumn_am2_q15',
    ])
  })
})
