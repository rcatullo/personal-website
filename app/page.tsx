import fs from 'fs/promises'
import Posts from 'app/components/posts_component'
import { listPublishedPosts } from 'services/post_service';
import { CustomMDX } from 'app/components/mdx_component';
import { writeError } from 'external/external_logger';

export const metadata = {
  title: { absolute: 'Ryan Catullo' },
  description: 'Ryan Catullo — mathematics and computer science at Stanford, machine learning, and writing on pure mathematics.',
  alternates: { canonical: '/' },
  openGraph: {
    title: 'Ryan Catullo',
    description: 'Mathematics and computer science at Stanford, machine learning, and writing on pure mathematics.',
    url: '/',
    siteName: 'Ryan Catullo',
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: 'Ryan Catullo',
    description: 'Mathematics and computer science at Stanford, machine learning, and writing on pure mathematics.',
  },
};

export const revalidate = 3600;

export default async function Page() {

  const bioPath = `${process.cwd()}/app/bio.mdx`;
  let bio = await fs.readFile(bioPath, 'utf-8');
  let renderedBio;
  let posts;
  let postsUnavailable = false;
  try {
    renderedBio = await CustomMDX(bio);
  } catch (err) {
    writeError('home_bio_render_failed', err);
    renderedBio = '';
  }
  try {
    posts = await listPublishedPosts();
  } catch (err) {
    writeError('home_posts_load_failed', err);
    posts = [];
    postsUnavailable = true;
  }

    return (
    <section>
      <h1 className="mb-2 text-2xl font-semibold tracking-tighter">
        Ryan Catullo
      </h1>
      <h2 className="mb-8 text-xl tracking-tight">
        Mathematics and Computer Science @ Stanford University
      </h2>
      <article className="prose">
        { renderedBio }
      </article>
      <div className="my-8">
        {postsUnavailable ? (
          <p className="text-muted dark:text-muted-on-dark">
            Posts are temporarily unavailable.
          </p>
        ) : (
          <Posts params={posts}/>
        )}
      </div>
      <h2 className="mb-2 text-xl">
        Contact
      </h2>
      <p className="mb-8 text-left">
        {`Ryan Catullo`} <br />
        {`e: rcatullo@stanford.edu`} <br />
        {`p: 540-604-6019`}
      </p>
    </section>
  )
}
