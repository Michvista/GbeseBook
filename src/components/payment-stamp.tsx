"use client";

import { motion, useReducedMotion } from "motion/react";

export function PaymentStamp({ full, label }: { full: boolean; label?: string }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      className={`payment-stamp ${full ? "payment-stamp--full" : "payment-stamp--part"}`}
      role="status"
      initial={reduceMotion ? false : { scale: 2.2, rotate: -9, opacity: 0 }}
      animate={{ scale: 1, rotate: -9, opacity: 1 }}
      transition={{ type: "spring", stiffness: 480, damping: 22 }}
      onAnimationComplete={() => {
        if (!reduceMotion && "vibrate" in navigator) navigator.vibrate(30);
      }}
    >
      <span>{full ? "DON PAY" : "PART PAY"}</span>
      {label ? <small>{label}</small> : null}
    </motion.div>
  );
}

export function playPaymentThud() {
  try {
    const AudioContextClass = window.AudioContext;
    const context = new AudioContextClass();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(105, context.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(48, context.currentTime + 0.09);
    gain.gain.setValueAtTime(0.12, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.12);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.13);
    oscillator.onended = () => void context.close();
  } catch {
    // Haptics and the visual stamp still communicate success.
  }
}
