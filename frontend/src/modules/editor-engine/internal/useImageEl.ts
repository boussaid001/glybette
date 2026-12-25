import { useEffect, useState } from "react";

/** HTMLImageElement loader — cached per src so re-renders don't refetch. */
const cache = new Map<string, HTMLImageElement>();

export function useImageEl(src: string): HTMLImageElement | undefined {
  const [img, setImg] = useState<HTMLImageElement | undefined>(cache.get(src));
  useEffect(() => {
    if (cache.has(src)) return; // initial state already holds the cached image
    const el = new window.Image();
    el.crossOrigin = "anonymous";
    el.onload = () => {
      cache.set(src, el);
      setImg(el);
    };
    el.src = src;
  }, [src]);
  return img;
}
