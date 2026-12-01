import type { MetadataRoute } from 'next';

export const dynamic = 'force-static';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'TaskFlow Workspace',
    short_name: 'TaskFlow',
    description:
      'Multi-company task, deadline, delay tracking, analytics, and team coordination platform',
    start_url: '/my-work',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait-primary',
    background_color: '#f8fafc',
    theme_color: '#0158ff',
    icons: [
      {
        src: '/logo.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/logo.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    shortcuts: [
      {
        name: 'My Work',
        short_name: 'My Work',
        url: '/my-work',
        icons: [{ src: '/logo.png', sizes: '192x192' }],
      },
      {
        name: 'Tasks',
        short_name: 'Tasks',
        url: '/tasks',
        icons: [{ src: '/logo.png', sizes: '192x192' }],
      },
      {
        name: 'Calendar',
        short_name: 'Calendar',
        url: '/calendar',
        icons: [{ src: '/logo.png', sizes: '192x192' }],
      },
      {
        name: 'Notifications',
        short_name: 'Alerts',
        url: '/notifications',
        icons: [{ src: '/logo.png', sizes: '192x192' }],
      },
    ],
  };
}
