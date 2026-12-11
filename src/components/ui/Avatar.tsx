import { getInitials } from '../../lib/format';

interface AvatarProps {
  name: string;
  src?: string | null;
  size?: 'sm' | 'md' | 'lg';
  decorative?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-9 w-9 text-sm',
  lg: 'h-16 w-16 text-xl',
};

export function Avatar({
  name,
  src,
  size = 'md',
  decorative = false,
  className = '',
}: AvatarProps) {
  const sizeClass = SIZE_CLASSES[size];

  if (src) {
    return (
      <img
        src={src}
        alt={decorative ? '' : name}
        aria-hidden={decorative || undefined}
        loading="lazy"
        className={`${sizeClass} shrink-0 rounded-full border border-border object-cover ${className}`}
      />
    );
  }

  return (
    <span
      aria-label={decorative ? undefined : name}
      aria-hidden={decorative || undefined}
      className={`${sizeClass} inline-flex shrink-0 items-center justify-center rounded-full bg-accent font-semibold text-on-accent select-none ${className}`}
    >
      {getInitials(name)}
    </span>
  );
}
