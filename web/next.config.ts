import type { NextConfig } from 'next';
import path from 'node:path';

const nextConfig: NextConfig = {
  transpilePackages: ['three', '@react-three/fiber'],
  // Pin the tracing root to this app so Next doesn't get confused by the
  // sibling root package-lock.json (deploy tooling lives at the repo root).
  outputFileTracingRoot: path.join(__dirname),
};

export default nextConfig;
