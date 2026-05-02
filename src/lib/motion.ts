import type { Variants } from "framer-motion";

export const fadeInUp: Variants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.3, ease: [0.25, 0.1, 0.25, 1] } },
  exit:    { opacity: 0, y: -6,  transition: { duration: 0.18 } },
};

export const staggerContainer: Variants = {
  animate: { transition: { staggerChildren: 0.055, delayChildren: 0.04 } },
};

export const staggerItem: Variants = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.28, ease: "easeOut" } },
};

export const scaleIn: Variants = {
  initial: { opacity: 0, scale: 0.96 },
  animate: { opacity: 1, scale: 1,   transition: { duration: 0.22, ease: [0.25, 0.1, 0.25, 1] } },
  exit:    { opacity: 0, scale: 0.97, transition: { duration: 0.16 } },
};

export const pageVariants: Variants = {
  initial: { opacity: 0, y: 5 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.28, ease: "easeOut" } },
  exit:    { opacity: 0,       transition: { duration: 0.14 } },
};

export const cardHoverProps = {
  whileHover: { y: -2, boxShadow: "0 12px 32px rgba(0,0,0,0.38)" } as const,
  transition: { duration: 0.18 },
} as const;

export const buttonTap = {
  whileHover: { scale: 1.02 },
  whileTap:   { scale: 0.97 },
  transition: { duration: 0.12 },
} as const;
