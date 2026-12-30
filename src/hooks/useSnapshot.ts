import { useQuery } from '@tanstack/react-query';
import type { Snapshot } from '../lib/types';

// The dashboard reads one frozen snapshot of the Google Sheet.
// To refresh after a new run, replace public/data/snapshot.json and rebuild.
async function fetchSnapshot(): Promise<Snapshot> {
  const res = await fetch('./data/snapshot.json');
  if (!res.ok) throw new Error(`Could not load data (${res.status})`);
  return res.json();
}

export function useSnapshot() {
  return useQuery({ queryKey: ['snapshot'], queryFn: fetchSnapshot, staleTime: Infinity });
}
