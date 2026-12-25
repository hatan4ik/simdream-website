import Image from 'next/image';

// Official Sim Dream artwork from simdream.co.il: the orange airplane (#FF5500) and the
// cerulean wordmark (#2096C7). The Hebrew tagline is cut from the wordmark artwork, so the
// header shows the image alone and any tagline elsewhere (footer, flyout) is translated text
// (t.nav.brandSub). Logos are never mirrored in RTL.

/** Airplane mark and "SIM DREAM" wordmark. Size it with a height class, e.g. "h-8 w-auto". */
export function BrandLogo({
  className = 'h-8 w-auto',
  loading,
}: {
  className?: string;
  loading?: 'eager' | 'lazy';
}) {
  return (
    <Image
      src="/brand/simdream-logo.webp"
      alt="SIM DREAM"
      width={540}
      height={74}
      loading={loading}
      className={className}
    />
  );
}

/** The orange airplane on its own, for compact badges. Decorative unless a label is given. */
export function BrandMark({ className = 'w-10 h-10', label }: { className?: string; label?: string }) {
  return (
    <Image
      src="/brand/simdream-plane.png"
      alt={label ?? ''}
      aria-hidden={label ? undefined : true}
      width={520}
      height={520}
      className={className}
    />
  );
}
