import fs from 'node:fs';
import path from 'node:path';
import type { NextConfig } from 'next';

const isCapacitorBuild = process.env.CAPACITOR_BUILD === 'true';
const hasGoogleServices = fs.existsSync(
  path.join(process.cwd(), 'android', 'app', 'google-services.json'),
);

const nextConfig: NextConfig = {
  ...(isCapacitorBuild
    ? {
        output: 'export',
        distDir: 'out',
        trailingSlash: true,
      }
    : {}),
  env: {
    NEXT_PUBLIC_ANDROID_FCM_READY: hasGoogleServices ? 'true' : 'false',
  },
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
