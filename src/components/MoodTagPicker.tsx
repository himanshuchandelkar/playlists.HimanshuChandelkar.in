import React, { useMemo } from 'react';
import {
  collectUniqueMoodTags,
  getSuggestedMoodTags,
  hasMoodTag,
  toggleMoodTag,
} from '../utils/moodTags';

interface MoodTagPickerProps {
  value: string;
  playlists: ReadonlyArray<{ mood?: string }>;
  accentColor?: string;
  compact?: boolean;
  onChange: (nextValue: string) => void;
}

export const MoodTagPicker: React.FC<MoodTagPickerProps> = ({
  value,
  playlists,
  accentColor = '#1DB954',
  compact = false,
  onChange,
}) => {
  const existingTags = useMemo(() => collectUniqueMoodTags(playlists), [playlists]);
  const suggestedTags = useMemo(() => getSuggestedMoodTags(existingTags), [existingTags]);

  const handleToggle = (tag: string) => {
    onChange(toggleMoodTag(value, tag));
  };

  const renderChip = (tag: string) => {
    const active = hasMoodTag(value, tag);
    return (
      <button
        key={tag}
        type="button"
        aria-pressed={active}
        onClick={() => handleToggle(tag)}
        style={
          active
            ? {
                borderColor: accentColor,
                backgroundColor: `${accentColor}1F`,
                color: '#FFFFFF',
              }
            : undefined
        }
        className={`rounded-md border text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 ${
          compact ? 'px-2 py-1 min-h-[28px]' : 'px-2.5 py-1 min-h-[30px]'
        } ${
          active
            ? 'font-semibold'
            : 'border-zinc-800 bg-[#0A0A0D] text-zinc-400 hover:text-zinc-100 hover:border-zinc-600'
        }`}
      >
        {active ? `✓ ${tag}` : `+ ${tag}`}
      </button>
    );
  };

  return (
    <div className={compact ? 'space-y-1.5 pt-2' : 'space-y-2.5 pt-2.5'}>
      {existingTags.length > 0 && (
        <div className="space-y-1">
          <p className="text-[11px] text-zinc-500 font-medium">In use</p>
          <div className="flex flex-wrap gap-1.5">{existingTags.map(renderChip)}</div>
        </div>
      )}

      {suggestedTags.length > 0 && (
        <div className="space-y-1">
          <p className="text-[11px] text-zinc-500 font-medium">Suggestions</p>
          <div className="flex flex-wrap gap-1.5">
            {(compact ? suggestedTags.slice(0, 8) : suggestedTags).map(renderChip)}
          </div>
        </div>
      )}
    </div>
  );
};
