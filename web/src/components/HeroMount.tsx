'use client';

import dynamic from 'next/dynamic';

// Client-only mount for the WebGL hero (Three.js needs the browser).
const Hero3D = dynamic(() => import('./Hero3D'), { ssr: false });

export default function HeroMount() {
  return <Hero3D />;
}
