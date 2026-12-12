import { AnimatePresence, motion, useReducedMotion } from 'motion/react'

type DigitSwapProps = {
  value: string
  animationKey: string
  direction?: 'up' | 'down'
  suffixLength?: number
  glyphClassName?: string
  suffixClassName?: string
  className?: string
}

export function DigitSwap({
  value,
  animationKey,
  direction = 'up',
  suffixLength = 0,
  glyphClassName,
  suffixClassName,
  className,
}: DigitSwapProps) {
  const reduce = useReducedMotion()
  const suffix = suffixLength > 0 ? value.slice(-suffixLength) : ''
  const prefix = suffixLength > 0 ? value.slice(0, -suffixLength) : value
  const y = direction === 'up' ? 8 : -8

  return (
    <span className={className}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={animationKey}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y, filter: 'blur(3px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -y, filter: 'blur(3px)' }}
          transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 }}
          className="inline-flex"
        >
          <span className={glyphClassName}>{prefix}</span>
          {suffix && <span className={suffixClassName}>{suffix}</span>}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}
