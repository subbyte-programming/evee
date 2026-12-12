export const EASE_IN_OUT = [0.65, 0, 0.35, 1] as const
export const EASE_OUT = [0.16, 1, 0.3, 1] as const

export const SPRING_LAYOUT = {
  type: 'spring',
  stiffness: 320,
  damping: 28,
  mass: 0.8,
} as const

export const SPRING_PRESS = {
  type: 'spring',
  stiffness: 560,
  damping: 34,
  mass: 0.7,
} as const
