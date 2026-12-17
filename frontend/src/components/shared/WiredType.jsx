import { useEffect, useRef } from "react";
import "./wired-type.css";

/**
 * Large type, part solid and part left as the network inside it.
 * A lens crosses the solid letters once when they come into view, then follows the mouse.
 * Decorative: whatever it says must also be written as text nearby.
 *
 * art: { viewBox, solid: { outline, mesh, nodes }, wired: { outline, mesh, nodes, signals } }
 */
export default function WiredType({ art, className = "", innerClassName }) {
  const ref = useRef(null);

  useEffect(() => {
    const type = ref.current;
    if (!("IntersectionObserver" in window)) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      type.classList.add("is-live");
      observer.disconnect();
    }, { threshold: 0.6 });
    observer.observe(type);
    return () => observer.disconnect();
  }, []);

  const moveLens = (event) => {
    if (event.pointerType !== "mouse") return;
    const box = ref.current.getBoundingClientRect();
    ref.current.style.setProperty("--lens-x", `${event.clientX - box.left}px`);
    ref.current.style.setProperty("--lens-y", `${event.clientY - box.top}px`);
  };

  const { viewBox, solid, wired } = art;
  return (
    <div className={`wired-stage ${className}`.trim()} aria-hidden="true" onPointerMove={moveLens}>
      <div className={innerClassName}>
        <div className="wired" ref={ref}>
          <svg viewBox={viewBox} focusable="false">
            <path className="wired-line" d={wired.outline} />
            <path className="wired-mesh" d={wired.mesh} />
            {wired.signals.map((d) => <path key={d} className="wired-route" d={d} />)}
            {wired.signals.map((d) => <path key={d} className={`wired-signal${d.endsWith("Z") ? " is-loop" : ""}`} d={d} pathLength="1" />)}
            <path className="wired-nodes" d={wired.nodes} />
          </svg>
          <svg className="wired-inside" viewBox={viewBox} focusable="false">
            <path className="wired-line" d={solid.outline} />
            <path className="wired-mesh" d={solid.mesh} />
            <path className="wired-nodes" d={solid.nodes} />
          </svg>
          <svg className="wired-solid" viewBox={viewBox} focusable="false">
            <path d={solid.outline} />
          </svg>
        </div>
      </div>
    </div>
  );
}
