import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { SPLASH_SEQUENCE } from "@/lib/splashLineArt";

const STEP_MS = 1000;

export default function Splash() {
  const [show, setShow] = useState(false);
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (sessionStorage.getItem("splash_seen")) return;
    sessionStorage.setItem("splash_seen", "1");
    setShow(true);
    const timers = [];
    SPLASH_SEQUENCE.forEach((_, i) => {
      timers.push(setTimeout(() => setIdx(i), i * STEP_MS));
    });
    timers.push(
      setTimeout(() => setShow(false), SPLASH_SEQUENCE.length * STEP_MS + 250)
    );
    return () => timers.forEach(clearTimeout);
  }, []);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="fixed inset-0 z-[100] bg-background flex flex-col items-center"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4, ease: "easeInOut" }}
        >
          <motion.div
            className="font-heading font-bold text-4xl text-foreground mt-24 mb-4 text-center leading-tight"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
          >
            <span className="block text-2xl font-medium text-muted-foreground">Welcome to</span>
            <span className="block">Trip Track</span>
          </motion.div>
          <div className="relative w-screen h-[110vh] flex items-start justify-center -mb-[15vh]">
            {SPLASH_SEQUENCE.map((src, i) => (
              <motion.img
                key={i}
                src={src}
                alt=""
                className="absolute top-0 left-1/2 -translate-x-1/2 h-full w-auto max-w-none object-contain mix-blend-multiply dark:invert dark:mix-blend-screen"
                initial={{ opacity: 0 }}
                animate={{ opacity: idx === i ? 1 : 0 }}
                transition={{ duration: STEP_MS / 1000, ease: "easeInOut" }}
              />
            ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}