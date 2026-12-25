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
  accentColor = '#334155',
}: EntityPortraitProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [imagePath]);

  const dimensions =
    size === 'hero'
      ? 'w-28 h-28 sm:w-36 sm:h-36 rounded-xl p-2'
      : 'w-24 h-24 sm:w-28 sm:h-28 rounded-xl p-2';

  const hasValidImage = Boolean(imagePath) && !imgError;

  return (
    <div
      className={`shrink-0 flex items-center justify-center overflow-hidden border bg-[#0B1120] ${dimensions}`}
      style={{
        borderColor: `${accentColor}40`,
        boxShadow: `inset 0 0 24px ${accentColor}12`,
      }}
      data-testid={hasValidImage ? 'portrait-image' : 'portrait-blank'}
      aria-hidden={hasValidImage ? undefined : true}
    >
      {hasValidImage && (
        <img
          src={imagePath ?? undefined}
          alt={name}
          loading="lazy"
          onError={() => setImgError(true)}
          className="w-full h-full object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.45)]"
        />
      )}
    </div>
  );
}
