import { getRedirectedPostSlug, listPublishedPosts, readPublishedPostBySlug } from 'services/post_service'
import { formatDate } from 'app/utils/format_date'
import { baseUrl } from 'app/sitemap'
import { CustomMDX } from 'app/components/mdx_component'
import Actions from 'app/components/drafting/drafting_actions'
import { notFound, permanentRedirect } from 'next/navigation'
import { NotFoundError } from 'services/service_errors'
import { buildPostMetadata } from 'services/post_metadata_service'
import { writeError } from 'external/external_logger'

export async function generateStaticParams() {
  try {
    const posts = await listPublishedPosts()
    return posts.map(({ slug }) => ({ slug }))
  } catch (err) {
    writeError('generate_static_params_failed', err)
    return []
  }
}

export const revalidate = 3600;

export async function generateMetadata({ params }) {
  const { slug } = await params;
  try {
    const post = await readPublishedPostBySlug(slug);
    return buildPostMetadata(post, baseUrl);
  } catch (err) {
    if (err instanceof NotFoundError) {
      return { title: 'Post not found', robots: { index: false, follow: false } };
    }
    throw err;
  }
}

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
    if (err instanceof NotFoundError) {
      const redirectedSlug = await getRedirectedPostSlug(slug);
      if (redirectedSlug) {
        permanentRedirect(`/stacks/${redirectedSlug}`);
      }
      notFound();
    }
    writeError('post_page_load_failed', err, { slug });
    throw err;
  }

    return (
        <section>
            <script
            type="application/ld+json"
            suppressHydrationWarning
            dangerouslySetInnerHTML={{
                __html: JSON.stringify({
                '@type': 'BlogPosting',
                headline: post.title,
                datePublished: post.published_at,
                dateModified: post.updated_at,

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