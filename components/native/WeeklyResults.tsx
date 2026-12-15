"use client";

import { useEffect, useState } from "react";

/**
 * This week's real result count, read from the site's own measurement store
 * (the same rows the funnel reads). One public aggregate: a count only, no
 * visitor data. It renders nothing until there is something real to show —
 * never a fabricated number, and never a zero presented as proof.
 */
export default function WeeklyResults() {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/_site/stats", { headers: { Accept: "application/json" } })
        .then((response) => (response.ok ? response.json() : null))
        .then((data) => {
          const n = data && Number.isFinite(Number(data?.results7d)) ? Number(data.results7d) : 0;
          if (alive) setCount(n);
        })
        .catch(() => {});
    // load now, again when the tab returns and on a slow poll, so a count
    // shown beside the tool reflects results made in this same visit
    load();
    document.addEventListener("visibilitychange", load);
    const timer = window.setInterval(load, 20000);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", load);
      window.clearInterval(timer);
    };
  }, []);

  if (count === null || count < 1) return null;
  return (
    <p className="ss-table-note ss-weekly-results">
      {count.toLocaleString("en-US")} {count === 1 ? "face generated" : "faces generated"} here in the last 7 days.
    </p>
  );
}
