"use client";
import type { ReactNode } from "react";
import { motion, useScroll, useSpring, useTransform } from "framer-motion";
import { leanX, leanY, useMotionOk } from "./shared";

/**
 * One plane of the scene. `pace` is how fast it seems to pass as the page
 * scrolls: 1 keeps step with the page, less than 1 hangs back (it is further
 * away), more than 1 hurries by (it is right in front of the lens). `lean` is
 * how many pixels it slides when the pointer goes to the edge of the screen.
 *
 * What is drawn inside it comes from the server side as children.
 */
export default function Plane({
  pace = 1,
  lean = 0,
  className,
  children,
}: {
  pace?: number;
  lean?: number;
  className?: string;
  children?: ReactNode;
}) {
  const ok = useMotionOk();
  const { scrollY } = useScroll();
  const y = useTransform(scrollY, (v) => v * (1 - pace));
  const lx = useSpring(useTransform(leanX, (v) => -v * lean), { stiffness: 60, damping: 18 });
  const ly = useSpring(useTransform(leanY, (v) => -v * lean * 0.5), { stiffness: 60, damping: 18 });
  const top = useTransform([y, ly], ([a, b]: number[]) => a + b);
  return (
    <motion.div className={className} aria-hidden="true" style={ok ? { y: top, x: lx } : undefined}>
      {children}
    </motion.div>
  );
}
