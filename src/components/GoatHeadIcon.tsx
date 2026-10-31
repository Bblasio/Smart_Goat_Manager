import React from 'react';

export interface GoatHeadIconProps {
  className?: string;
}

export const GoatHeadIcon: React.FC<GoatHeadIconProps> = ({ className = 'w-6 h-6' }) => {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {/* Symmetrical goat horns curving outward and down */}
      <path d="M7.5 6.5C5.8 4 3 4.2 2.3 6c-.7 1.8.8 3.3 2.5 3.8" />
      <path d="M16.5 6.5C18.2 4 21 4.2 21.7 6c.7 1.8-.8 3.3-2.5 3.8" />
      {/* Goat ears drooping sideways */}
      <path d="M6.2 10.5C4 11.2 3 12.2 4.2 13c1.5 1 2.8-.5 3.6-1.2" />
      <path d="M17.8 10.5C20 11.2 21 12.2 19.8 13c-1.5 1-2.8-.5-3.6-1.2" />
      {/* Goat head crown, tapered cheeks, and muzzle */}
      <path d="M7.8 7.5h8.4l-1.4 7.2c-.3 1.6-1.3 2.5-2.8 2.8l-.2.5-.2-.5c-1.5-.3-2.5-1.2-2.8-2.8L7.8 7.5z" />
      {/* Eyes */}
      <ellipse cx="9.6" cy="11.2" rx="0.7" ry="0.9" fill="currentColor" />
      <ellipse cx="14.4" cy="11.2" rx="0.7" ry="0.9" fill="currentColor" />
      {/* Goatee / beard extension at the bottom matching image_b391380a.png */}
      <path d="M11 19.2l1 2.3 1-2.3" />
    </svg>
  );
};

export default GoatHeadIcon;
