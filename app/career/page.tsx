export const metadata = {
  title: 'Career',
  description: 'Ryan Catullo — software engineer at Prelim, Stanford mathematics and computer science, based in Boston.',
  alternates: { canonical: '/career' },
  openGraph: {
    title: 'Career | Ryan Catullo',
    description: 'Software engineer at Prelim building banking and lending onboarding product. Stanford BS Mathematics, MS Computer Science.',
    url: '/career',
    siteName: 'Ryan Catullo',
    locale: 'en_US',
    type: 'profile',
  },
  twitter: {
    card: 'summary',
    title: 'Career | Ryan Catullo',
    description: 'Software engineer at Prelim. Stanford mathematics and computer science.',
  },
}

export default function Page() {
  return (
    <section>
      <h1 className="font-semibold text-2xl mb-2 tracking-tighter">Career</h1>
      <p className="mb-8">
        I am a software engineer based in Boston, working on product at{' '}
        <a className="underline" href="https://prelim.com" rel="noopener noreferrer" target="_blank">Prelim</a>,
        where I build banking and lending onboarding software. My background is in
        mathematics and theoretical computer science, and I like problems where
        rigorous foundations meet real product constraints.
      </p>
      <h2 className="text-xl mb-4">Experience</h2>
      <ul className="list-disc space-y-4 mb-8">
        <li>
          <span className="italic">Software Engineer, Product</span>
          {', Prelim, 2026–present. Building account-opening and onboarding product for banks and credit unions across banking and lending.'}
        </li>
      </ul>
      <h2 className="text-xl mb-4">Education</h2>
      <ul className="list-disc space-y-4 mb-8">
        <li>
          <span className="italic">MS, Computer Science</span>
          {', Stanford University, 2026. Coterminal master\u2019s with a focus in theoretical computer science.'}
        </li>
        <li>
          <span className="italic">BS, Mathematics</span>
          {', Stanford University, 2025. Research in algebraic geometry through the Stanford Undergraduate Research Institute in Mathematics.'}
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
        Product engineering, TypeScript and React, backend systems, machine
        learning, algebraic geometry, and theoretical computer science.
      </p>
      <h2 className="text-xl mb-2">Contact</h2>
      <p className="mb-8">
        The best way to reach me is by email at{' '}
        <a className="underline" href="mailto:rcatullo@alumni.stanford.edu">rcatullo@alumni.stanford.edu</a>.
      </p>
    </section>
  )
}
