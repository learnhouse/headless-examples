import React, { forwardRef, useCallback, useContext, useRef } from 'react';
import manifest from '@/src/generated/images.json';
import { HeadContext } from '@/src/lh/head';

// next/image on a static host. Raster images in public/ have resized WebP
// copies made at build time (scripts/images.mjs); this picks from those the
// way Next.js's image optimizer did: a `w` srcset when `sizes` or `fill` is
// set, otherwise 1x/2x candidates for the given width. SVGs, unknown files
// and `unoptimized` images are served as they are.

type Entry = { w: number; h: number; widths: number[]; hash: string };
const IMAGES = manifest as Record<string, Entry>;

type StaticImport = { src: string; width?: number; height?: number };

type Props = Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src' | 'width' | 'height' | 'loading'> & {
  src: string | StaticImport;
  alt: string;
  width?: number | `${number}`;
  height?: number | `${number}`;
  fill?: boolean;
  sizes?: string;
  priority?: boolean;
  preload?: boolean;
  loading?: 'lazy' | 'eager';
  quality?: number | `${number}`;
  unoptimized?: boolean;
  placeholder?: string;
  blurDataURL?: string;
  overrideSrc?: string;
  loader?: unknown;
};

const variant = (e: Entry, w: number) => `/_img/${e.hash}/${w}.webp`;

/** Smallest generated width that is at least `w` (or the largest one). */
function pick(e: Entry, w: number): number {
  return e.widths.find((x) => x >= w) ?? e.widths[e.widths.length - 1];
}

const FILL_STYLE: React.CSSProperties = {
  position: 'absolute',
  height: '100%',
  width: '100%',
  left: 0,
  top: 0,
  right: 0,
  bottom: 0,
  color: 'transparent',
};

const Image = forwardRef<HTMLImageElement, Props>(function Image(
  {
    src,
    alt,
    width,
    height,
    fill,
    sizes,
    priority,
    preload,
    loading,
    quality: _q,
    unoptimized,
    placeholder: _ph,
    blurDataURL: _b,
    overrideSrc,
    loader: _l,
    style,
    decoding,
    fetchPriority,
    onLoad,
    ...rest
  },
  ref,
) {
  const head = useContext(HeadContext);
  // An image can finish loading before React hydrates it, and then its load
  // event is never seen. Like next/image, report it as loaded on mount.
  const onLoadRef = useRef(onLoad);
  onLoadRef.current = onLoad;
  const setRef = useCallback(
    (img: HTMLImageElement | null) => {
      if (typeof ref === 'function') ref(img);
      else if (ref) ref.current = img;
      if (img && img.complete && img.naturalWidth > 0 && onLoadRef.current) {
        const handler = onLoadRef.current;
        queueMicrotask(() => handler({ currentTarget: img, target: img, type: 'load' } as unknown as React.SyntheticEvent<HTMLImageElement, Event>));
      }
    },
    [ref],
  );
  const path = typeof src === 'string' ? src : src.src;
  const staticW = typeof src === 'string' ? undefined : src.width;
  const staticH = typeof src === 'string' ? undefined : src.height;
  const w = width !== undefined ? Number(width) : fill ? undefined : staticW;
  const h = height !== undefined ? Number(height) : fill ? undefined : staticH;
  const entry = !unoptimized && path.startsWith('/') ? IMAGES[decodeURI(path.split('?')[0])] : undefined;

  let finalSrc = path;
  let srcSet: string | undefined;
  let finalSizes = sizes;
  if (entry) {
    if (sizes || fill) {
      finalSizes = sizes ?? '100vw';
      srcSet = entry.widths.map((x) => `${variant(entry, x)} ${x}w`).join(', ');
      finalSrc = variant(entry, entry.widths[entry.widths.length - 1]);
    } else {
      const base = w ?? entry.w;
      const one = pick(entry, base);
      const two = pick(entry, base * 2);
      srcSet = one === two ? `${variant(entry, one)} 1x` : `${variant(entry, one)} 1x, ${variant(entry, two)} 2x`;
      finalSrc = variant(entry, two);
    }
  }
  if (overrideSrc) finalSrc = overrideSrc;

  const eager = priority || preload || loading === 'eager';
  if ((priority || preload) && head) {
    head.preloadImage({ href: finalSrc, srcSet, sizes: finalSizes });
  }

  return (
    <img
      ref={setRef}
      alt={alt}
      onLoad={onLoad}
      {...rest}
      width={w}
      height={h}
      loading={eager ? undefined : 'lazy'}
      fetchPriority={priority ? 'high' : fetchPriority}
      decoding={decoding ?? 'async'}
      data-nimg={fill ? 'fill' : '1'}
      style={fill ? { ...FILL_STYLE, ...style } : { color: 'transparent', ...style }}
      sizes={finalSizes}
      srcSet={srcSet}
      src={finalSrc}
    />
  );
});

export default Image;
export type { Props as ImageProps };
