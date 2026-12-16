import { useEffect, useState, type ReactNode, type CSSProperties } from 'react';

/**
 * Fixed-size design canvas, scaled to "contain" the window.
 * Each dashboard is authored at 2x the size it occupies in its reference video,
 * so pixel measurements from the frames translate directly (video px * 2).
 * Add ?native to the URL to disable scaling (1:1 pixels, scrollable).
 */
export function Stage({ width, height, background, children }: { width: number; height: number; background: string; children: ReactNode }) {
  const native = typeof location !== 'undefined' && location.search.includes('native');
  const [scale, setScale] = useState(1);
  useEffect(() => {
    if (native) return;
    const fit = () => setScale(Math.min(window.innerWidth / width, window.innerHeight / height));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [width, height, native]);
  const outer: CSSProperties = native
    ? { width, height, background }
    : { position: 'fixed', inset: 0, background, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' };
  const inner: CSSProperties = native
    ? { width, height, position: 'relative' }
    : { width, height, position: 'relative', flex: 'none', transform: `scale(${scale})`, transformOrigin: 'center center' };
  return (
    <div style={outer}>
      <div style={inner} className="stage">{children}</div>
    </div>
  );
}
