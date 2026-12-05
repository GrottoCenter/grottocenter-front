import { useState } from 'react';
import { isInstalledApp } from '@/utils/installedApp';

// True when it makes sense to show a "download the app" CTA to this visitor —
// i.e. they are NOT already running the installed PWA / Android TWA.
// This is intentionally captured once: promotion depends on the launch context,
// not on browser UI changes during the session.
export function useCanPromoteApp() {
  const [canPromote] = useState(
    () => typeof window !== 'undefined' && !isInstalledApp()
  );
  return canPromote;
}
