"use client"

import { AnimatePresence, motion, useIsPresent } from "framer-motion"

/**
 * Fades a dialog, overlay or menu in (180ms) and out (120ms). Wrap the existing
 * `{open && <Dialog />}` expression; the closing copy lets clicks through while it fades.
 * Opacity only: a transform here would move the dialog's own `position: fixed` layers.
 * z-50 keeps it above the sidebar while it fades (opacity below 1 makes its own layer).
 */
export function Presence({ children }: { children: React.ReactNode }) {
  return <AnimatePresence>{children ? <Fade key="presence">{children}</Fade> : null}</AnimatePresence>
}

function Fade({ children }: { children: React.ReactNode }) {
  const present = useIsPresent()
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: 0.18, ease: "easeOut" } }}
      exit={{ opacity: 0, transition: { duration: 0.12, ease: "easeIn" } }}
      className="relative z-50"
      style={present ? undefined : { pointerEvents: "none" }}
    >
      {children}
    </motion.div>
  )
}
