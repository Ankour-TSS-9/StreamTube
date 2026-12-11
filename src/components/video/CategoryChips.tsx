import { VIDEO_CATEGORIES, type VideoCategory } from '../../types/database';

export type CategoryFilter = 'All' | VideoCategory;

const ALL_CHIPS: readonly CategoryFilter[] = ['All', ...VIDEO_CATEGORIES];

interface CategoryChipsProps {
  selected: CategoryFilter;
  onSelect: (category: CategoryFilter) => void;
}

export function CategoryChips({ selected, onSelect }: CategoryChipsProps) {
  return (
    <div
      role="group"
      aria-label="Video categories"
      className="scrollbar-none -mx-4 flex items-center gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:flex-wrap md:px-0"
    >
      {ALL_CHIPS.map((category) => {
        const isSelected = selected === category;
        return (
          <button
            key={category}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onSelect(category)}
            className={`type-body-sm shrink-0 rounded-pill px-4 py-1.5 font-medium transition-colors ${
              isSelected
                ? 'bg-text text-on-light'
                : 'border border-border bg-surface-2 text-text hover:border-text-muted'
            }`}
          >
            {category}
          </button>
        );
      })}
    </div>
  );
}
