import { describe, expect, it } from 'vitest';
import { getProjectSections } from 'services/project_service';

describe('getProjectSections', () => {
  it('should include the CS course papers', () => {
    const titles = getProjectSections().flatMap((section) =>
      section.projects.map((project) => project.title),
    );
    expect(titles.some((title) => title.startsWith('MatSeparate'))).toBe(true);
    expect(titles.some((title) => title.startsWith('TReK'))).toBe(true);
    expect(titles.some((title) => title.startsWith('Sim2Real'))).toBe(true);
    expect(titles).toContain('CS 224N Final Project');
  });

  it('should credit Swaminathan as advisor, not coauthor', () => {
    const projects = getProjectSections().flatMap(
      (section) => section.projects,
    );
    const covers = projects.find((project) =>
      project.title.includes('Admissible Covers'),
    );
    expect(covers?.detail).toContain('advised by Mohan Swaminathan');
    expect(covers?.detail).not.toContain('with Mohan Swaminathan');
  });

  it('should exclude Euler Circle student papers and contact info', () => {
    const text = JSON.stringify(getProjectSections());
    expect(text).not.toContain('Euler Circle');
    expect(text).not.toContain('Cryptographic Hash Functions');
    expect(text).not.toContain('@');
    expect(text).not.toContain('mailto:');
  });
});
