import type { CSSProperties } from 'react';

/** Four heart-shaped leaves meeting at the center, plus a curved stem. */
export default function Clover({ size = 24, className, style }: { size?: number; className?: string; style?: CSSProperties }) {
  return <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" className={className} style={style}>
    <path d="M16 18c1 5 4 9 9 11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    {[0, 90, 180, 270].map(rotation => <path key={rotation} transform={`rotate(${rotation} 16 15)`}
      d="M16 14C13 11 9 8 10 5c.8-3.5 5-3.7 6-1.1C17 1.3 21.2 1.5 22 5c1 3-3 6-6 9Z"
      fill="currentColor" />)}
  </svg>;
}
