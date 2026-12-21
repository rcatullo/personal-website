import NewPostButton from "app/components/ui/ui_new_post_button"
import Posts from 'app/components/posts_component'
import { listPublishedPosts } from 'services/post_service'
import { writeError } from 'external/external_logger'

export const metadata = {
  title: 'The Stacks',
  description: 'A series of math blog posts.',
  alternates: { canonical: '/stacks' },
  openGraph: {
    title: 'The Stacks',
    description: 'A series of math blog posts.',
    url: '/stacks',
    siteName: 'Ryan Catullo',
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: 'The Stacks',
    description: 'A series of math blog posts.',
  },
}

export const revalidate = 3600;
export default async function Page() {
  let posts;
  let postsUnavailable = false;
  try {
    posts = await listPublishedPosts();
  } catch (err) {
    writeError('stacks_posts_load_failed', err);
    posts = [];
    postsUnavailable = true;
  }

  if (postsUnavailable) {
    return (
      <section>
        <h1 className="font-semibold text-2xl mb-1 tracking-tighter">The Stacks</h1>
        <p className="text-muted dark:text-muted-on-dark">
          Posts are temporarily unavailable.
        </p>
      </section>
    )
  }

  if (!posts || posts.length === 0) {
    return <p className="text-muted dark:text-muted-on-dark">No posts found.</p>
  }

  return (
    <section>
      <h1 className="font-semibold text-2xl mb-1 tracking-tighter">The Stacks</h1>
      <div className='mb-8'>
        <strong className="font-semibold bg-clip-text text-transparent bg-gradient-to-r from-light-platinum via-light-aztec-gold to-light-dirty-brown dark:from-dirty-brown dark:via-aztec-gold dark:to-platinum">pure mathematics blog</strong>
      </div>
      <NewPostButton/>
      <Posts params={posts} />
    </section>
  )
}
