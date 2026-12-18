import rss from '@astrojs/rss'
import type { APIContext } from 'astro'
import { getCollection } from 'astro:content'
import { formatDatePath } from '../../utils/blog'

export async function GET(context: APIContext) {
  const posts = (await getCollection('blog', ({ data }) => !data.draft)).sort(
    (a, b) => b.data.date.getTime() - a.data.date.getTime(),
  )

  return rss({
    title: 'Kyverno Blog',
    description:
      'News, releases, and articles from the Kyverno project, the policy engine for Kubernetes.',
    // `site` is not set in astro.config.mjs, so fall back to the production URL
    site: context.site ?? 'https://kyverno.io',
    items: posts.map((post) => ({
      title: post.data.title,
      pubDate: post.data.date,
      description: post.data.excerpt,
      categories: post.data.tags,
      // Same URL scheme as src/pages/blog/[...slug].astro
      link:
        post.data.externalURL ??
        `/blog/${formatDatePath(post.data.date)}/${post.id}`,
      customData: post.data.authors?.length
        ? post.data.authors
            .map(
              (author) => `<dc:creator><![CDATA[${author.name}]]></dc:creator>`,
            )
            .join('')
        : undefined,
    })),
    xmlns: { dc: 'http://purl.org/dc/elements/1.1/' },
    customData: '<language>en-us</language>',
  })
}
