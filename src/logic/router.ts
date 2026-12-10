import type { AppRoute } from '../types/models'

export function parseHash(hash: string): AppRoute {
  const cleaned = hash.replace(/^#/, '') || '/'
  const [pathPart, queryPart = ''] = cleaned.split('?')
  const params = new URLSearchParams(queryPart)

  if (pathPart === '/explore') {
    return {
      page: 'explore',
      query: params.get('q') ?? '',
      tag: params.get('tag') ?? '',
    }
  }

  if (pathPart === '/bookmarks') {
    return { page: 'bookmarks' }
  }

  if (pathPart === '/data') {
    return { page: 'data' }
  }

  if (pathPart.startsWith('/profile/')) {
    const accountId = decodeURIComponent(pathPart.slice('/profile/'.length))
    if (accountId) {
      return { page: 'profile', accountId }
    }
  }

  return { page: 'home' }
}

export function buildHash(route: AppRoute): string {
  switch (route.page) {
    case 'home':
      return '#/'
    case 'explore': {
      const params = new URLSearchParams()
      if (route.query) params.set('q', route.query)
      if (route.tag) params.set('tag', route.tag)
      const qs = params.toString()
      return qs ? `#/explore?${qs}` : '#/explore'
    }
    case 'bookmarks':
      return '#/bookmarks'
    case 'data':
      return '#/data'
    case 'profile':
      return `#/profile/${encodeURIComponent(route.accountId)}`
  }
}

export function navigateTo(route: AppRoute): void {
  const nextHash = buildHash(route)
  if (window.location.hash !== nextHash) {
    window.location.hash = nextHash
  }
}
