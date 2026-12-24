export interface NavItem {
  name: string;
  href: string;
}

export function buildNavItems(isAdmin: boolean): Record<string, NavItem> {
  return {
    home: {
      name: 'home',
      href: '/',
    },
    projects: {
      name: 'projects',
      href: '/projects',
    },
    career: {
      name: 'career',
      href: '/career',
    },
    stacks: {
      name: 'stacks',
      href: '/stacks',
    },
    ...(isAdmin
      ? {
          messages: {
            name: 'messages',
            href: '/admin/messages',
          },
        }
      : {
          contact: {
            name: 'contact',
            href: '/contact',
          },
        }),
  };
}
