export const metadata = {
  title: 'Career',
  description: 'Ryan Catullo — software engineer at Prelim, previously founding engineer at Emanate AI. Stanford BS Mathematics with Honors, MS Computer Science, AI track. Based in Boston.',
  alternates: { canonical: '/career' },
  openGraph: {
    title: 'Career | Ryan Catullo',
    description: 'Software Engineer, Product at Prelim. Previously Founding Engineer at Emanate AI. Stanford mathematics and computer science, AI track.',
    url: '/career',
    siteName: 'Ryan Catullo',
    locale: 'en_US',
    type: 'profile',
  },
  twitter: {
    card: 'summary',
    title: 'Career | Ryan Catullo',
    description: 'Software engineer at Prelim, previously founding engineer at Emanate AI. Stanford BS Mathematics with Honors, MS Computer Science, AI track.',
  },
}

export default function Page() {
  return (
    <section>
      <h1 className="font-semibold text-2xl mb-2 tracking-tighter">Career</h1>
      <p className="mb-8">
        I am a software engineer based in Boston, working on product at{' '}
        <a className="underline" href="https://prelim.com" rel="noopener noreferrer" target="_blank">Prelim</a>,
        where I build banking and lending onboarding software. Before that I was a
        founding engineer at Emanate AI. My background is in mathematics and
        artificial intelligence, and I like problems where rigorous foundations
        meet real product constraints.
      </p>
      <h2 className="text-xl mb-4">Experience</h2>
      <ul className="list-disc space-y-4 mb-8">
        <li>
          <span className="italic">Software Engineer, Product</span>
          {', Prelim, June 2026–present. Building account-opening and onboarding product for banks and credit unions across banking and lending.'}
        </li>
        <li>
          <span className="italic">Founding Engineer, Member of Technical Staff</span>
          {', Emanate AI, January–June 2026, San Francisco. Shipped client-facing features end to end for an AI revenue engine for industrial manufacturers, including a chat-based lead research workflow composing people and company data APIs with LLM enrichment into structured lead lists.'}
        </li>
        <li>
          <span className="italic">Teaching Assistant</span>
          {', Stanford University, from September 2024. Taught Math 51 and Math 21.'}
        </li>
        <li>
          <span className="italic">Research Assistant</span>
          {', Stanford University, June 2023–June 2025. Honors thesis research under Xinwen Zhu on the affine Grassmannian.'}
        </li>
      </ul>
      <h2 className="text-xl mb-4">Education</h2>
      <ul className="list-disc space-y-4 mb-8">
        <li>
          <span className="italic">MS, Computer Science, AI Track</span>
          {', Stanford University, September 2025–June 2026. GPA 4.0. Coursework in deep reinforcement learning, parallel computing, deep learning, and natural language processing.'}
        </li>
        <li>
          <span className="italic">BS, Mathematics with Honors</span>
          {', Stanford University, September 2021–June 2025. GPA 3.993. Research in algebraic geometry through the Stanford Undergraduate Research Institute in Mathematics.'}
        </li>
      </ul>
      <h2 className="text-xl mb-4">Selected projects</h2>
      <ul className="list-disc space-y-4 mb-8">
        <li>
          <span className="italic">TReK</span>
          {', December 2025. Biomedical knowledge graph with question answering.'}
        </li>
        <li>
          <span className="italic">Fused Conv2D–Maxpool Kernel</span>
          {', September 2025. NKI kernel achieving a 100x speedup at 92.6% MFU.'}
        </li>
      </ul>
      <h2 className="text-xl mb-4">Research and writing</h2>
      <p className="mb-8">
        My <a className="underline" href="/projects">projects page</a> collects papers
        and notes, including work on algebraic geometry codes, complexity of
        two-player games, and admissible covers. I also write{' '}
        <a className="underline" href="/stacks">The Stacks</a>, a blog on pure
        mathematics and machine learning topics I want to understand properly.
      </p>
      <h2 className="text-xl mb-4">Skills</h2>
      <p className="mb-8">
        Product engineering, machine learning and NLP, PyTorch, TensorFlow,
        Transformers, DSLs, CUDA, TypeScript and React, backend and cloud
        systems, CI/CD, algebraic geometry.
      </p>
    </section>
  )
}
