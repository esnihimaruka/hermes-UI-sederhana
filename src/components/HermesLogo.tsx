import React from 'react';

interface HermesLogoProps {
  size?: number;
  className?: string;
  spinning?: boolean;
}

export const HermesLogo: React.FC<HermesLogoProps> = ({
  size = 24,
  className = '',
  spinning = false,
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={`${spinning ? 'animate-spin' : ''} ${className}`}
      style={spinning ? { animationDuration: '2.8s' } : undefined}
    >
      <path
        d="M16 2C16.75 11.4 20.6 15.25 30 16C20.6 16.75 16.75 20.6 16 30C15.25 20.6 11.4 16.75 2 16C11.4 15.25 15.25 11.4 16 2Z"
        fill="url(#hermesStarGrad)"
      />
      <circle cx="16" cy="16" r="2.2" className="fill-[#FAFAFA] dark:fill-[#131314]" />
      <defs>
        <linearGradient
          id="hermesStarGrad"
          x1="4"
          y1="4"
          x2="28"
          y2="28"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#8AB4F8" />
          <stop offset="55%" stopColor="#4C8DF6" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
      </defs>
    </svg>
  );
};
