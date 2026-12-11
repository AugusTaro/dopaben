import type { Post, SortMode, StudyState } from '../types/models'

export type PostCategory = 'weak' | 'new' | 'strong'

export function computeWeaknessScore(
  state?: Pick<StudyState, 'goodCount' | 'badCount'>,
): number {
  if (!state) return 0
  return state.badCount * 2 - state.goodCount
}

export function classifyPost(
  state?: Pick<StudyState, 'goodCount' | 'badCount'>,
): PostCategory {
  if (!state || (state.goodCount === 0 && state.badCount === 0)) {
    return 'new'
  }
  const score = computeWeaknessScore(state)
  return score > 0 ? 'weak' : 'strong'
}

/**
 * Extracts a natural question number from post.id (e.g. `_q05`) or post.text
 * (e.g. `【問5】` / `問5`), falling back to `post.order + 1`.
 */
export function extractQuestionNumber(
  post: Pick<Post, 'id' | 'text' | 'order'>,
): number {
  const idMatch = /(?:^|[_-])q(\d+)$/i.exec(post.id.trim())
  if (idMatch) {
    return Number.parseInt(idMatch[1], 10)
  }
  const textMatch = /^\s*【?(?:サンプル)?問\s*(\d+)/.exec(post.text)
  if (textMatch) {
    return Number.parseInt(textMatch[1], 10)
  }
  return post.order + 1
}

export function sortPostsInOrder(
  posts: readonly Post[],
  accountOrderMap?: ReadonlyMap<string, number>,
): Post[] {
  return [...posts].sort((a, b) => {
    if (a.accountId !== b.accountId) {
      const rankA = accountOrderMap?.get(a.accountId) ?? Number.MAX_SAFE_INTEGER
      const rankB = accountOrderMap?.get(b.accountId) ?? Number.MAX_SAFE_INTEGER
      if (rankA !== rankB) return rankA - rankB
      return a.accountId.localeCompare(b.accountId)
    }
    const numA = extractQuestionNumber(a)
    const numB = extractQuestionNumber(b)
    if (numA !== numB) return numA - numB
    if (a.order !== b.order) return a.order - b.order
    return a.id.localeCompare(b.id)
  })
}

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = arr[i]
    arr[i] = arr[j]
    arr[j] = tmp
  }
  return arr
}

function weightedSampleWithoutReplacement<T>(
  items: readonly T[],
  count: number,
  getWeight: (item: T) => number,
  rng: () => number,
): T[] {
  if (count <= 0 || items.length === 0) return []
  const pool = items.map((item) => ({
    item,
    weight: Math.max(0.1, getWeight(item)),
  }))
  const picked: T[] = []
  const limit = Math.min(count, pool.length)

  for (let i = 0; i < limit; i++) {
    let totalWeight = 0
    for (const entry of pool) {
      totalWeight += entry.weight
    }
    let roll = rng() * totalWeight
    let selectedIndex = pool.length - 1
    for (let j = 0; j < pool.length; j++) {
      roll -= pool[j].weight
      if (roll <= 0) {
        selectedIndex = j
        break
      }
    }
    picked.push(pool[selectedIndex].item)
    pool.splice(selectedIndex, 1)
  }

  return picked
}

export interface GenerateWaveOptions {
  mode: SortMode
  waveSize?: number
  recentPostIds?: readonly string[]
  offset?: number
  accountOrderMap?: ReadonlyMap<string, number>
  rng?: () => number
}

/**
 * Generates the next timeline wave of posts without mutating input arrays.
 * - Ordered mode returns posts sequentially by account and question number (Q1..Q25).
 * - Weakness mode targets 55% weak / 30% new / 15% strong, dynamically redistributing
 *   unused slots if any bucket is smaller than its target allocation.
 * - Random mode uses Fisher-Yates shuffle.
 * - Boundary protection prevents the start of a shuffled wave from immediately repeating
 *   the tail of the previous wave when pool size allows.
 */
export function generateWave(
  posts: readonly Post[],
  statesMap: ReadonlyMap<string, StudyState>,
  options: GenerateWaveOptions,
): Post[] {
  if (posts.length === 0) return []

  if (options.mode === 'ordered') {
    const sorted = sortPostsInOrder(posts, options.accountOrderMap)
    const size = options.waveSize ?? 25
    const start = Math.max(0, options.offset ?? 0)
    return sorted.slice(start, start + size)
  }

  const rng = options.rng ?? Math.random
  const desiredSize = options.waveSize ?? 15
  const targetSize = Math.min(desiredSize, posts.length)

  let selected: Post[]

  if (options.mode === 'random') {
    selected = shuffle(posts, rng).slice(0, targetSize)
  } else {
    const weakPool: Post[] = []
    const newPool: Post[] = []
    const strongPool: Post[] = []

    for (const post of posts) {
      const state = statesMap.get(post.id)
      const category = classifyPost(state)
      if (category === 'weak') weakPool.push(post)
      else if (category === 'new') newPool.push(post)
      else strongPool.push(post)
    }

    // Target proportions: weak 55%, new 30%, strong 15%
    const weakTarget = Math.round(targetSize * 0.55)
    let newTarget = Math.round(targetSize * 0.3)
    let strongTarget = targetSize - weakTarget - newTarget
    if (strongTarget < 0) {
      newTarget = Math.max(0, newTarget + strongTarget)
      strongTarget = 0
    }

    const counts = {
      weak: Math.min(weakTarget, weakPool.length),
      new: Math.min(newTarget, newPool.length),
      strong: Math.min(strongTarget, strongPool.length),
    }

    // Redistribute remaining slots across non-exhausted buckets in priority order
    let remaining = targetSize - (counts.weak + counts.new + counts.strong)
    const buckets: Array<{ key: PostCategory; pool: Post[] }> = [
      { key: 'weak', pool: weakPool },
      { key: 'new', pool: newPool },
      { key: 'strong', pool: strongPool },
    ]

    while (remaining > 0) {
      let progressed = false
      for (const bucket of buckets) {
        if (remaining === 0) break
        if (counts[bucket.key] < bucket.pool.length) {
          counts[bucket.key] += 1
          remaining -= 1
          progressed = true
        }
      }
      if (!progressed) break
    }

    const pickedWeak = weightedSampleWithoutReplacement(
      weakPool,
      counts.weak,
      (post) => Math.pow(computeWeaknessScore(statesMap.get(post.id)) + 1, 1.35),
      rng,
    )
    const pickedNew = shuffle(newPool, rng).slice(0, counts.new)
    const pickedStrong = weightedSampleWithoutReplacement(
      strongPool,
      counts.strong,
      (post) => {
        const score = computeWeaknessScore(statesMap.get(post.id))
        return 1 / (1 + Math.max(0, -score) * 0.35)
      },
      rng,
    )

    selected = shuffle([...pickedWeak, ...pickedNew, ...pickedStrong], rng)
  }

  // Prevent adjacent duplicates across wave boundaries
  const recent = options.recentPostIds ?? []
  if (selected.length > 1 && recent.length > 0) {
    const immediateLastId = recent[recent.length - 1]
    const recentSet = new Set(recent.slice(-Math.min(3, selected.length - 1)))

    if (selected[0].id === immediateLastId || recentSet.has(selected[0].id)) {
      let swapIdx = selected.findIndex((post) => !recentSet.has(post.id))
      if (swapIdx === -1) {
        swapIdx = selected.findIndex((post) => post.id !== immediateLastId)
      }
      if (swapIdx > 0) {
        const tmp = selected[0]
        selected[0] = selected[swapIdx]
        selected[swapIdx] = tmp
      }
    }

    if (selected.length > 2 && selected[1].id === immediateLastId) {
      const swapIdx = selected.findIndex(
        (post, idx) => idx >= 2 && !recentSet.has(post.id),
      )
      if (swapIdx >= 2) {
        const tmp = selected[1]
        selected[1] = selected[swapIdx]
        selected[swapIdx] = tmp
      }
    }
  }

  return selected
}
