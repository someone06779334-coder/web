interface WebMarkProps {
  className?: string;
  size?: number;
  active?: boolean;
}

export function WebMark({ className = '', size = 24, active = false }: WebMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Radial anchor spokes */}
      <g
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity={active ? 0.95 : 0.72}
      >
        <line x1="16" y1="2.5" x2="16" y2="29.5" />
        <line x1="2.5" y1="16" x2="29.5" y2="16" />
        <line x1="6.45" y1="6.45" x2="25.55" y2="25.55" />
        <line x1="25.55" y1="6.45" x2="6.45" y2="25.55" />
      </g>
      {/* Outer catenary silk ring */}
      <path
        d="M16 5.2 Q19.6 7.4 23.6 8.4 Q24.6 12.4 26.8 16 Q24.6 19.6 23.6 23.6 Q19.6 24.6 16 26.8 Q12.4 24.6 8.4 23.6 Q7.4 19.6 5.2 16 Q7.4 12.4 8.4 8.4 Q12.4 7.4 16 5.2 Z"
        stroke="currentColor"
        strokeWidth="1.15"
        strokeLinejoin="round"
        opacity={active ? 0.9 : 0.65}
      />
      {/* Inner catenary silk ring */}
      <path
        d="M16 10.2 Q17.9 11.4 20.1 11.9 Q20.6 14.1 21.8 16 Q20.6 17.9 20.1 20.1 Q17.9 20.6 16 21.8 Q14.1 20.6 11.9 20.1 Q11.4 17.9 10.2 16 Q11.4 14.1 11.9 11.9 Q14.1 11.4 16 10.2 Z"
        stroke={active ? '#E8A33D' : 'currentColor'}
        strokeWidth="1.15"
        strokeLinejoin="round"
        opacity={active ? 1 : 0.8}
      />
      {/* Center dewdrop node */}
      <circle
        cx="16"
        cy="16"
        r={active ? '2.4' : '2'}
        fill={active ? '#E8A33D' : 'currentColor'}
      />
    </svg>
  );
}
