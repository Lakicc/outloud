import { useEffect, useState, type ComponentProps } from "react";
import { T } from "./ui";

/** Writes a new task's title in, a few letters at a time. */
export function WrittenText({ text, delay = 0, ...props }: ComponentProps<typeof T> & { text: string; delay?: number }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let id: ReturnType<typeof setInterval> | undefined;
    const step = Math.max(1, Math.ceil(text.length / 30));
    const start = setTimeout(() => {
      id = setInterval(() => {
        setCount((n) => {
          if (n + step >= text.length) clearInterval(id);
          return n + step;
        });
      }, 28);
    }, delay);
    return () => {
      clearTimeout(start);
      clearInterval(id);
    };
  }, [text, delay]);

  return (
    <T {...props} accessibilityLabel={text}>
      {text.slice(0, count)}
      {/* The rest stays in place, invisible, so the row never reflows. */}
      <T {...props} color="transparent">
        {text.slice(count)}
      </T>
    </T>
  );
}
