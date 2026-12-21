import { GradientHoverText } from "app/components/ui/ui_gradient_hover_text";
import { getProjectSections } from "services/project_service";

export const metadata = {
  title: 'Projects',
  description: 'A list of my projects and papers.',
  alternates: { canonical: '/projects' },
  openGraph: {
    title: 'Projects',
    description: 'A list of my projects and papers.',
    url: '/projects',
    siteName: 'Ryan Catullo',
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: 'Projects',
    description: 'A list of my projects and papers.',
  },
}

export default function Page() {
  return (
    <section>
      <h1 className="font-semibold text-2xl mb-8 tracking-tighter">Projects</h1>
      {getProjectSections().map((section) => (
        <div key={section.heading} className="mb-8">
          <h2 className="text-xl mb-4">{section.heading}</h2>
          <ul className="list-disc space-y-4">
            {section.projects.map((project) => (
              <li key={project.title}>
                <span className="italic">{project.title}</span>
                {`, ${project.detail}`}
                {project.link ? (
                  <>
                    {' Available '}
                    <a
                      rel="noopener noreferrer"
                      target="_blank"
                      href={project.link}
                      download>
                      <GradientHoverText wrapperClassName="relative inline-flex" gradientClassName="absolute top-0 bottom-0">here.</GradientHoverText>
                    </a>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}
