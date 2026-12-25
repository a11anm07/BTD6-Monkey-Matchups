import { useEffect, useState } from 'react';

interface EntityPortraitProps {
  imagePath: string | null;
  name: string;
  size?: 'card' | 'hero';
  accentColor?: string;
}

export function EntityPortrait({
  imagePath,
  name,
  size = 'card',
}: EntityPortraitProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [imagePath]);

  const dimensions =
    size === 'hero'
      ? 'w-28 h-28 sm:w-36 sm:h-36'
      : 'w-24 h-24 sm:w-28 sm:h-28';

  const hasValidImage = Boolean(imagePath) && !imgError;

  if (!hasValidImage) {
    return (
      <div
        className="hidden"
        data-testid="portrait-blank"
        aria-hidden="true"
      />
    );
  }

  return (
    <div
      className={`relative shrink-0 flex items-center justify-center ${dimensions}`}
      data-testid="portrait-image"
    >
      <div
        className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 h-3 w-3/4 rounded-full bg-[#1b2442]/12"
        aria-hidden="true"
      />
      <img
        src={imagePath ?? undefined}
        alt={name}
        loading="lazy"
        onError={() => setImgError(true)}
        className="relative z-10 w-full h-full object-contain drop-shadow-[0_3px_0_rgba(25,36,55,0.18)]"
      />
    </div>
  );
}
