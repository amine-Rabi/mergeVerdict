'use client';

import { Canvas } from '@react-three/fiber';
import { Suspense } from 'react';
import { ShaderPlane } from './hero-shader';

/**
 * Presentation wrapper around the (unmodified) shader animation layer.
 *
 * Composition only — scale, camera, placement, lighting. The shader source and
 * every useFrame animation in ./hero-shader.tsx are left untouched. Colors come
 * from the design tokens so the animation sits inside the tribunal palette:
 * ember (#ff5722) -> warm ink.
 */
export default function Hero3D() {
  return (
    <div className="absolute inset-0" aria-hidden>
      <Canvas
        camera={{ position: [0, 0, 5], fov: 45 }}
        gl={{ antialias: true, alpha: true }}
        dpr={[1, 2]}
      >
        <Suspense fallback={null}>
          <ambientLight intensity={0.6} />

          {/* full-bleed animated glow — the radial falloff vignettes the corners */}
          <group scale={3.2}>
            <ShaderPlane position={[0, 0, 0]} color1="#ff5722" color2="#ffe4d6" />
          </group>
        </Suspense>
      </Canvas>
    </div>
  );
}
