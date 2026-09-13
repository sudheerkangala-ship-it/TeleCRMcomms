'use client';

import { useEffect, useState, Suspense } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

function NavProgressBarContent() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);

  // Complete progress bar on route change
  useEffect(() => {
    if (loading) {
      setProgress(100);
      const timer = setTimeout(() => {
        setLoading(false);
        setProgress(0);
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [pathname, searchParams]);

  // Listen for click on internal links
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement).closest('a');
      if (!target) return;

      const href = target.getAttribute('href');
      const targetAttr = target.getAttribute('target');

      // Ignore external, target=_blank, hash-only, or modifier clicks
      if (
        !href ||
        href.startsWith('http') ||
        href.startsWith('#') ||
        targetAttr === '_blank' ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }

      // Check if navigating to a different path or query
      const currentFull = window.location.pathname + window.location.search;
      if (href === currentFull || href === window.location.pathname) {
        return;
      }

      // Start progress
      setLoading(true);
      setProgress(25);

      // Trickle progress while waiting
      const trickle1 = setTimeout(() => setProgress(65), 150);
      const trickle2 = setTimeout(() => setProgress(85), 450);

      return () => {
        clearTimeout(trickle1);
        clearTimeout(trickle2);
      };
    };

    document.addEventListener('click', handleClick, { capture: true });
    return () => {
      document.removeEventListener('click', handleClick, { capture: true });
    };
  }, []);

  if (!loading && progress === 0) return null;

  return (
    <div
      className="fixed top-0 left-0 right-0 z-50 h-[3px] pointer-events-none transition-all duration-200 ease-out"
      style={{
        opacity: progress === 100 ? 0 : 1,
        transition: progress === 100 ? 'opacity 0.25s ease-out' : 'all 0.2s ease-out',
      }}
    >
      <div
        className="h-full bg-gradient-to-r from-[#003882] via-[#00D2FF] to-[#FF4D00] shadow-[0_0_8px_rgba(0,210,255,0.7)] transition-all duration-200 ease-out"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}

export function NavProgressBar() {
  return (
    <Suspense fallback={null}>
      <NavProgressBarContent />
    </Suspense>
  );
}
