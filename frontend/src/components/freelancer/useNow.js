import { useEffect, useState } from 'react';

// Returns the current time and refreshes it every minute,
// so labels like "Posted 5 minutes ago" stay correct while the page is open.
export default function useNow(intervalMs = 60000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}
