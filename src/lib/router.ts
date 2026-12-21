import { useEffect, useState } from 'react';

/** Hash routes (#/drill/tally) so the build works on GitHub Pages with no server rewrites. */
export function useRoute(): string[] {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const f = () => setHash(window.location.hash);
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return hash.replace(/^#\/?/, '').split('/').filter(Boolean);
}

export function go(path: string): void {
  window.location.hash = '#/' + path.replace(/^\//, '');
  window.scrollTo(0, 0);
}
