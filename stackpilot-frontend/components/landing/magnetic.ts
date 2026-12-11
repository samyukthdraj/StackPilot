import gsap from "gsap";

/**
 * Attaches magnetic pointer hover attraction to `.magnetic-btn` elements inside `container`
 * and returns a cleanup function that removes all attached listeners.
 */
export function attachMagneticButtons(container: HTMLElement): () => void {
  const buttons = container.querySelectorAll<HTMLElement>(".magnetic-btn");
  const cleanups: Array<() => void> = [];

  buttons.forEach((btn) => {
    const onMouseMove = (e: MouseEvent) => {
      const rect = btn.getBoundingClientRect();
      const x = e.clientX - rect.left - rect.width / 2;
      const y = e.clientY - rect.top - rect.height / 2;

      gsap.to(btn, {
        x: x * 0.3,
        y: y * 0.3,
        duration: 0.3,
        ease: "power2.out",
      });
    };

    const onMouseLeave = () => {
      gsap.to(btn, {
        x: 0,
        y: 0,
        duration: 0.5,
        ease: "elastic.out(1, 0.3)",
      });
    };

    btn.addEventListener("mousemove", onMouseMove);
    btn.addEventListener("mouseleave", onMouseLeave);

    cleanups.push(() => {
      btn.removeEventListener("mousemove", onMouseMove);
      btn.removeEventListener("mouseleave", onMouseLeave);
      gsap.set(btn, { clearProps: "x,y" });
    });
  });

  return () => {
    cleanups.forEach((fn) => fn());
  };
}
