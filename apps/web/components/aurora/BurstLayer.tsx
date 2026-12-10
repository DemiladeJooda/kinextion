"use client";

/**
 * Bursts at a point on the screen.
 *
 * Anything with `data-burst` sets one off when it's pressed, and `burstFrom`
 * does the same for moments that aren't presses, like a sign-up going through.
 */

import { useEffect, useRef, useState } from "react";
import { Burst } from "./Burst";

interface Spot {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly size: number;
}

const EVENT = "kx:burst";
const LASTS_MS = 1300;

export function burstFrom(element: Element | null, size = 420) {
  if (!element) return;
  const box = element.getBoundingClientRect();
  window.dispatchEvent(
    new CustomEvent(EVENT, { detail: { x: box.left + box.width / 2, y: box.top + box.height / 2, size } }),
  );
}

export function BurstLayer() {
  const [spots, setSpots] = useState<readonly Spot[]>([]);
  const next = useRef(0);

  useEffect(() => {
    const timers = new Set<number>();

    const add = (x: number, y: number, size: number) => {
      const id = next.current++;
      setSpots((list) => [...list.slice(-3), { id, x, y, size }]);
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        setSpots((list) => list.filter((s) => s.id !== id));
      }, LASTS_MS);
      timers.add(timer);
    };

    const onBurst = (e: Event) => {
      const { x, y, size } = (e as CustomEvent<Omit<Spot, "id">>).detail;
      add(x, y, size);
    };
    const onClick = (e: MouseEvent) => {
      const target = e.target instanceof Element ? e.target.closest("[data-burst]") : null;
      if (!target) return;
      // A press from the keyboard has no position, so use the control's middle.
      const box = target.getBoundingClientRect();
      const pointed = e.detail > 0;
      add(pointed ? e.clientX : box.left + box.width / 2, pointed ? e.clientY : box.top + box.height / 2, 220);
    };

    window.addEventListener(EVENT, onBurst);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener(EVENT, onBurst);
      document.removeEventListener("click", onClick, true);
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[70] overflow-hidden">
      {spots.map((s) => (
        <div key={s.id} className="absolute" style={{ left: s.x, top: s.y }}>
          <Burst size={s.size} />
        </div>
      ))}
    </div>
  );
}
