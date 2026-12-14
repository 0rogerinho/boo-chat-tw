export function firstTikTokImageUrl(...images: unknown[]): string | undefined {
  for (const image of images) {
    const details =
      image && typeof image === 'object' && !Array.isArray(image)
        ? (image as { url?: unknown; urlList?: unknown; url_list?: unknown; mUrls?: unknown })
        : { url: image }
    const { url } = details
    const urls =
      url && typeof url === 'object' && !Array.isArray(url)
        ? (url as { urlList?: unknown }).urlList
        : url

    for (const src of [urls, details.urlList, details.url_list, details.mUrls].flat()) {
      if (typeof src !== 'string' || !src) continue
      try {
        const parsed = new URL(src.startsWith('//') ? `https:${src}` : src)
        if (parsed.protocol === 'https:' && !parsed.username && !parsed.password) {
          return parsed.href
        }
      } catch {
        continue
      }
    }
  }
  return undefined
}
