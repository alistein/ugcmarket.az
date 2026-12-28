import { thumb } from "@/lib/image";

/**
 * The page's own photos, blurred, behind the top of the page and fading into it. Decorative. Without
 * photos: a soft brand tint, so the top never looks broken. The profile and its folders share one height, so
 * they look the same (founders, 2026-12-28). Phones: stronger colors that reach further down, since the pale
 * version was hardly visible there (founder, 2026-12-28).
 */
export function PortfolioCover({ images }: { images: (string | null)[] }) {
  const photos = images.filter((src): src is string => !!src).slice(0, 3);
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 top-0 h-[28rem] overflow-hidden [mask-image:linear-gradient(to_bottom,black_40%,transparent)] lg:h-[38.75rem] lg:[mask-image:linear-gradient(to_bottom,black_15%,transparent)]"
    >
      {photos.length ? (
        <div className="absolute -inset-x-16 -top-16 bottom-0 flex opacity-65 blur-[36px] brightness-125 saturate-[1.8] lg:opacity-55 lg:blur-[44px] lg:brightness-100 lg:saturate-100 dark:opacity-40">
          {Array.from({ length: 3 }, (_, i) => (
            // eslint-disable-next-line @next/next/no-img-element -- our own storage URL
            <img
              key={i}
              src={thumb(photos[i % photos.length], 64)}
              alt=""
              className="h-full w-1/3 object-cover"
            />
          ))}
        </div>
      ) : (
        <div className="size-full bg-linear-to-b from-brand-soft to-transparent" />
      )}
    </div>
  );
}
