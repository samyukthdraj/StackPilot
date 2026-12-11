import gsap from "gsap";

/**
 * Attaches magnetic pointer hover attraction to `.magnetic-btn` elements inside `container`
 * using cached bounding rects, passive pointer listeners, and requestAnimationFrame throttling.
 */
export function attachMagneticButtons(container: HTMLElement): () => void {
  const buttons = container.querySelectorAll<HTMLElement>(".magnetic-btn");
  const cleanups: Array<() => void> = [];

  buttons.forEach((btn) => {
    const moveX = gsap.quickTo(btn, "x", { duration: 0.3, ease: "power2.out" });
    const moveY = gsap.quickTo(btn, "y", { duration: 0.3, ease: "power2.out" });

    let cachedRect: DOMRect | null = null;
    let rafId: number | null = null;
    let latestX = 0;
    let latestY = 0;

    const invalidateRect = () => {
      cachedRect = null;
    };

    const flushFrame = () => {
      rafId = null;
      if (!cachedRect) {
        cachedRect = btn.getBoundingClientRect();
      }
      const x = latestX - cachedRect.left - cachedRect.width / 2;
      const y = latestY - cachedRect.top - cachedRect.height / 2;
      moveX(x * 0.3);
      moveY(y * 0.3);
    };

    const onPointerEnter = () => {
      cachedRect = btn.getBoundingClientRect();
    };

    const onPointerMove = (e: PointerEvent) => {
      latestX = e.clientX;
      latestY = e.clientY;
      if (rafId === null) {
        rafId = requestAnimationFrame(flushFrame);
      }
    };

    const onPointerLeave = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      cachedRect = null;
      gsap.to(btn, {
        x: 0,
        y: 0,
        duration: 0.5,
        ease: "elastic.out(1, 0.3)",
        overwrite: "auto",
      });
    };

    btn.addEventListener("pointerenter", onPointerEnter, { passive: true });
    btn.addEventListener("pointermove", onPointerMove, { passive: true });
    btn.addEventListener("pointerleave", onPointerLeave, { passive: true });
    window.addEventListener("resize", invalidateRect, { passive: true });
    window.addEventListener("scroll", invalidateRect, { passive: true });

    cleanups.push(() => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      btn.removeEventListener("pointerenter", onPointerEnter);
      btn.removeEventListener("pointermove", onPointerMove);
      btn.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("resize", invalidateRect);
      window.removeEventListener("scroll", invalidateRect);
      gsap.set(btn, { clearProps: "x,y" });
    });
  });

  return () => {
    cleanups.forEach((fn) => fn());
  };
}
