import { useEffect, useState } from 'react';

// Plain #name routing (the artifact host passes only #name through).
export function useHashRoute(fallback: string) {
  const read = () => location.hash.replace(/^#/, '') || fallback;
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const on = () => setRoute(read());
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  return route;
}
