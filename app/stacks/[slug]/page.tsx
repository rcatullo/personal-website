import { listPublishedPosts, readPublishedPostBySlug } from 'services/post_service'
import { formatDate } from 'app/utils/date_util'
import { baseUrl } from 'app/sitemap'
import { CustomMDX } from 'app/components/mdx_component'
import Actions from 'app/components/drafting/drafting_actions'
import { headers } from 'next/headers'

export async function generateStaticParams() {
  try {
    const posts = await listPublishedPosts()
    return posts.map(({ slug }) => ({ slug }))
  } catch {
    return []
  }
}

export const revalidate = 0;

export default async function Page({ params }) {

  const { slug } = await params;
  let post;
  let mdx;
  let renderedMdx;
  try {
    post = await readPublishedPostBySlug(slug);
    mdx = post.content;
    renderedMdx = await CustomMDX(mdx);
  } catch (err) {
    console.error(err);
    return <p className="text-muted dark:text-muted-on-dark">Not found.</p>
  }

    const nonce = (await headers()).get('x-nonce') ?? undefined
    return (
        <section>
            <script
            type="application/ld+json"
            nonce={nonce}
            suppressHydrationWarning
            dangerouslySetInnerHTML={{
                __html: JSON.stringify({
                '@type': 'BlogPosting',

                url: `${baseUrl}/stacks/${post.slug}`,
                author: {
                    '@type': 'Person',
                    name: 'Ryan Catullo',
                },
                }),
            }}
            />
            <h1 className="title font-semibold text-2xl tracking-tighter">
            {post.title}
            </h1>
            <div className="flex justify-between items-center mt-2 mb-8 text-sm">
            <p className="text-sm text-muted dark:text-muted-on-dark">
                {formatDate(post.published_at, false)}
            </p>
            </div>
            <article className="prose">
                { renderedMdx }
            </article>
            <Actions params={{ id: post.id, draft: false }} />
        </section>
    )
}