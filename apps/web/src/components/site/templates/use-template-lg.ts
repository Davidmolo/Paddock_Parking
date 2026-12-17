"use client";

import { useEffect, useState } from "react";

/** Parallax / tilt motion only at lg+ — keeps phones smooth. */
export function useTemplateLg() {
  const [lg, setLg] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => setLg(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return lg;
}