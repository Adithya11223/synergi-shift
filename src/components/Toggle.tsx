import React from 'react';

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel?: string;
  size?: 'sm' | 'md';
}

export const Toggle: React.FC<ToggleProps> = ({ checked, onChange, ariaLabel, size = 'md' }) => {
  const track = size === 'sm' ? 'w-10 h-5' : 'w-11 h-6';
  const thumb = size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';
  const translate = size === 'sm' ? 'translate-x-5' : 'translate-x-5';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={() => onChange(!checked)}
      className={`${track} rounded-full relative transition-colors duration-150 shrink-0 focus:outline-none focus:ring-2 focus:ring-primary/40 ${
        checked ? 'bg-secondary' : 'bg-outline-variant'
      }`}
    >
      <span
        aria-hidden="true"
        className={`${thumb} rounded-full bg-surface-container shadow-sm absolute top-0.5 left-0.5 transition-transform duration-150 ${
          checked ? translate : 'translate-x-0'
        }`}
      />
    </button>
  );
};
