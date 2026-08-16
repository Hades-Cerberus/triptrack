import { useState, useRef, useCallback } from "react";

/**
 * Simple pull-to-refresh for a page that scrolls with the document/window.
 * Attach the returned touch handlers to the page's root element.
 */
export function usePullToRefresh(onRefresh, { threshold = 70, max = 100 } = {}) {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const startY = useRef(null);
  const pulling = useRef(false);

  const onTouchStart = useCallback(
    (e) => {
      if (refreshing) return;
      if (window.scrollY <= 0) {
        startY.current = e.touches[0].clientY;
        pulling.current = true;
      }
    },
    [refreshing]
  );

  const onTouchMove = useCallback(
    (e) => {
      if (!pulling.current || startY.current == null) return;
      const delta = e.touches[0].clientY - startY.current;
      if (delta > 0) {
        setPull(Math.min(max, delta * 0.5));
      }
    },
    [max]
  );

  const onTouchEnd = useCallback(async () => {
    if (!pulling.current) return;
    pulling.current = false;
    startY.current = null;
    if (pull >= threshold) {
      setRefreshing(true);
      setPull(threshold);
      try {
        await onRefresh();
      } finally {
        setRefreshing(false);
        setPull(0);
      }
    } else {
      setPull(0);
    }
  }, [pull, threshold, onRefresh]);

  return { pull, refreshing, onTouchStart, onTouchMove, onTouchEnd };
}