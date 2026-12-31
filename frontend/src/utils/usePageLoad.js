import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Tracks the first load of a page: 'loading' -> 'ready' or 'error'.
 * `load` must put the data into the page's own state and throw when the server could not
 * be reached. `retry` shows the loading screen again and tries once more.
 */
export default function usePageLoad(load) {
  const [status, setStatus] = useState('loading');
  const loadRef = useRef(load);
  const aliveRef = useRef(true);

  useEffect(() => {
    loadRef.current = load;
  });

  const run = useCallback(async () => {
    try {
      await loadRef.current();
      if (aliveRef.current) setStatus('ready');
    } catch {
      if (aliveRef.current) setStatus('error');
    }
  }, []);

  useEffect(() => {
    aliveRef.current = true;
    Promise.resolve().then(run);
    return () => { aliveRef.current = false; };
  }, [run]);

  const retry = useCallback(() => {
    setStatus('loading');
    run();
  }, [run]);

  return { status, isLoading: status === 'loading', isError: status === 'error', retry };
}

/** For service results that carry `loadFailed` when the server could not be reached. */
export function assertLoaded(result) {
  if (!result || result.loadFailed) throw new Error('load failed');
  return result;
}
