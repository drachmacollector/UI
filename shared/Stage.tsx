import type { ReactNode } from 'react';

/**
 * Full-viewport container. Each dashboard lays itself out with CSS grid/flex
 * to fill the window; hero canvases size themselves with `useSize`.
 */
export function Stage({ background, children }: { background: string; children: ReactNode }) {
  return (
    <div className="stage" style={{ position: 'fixed', inset: 0, background, overflow: 'hidden' }}>
      {children}
    </div>
  );
}
