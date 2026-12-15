"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { formatNaira } from "@/lib/domain";

export function OdometerTotal({ amountKobo }: { amountKobo: number }) {
  const reduceMotion = useReducedMotion();
  const formatted = formatNaira(amountKobo);
  return (
    <div className="odometer" aria-label={`Total outstanding ${formatted}`}>
      <span className="sr-only">{formatted}</span>
      <span className="odometer__visual" aria-hidden="true">
        {Array.from(formatted).map((character, index) => (
          <span className={`odometer__slot ${/\d/.test(character) ? "is-digit" : ""}`} key={`${index}-${character}`}>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={character}
                initial={reduceMotion ? false : { y: "70%", opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={reduceMotion ? undefined : { y: "-70%", opacity: 0 }}
                transition={{ type: "spring", stiffness: 420, damping: 32, delay: index * 0.025 }}
              >
                {character}
              </motion.span>
            </AnimatePresence>
          </span>
        ))}
      </span>
    </div>
  );
}
