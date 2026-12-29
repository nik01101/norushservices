'use client';

import * as React from 'react';
import Image, { type StaticImageData } from 'next/image';
import * as Dialog from '@radix-ui/react-dialog';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { SPRINGS, clamp, lerp } from '@/lib/motion';
import { useSpring } from '@/lib/use-spring';

export interface LightboxImage {
  id: number;
  src: StaticImageData;
  /** Small copy for the grid. */
  thumb: StaticImageData;
  alt: string;
}

interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Where a picture sits when it is open: as large as fits, centred. */
function frameFor(image: LightboxImage): Rect {
  const pad = window.innerWidth < 640 ? 12 : 72;
  const { width: w, height: h } = image.src;
  const scale = Math.min((window.innerWidth - pad * 2) / w, (window.innerHeight - 144) / h);
  return {
    width: w * scale,
    height: h * scale,
    left: (window.innerWidth - w * scale) / 2,
    top: (window.innerHeight - h * scale) / 2,
  };
}

/**
 * Photo grid whose thumbnails grow into a full-screen viewer and shrink back to their place.
 * Swipe sideways to browse, pull down to close; arrows and Esc work too.
 */
export function Lightbox({ images }: { images: LightboxImage[] }) {
  const thumbs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const photos = React.useRef(new Map<number, HTMLDivElement>());
  const backdrop = React.useRef<HTMLDivElement>(null);
  const chrome = React.useRef<HTMLDivElement>(null);
  const [index, setIndex] = React.useState<number | null>(null);
  const indexRef = React.useRef(0);
  const closing = React.useRef(false);
  const drag = React.useRef<{ x: number; y: number; axis: 'x' | 'y' | null; from: number; lastX: number; lastY: number; lastT: number; vx: number; vy: number } | null>(null);

  const paint = () => {
    const i = indexRef.current;
    const p = open.get();
    const dy = pull.get();
    const fade = clamp(p) * (1 - clamp(dy / 500) * 0.7);
    if (backdrop.current) backdrop.current.style.opacity = `${fade}`;
    if (chrome.current) chrome.current.style.opacity = `${clamp(p * 2 - 1) * (dy > 4 ? 0 : 1)}`;
    photos.current.forEach((el, k) => {
      const frame = frameFor(images[k]);
      let rect = frame;
      let radius = 12;
      if (k === i) {
        const from = thumbs.current[k]!.getBoundingClientRect();
        rect = {
          left: lerp(from.left, frame.left, p),
          top: lerp(from.top, frame.top, p),
          width: lerp(from.width, frame.width, p),
          height: lerp(from.height, frame.height, p),
        };
        radius = lerp(8, 12, p);
      }
      const shift = (k - slide.get()) * (window.innerWidth + 24);
      const scale = k === i ? 1 - 0.4 * clamp(dy / window.innerHeight) : 1;
      el.style.width = `${rect.width}px`;
      el.style.height = `${rect.height}px`;
      el.style.borderRadius = `${radius}px`;
      el.style.transform = `translate3d(${rect.left + shift}px, ${rect.top + (k === i ? dy : 0)}px, 0) scale(${scale})`;
      el.style.visibility = k === i || p > 0.98 ? 'visible' : 'hidden';
    });
  };
  const open = useSpring(0, paint, SPRINGS.smooth);
  const slide = useSpring(0, paint, SPRINGS.smooth);
  const pull = useSpring(0, paint, SPRINGS.smooth);

  const isOpen = index !== null;
  // new pictures mount as you browse; put them in place before they are seen
  React.useLayoutEffect(() => {
    if (isOpen) paint();
  });
  React.useEffect(() => {
    if (!isOpen) return;
    const onResize = () => paint();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const show = (i: number) => {
    closing.current = false;
    indexRef.current = i;
    slide.set(i);
    pull.set(0);
    open.set(0);
    setIndex(i);
    open.to(1);
  };

  const go = (i: number, v?: number) => {
    if (closing.current) return;
    const next = clamp(i, 0, images.length - 1);
    indexRef.current = next;
    setIndex(next);
    slide.to(next, { v });
  };

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    const thumb = thumbs.current[indexRef.current]!;
    const r = thumb.getBoundingClientRect();
    // the picture on screen may not be the one that was opened: bring its place into view
    if (r.top < 80 || r.bottom > window.innerHeight) thumb.scrollIntoView({ block: 'center' });
    slide.to(indexRef.current);
    pull.to(0);
    open.to(0, {
      onRest: () => {
        closing.current = false;
        setIndex(null);
      },
    });
  };

  const release = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.axis) return;
    const still = e.timeStamp - d.lastT > 100;
    if (d.axis === 'y') {
      const landing = pull.get() + (still ? 0 : d.vy * 0.2);
      if (landing > 80) close();
      else pull.to(0);
    } else {
      const v = still ? 0 : d.vx;
      const travelled = slide.get() + v * 0.2 - d.from;
      go(d.from + (travelled > 0.3 ? 1 : travelled < -0.3 ? -1 : 0), v);
    }
  };

  const arrow =
    'pointer-events-auto absolute top-1/2 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/30 disabled:opacity-30 sm:flex focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white';

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3">
        {images.map((image, i) => (
          <button
            key={image.id}
            type="button"
            ref={(el) => {
              thumbs.current[i] = el;
            }}
            onClick={() => show(i)}
            aria-label={`Open photo ${i + 1} of ${images.length}`}
            className="group relative aspect-square overflow-hidden rounded-lg shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            style={{ visibility: index === i ? 'hidden' : undefined }}
          >
            <Image
              src={image.thumb}
              alt={image.alt}
              fill
              className="object-cover transition-transform duration-300 ease-in-out group-hover:scale-105"
              sizes="(max-width: 1024px) 50vw, 33vw"
              placeholder="blur"
            />
          </button>
        ))}
      </div>

      <Dialog.Root open={isOpen} onOpenChange={(o) => !o && close()}>
        <Dialog.Portal>
          <div ref={backdrop} className="fixed inset-0 z-50 bg-[#1d1412] opacity-0" />
          <Dialog.Content
            aria-describedby={undefined}
            className="fixed inset-0 z-50 touch-none select-none overflow-hidden outline-none"
            onOpenAutoFocus={(e) => {
              // focus the viewer itself, so arrows work and no button looks pressed
              e.preventDefault();
              (e.currentTarget as HTMLElement).focus();
            }}
            onCloseAutoFocus={(e) => {
              e.preventDefault();
              thumbs.current[indexRef.current]?.focus({ preventScroll: true });
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') go(indexRef.current + 1);
              if (e.key === 'ArrowLeft') go(indexRef.current - 1);
            }}
            onDragStart={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              if (e.button !== 0 || closing.current || (e.target as HTMLElement).closest('button')) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { x: e.clientX, y: e.clientY, axis: null, from: indexRef.current, lastX: e.clientX, lastY: e.clientY, lastT: e.timeStamp, vx: 0, vy: 0 };
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d) return;
              const dx = e.clientX - d.x;
              const dy = e.clientY - d.y;
              if (!d.axis) {
                if (Math.hypot(dx, dy) < 6) return;
                d.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
              }
              const dt = (e.timeStamp - d.lastT) / 1000;
              if (dt > 0) {
                d.vx = -(e.clientX - d.lastX) / window.innerWidth / dt;
                d.vy = (e.clientY - d.lastY) / dt;
              }
              d.lastX = e.clientX;
              d.lastY = e.clientY;
              d.lastT = e.timeStamp;
              if (d.axis === 'y') return pull.set(Math.max(0, dy));
              const to = d.from - dx / window.innerWidth;
              const end = clamp(to, 0, images.length - 1);
              slide.set(end + (to - end) * 0.3); // rubber band past either end
            }}
            onPointerUp={(e) => {
              const pressed = drag.current && !drag.current.axis;
              release(e);
              // a click beside the picture closes it
              if (!pressed) return;
              const r = photos.current.get(indexRef.current)?.getBoundingClientRect();
              if (r && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) close();
            }}
            onPointerCancel={release}
          >
            <Dialog.Title className="sr-only">Photo viewer</Dialog.Title>
            {isOpen &&
              images.map((image, k) =>
                Math.abs(k - index) > 1 ? null : (
                  <div
                    key={image.id}
                    ref={(el) => {
                      if (el) photos.current.set(k, el);
                      else photos.current.delete(k);
                    }}
                    aria-hidden={k !== index}
                    className="absolute left-0 top-0 overflow-hidden will-change-transform"
                  >
                    {/* the thumbnail is already loaded: show it until the large version arrives */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={thumbs.current[k]?.querySelector('img')?.currentSrc || image.src.blurDataURL}
                      alt=""
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                    <Image src={image.src} alt={image.alt} fill sizes="100vw" loading="eager" className="object-cover" />
                  </div>
                ),
              )}
            {isOpen && (
              <div ref={chrome} className="pointer-events-none absolute inset-0 opacity-0">
                <span role="status" className="absolute left-4 top-5 text-sm font-medium tabular-nums text-white">
                  <span className="sr-only">Photo </span>
                  {index + 1} / {images.length}
                </span>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={close}
                  className="pointer-events-auto absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <X className="h-5 w-5" />
                </button>
                <button type="button" aria-label="Previous photo" disabled={index === 0} onClick={() => go(index - 1)} className={`${arrow} left-3`}>
                  <ChevronLeft className="h-6 w-6" />
                </button>
                <button type="button" aria-label="Next photo" disabled={index === images.length - 1} onClick={() => go(index + 1)} className={`${arrow} right-3`}>
                  <ChevronRight className="h-6 w-6" />
                </button>
              </div>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
