import React from 'react';
import { colors } from '../theme';
import { StrokeIcon } from './StrokeIcon';

type Props = { size?: number; color?: string };

/** iOS "Share": box with an arrow going up (as in Safari's bar). */
export function ShareIcon({ size = 20, color = colors.olive }: Props) {
  return (
    <StrokeIcon size={size} color={color}>
      <path d="M12 3v12" />
      <path d="M8 7l4-4 4 4" />
      <path d="M8 10H6a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-2" />
    </StrokeIcon>
  );
}

/** "Add to Home Screen": plus inside a rounded square (as in the iOS share sheet). */
export function AddToHomeIcon({ size = 20, color = colors.olive }: Props) {
  return (
    <StrokeIcon size={size} color={color}>
      <rect x="4" y="4" width="16" height="16" rx="4" />
      <path d="M12 8.5v7M8.5 12h7" />
    </StrokeIcon>
  );
}

/** Copy: two overlapping sheets. */
export function CopyIcon({ size = 20, color = colors.olive }: Props) {
  return (
    <StrokeIcon size={size} color={color}>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V6a2 2 0 0 1 2-2h8" />
    </StrokeIcon>
  );
}

/** Arrow pointing down (to Safari's bottom bar). */
export function ArrowDownIcon({ size = 20, color = colors.olive }: Props) {
  return (
    <StrokeIcon size={size} color={color} strokeWidth={2}>
      <path d="M12 4v15" />
      <path d="M6 13l6 6 6-6" />
    </StrokeIcon>
  );
}
