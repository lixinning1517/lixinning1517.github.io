import { ArrowUp, Moon, Sun } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Low-cost "matrix rain" behind the home hero. Pauses when hidden or off-screen. */
export function MatrixRain() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context || reducedMotion()) return;
    const glyphs = "01アイウエオカキクケコサシスセソ{}[]<>$#%&*+=/\\|flagctfpwnrop0x".split("");
    const size = 15;
    let columns: number[] = [];
    let frame = 0;
    let last = 0;
    let visible = true;
    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      element.width = element.clientWidth * ratio;
      element.height = element.clientHeight * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      columns = Array.from({ length: Math.ceil(element.clientWidth / size) }, () => Math.random() * -40);
    };
    const draw = (time: number) => {
      frame = requestAnimationFrame(draw);
      if (!visible || document.hidden || time - last < 55) return;
      last = time;
      const styles = getComputedStyle(document.documentElement);
      context.fillStyle = styles.getPropertyValue("--rain-fade").trim() || "rgba(5,8,14,.14)";
      context.fillRect(0, 0, element.clientWidth, element.clientHeight);
      context.font = "600 " + (size - 2) + "px ui-monospace, Consolas, monospace";
      const head = styles.getPropertyValue("--rain-head").trim() || "#e0f2fe";
      const tail = styles.getPropertyValue("--rain-tail").trim() || "#38bdf8";
      columns.forEach((y, index) => {
        const char = glyphs[(Math.random() * glyphs.length) | 0];
        context.fillStyle = Math.random() > 0.94 ? head : tail;
        context.fillText(char, index * size, y * size);
        columns[index] = y * size > element.clientHeight && Math.random() > 0.975 ? 0 : y + 1;
      });
    };
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    observer.observe(element);
    resize();
    window.addEventListener("resize", resize);
    frame = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); window.removeEventListener("resize", resize); };
  }, []);
  return <canvas ref={canvas} className="matrix-rain" aria-hidden="true" />;
}

export function AccentToggle() {
  const toggle = () => {
    const root = document.documentElement;
    const next = root.dataset.accent === "violet" ? "cyan" : "violet";
    root.dataset.accent = next;
    try { localStorage.setItem("accent", next); } catch { /* private mode */ }
  };
  return <button type="button" className="icon-button accent-toggle" onClick={toggle} aria-label="切换配色（冰青 / 紫罗兰）" title="切换配色：冰青电蓝 / 赛博紫罗兰">
    <span className="accent-swatch" aria-hidden="true" />
  </button>;
}

export function ThemeToggle() {
  const toggle = () => {
    const root = document.documentElement;
    const next = root.dataset.theme === "light" ? "dark" : "light";
    root.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch { /* private mode */ }
  };
  // Both icons are rendered; CSS shows the right one so SSR and hydration always match.
  return <button type="button" className="icon-button theme-toggle" onClick={toggle} aria-label="切换明暗主题" title="切换明暗主题">
    <Sun size={19} className="icon-sun" /><Moon size={19} className="icon-moon" />
  </button>;
}

/** Global micro-interactions: card spotlight that follows the pointer, back-to-top button. */
export function SiteEffects() {
  const [showTop, setShowTop] = useState(false);
  useEffect(() => {
    const move = (event: PointerEvent) => {
      const card = (event.target as Element | null)?.closest?.<HTMLElement>(".note-card, .side-card, .attachment-card, .stats > div");
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mx", event.clientX - rect.left + "px");
      card.style.setProperty("--my", event.clientY - rect.top + "px");
    };
    const scroll = () => setShowTop(window.scrollY > 600);
    document.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("scroll", scroll, { passive: true });
    scroll();
    return () => { document.removeEventListener("pointermove", move); window.removeEventListener("scroll", scroll); };
  }, []);
  return <button type="button" className={"back-to-top" + (showTop ? " is-visible" : "")} aria-label="返回顶部" tabIndex={showTop ? 0 : -1}
    onClick={() => window.scrollTo({ top: 0, behavior: reducedMotion() ? "auto" : "smooth" })}><ArrowUp size={18} /></button>;
}
