import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plane, Train, Bus, Car } from "lucide-react";

const VEHICLES = [Plane, Train, Bus, Car];
const STEP_MS = 1000;

export default function Splash() {
  const [show, setShow] = useState(false);
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (sessionStorage.getItem("splash_seen")) return;
    sessionStorage.setItem("splash_seen", "1");
    setShow(true);
    const timers = [];
    VEHICLES.forEach((_, i) => {
      timers.push(setTimeout(() => setIdx(i), i * STEP_MS));
    });
    timers.push(setTimeout(() => setShow(false), VEHICLES.length * STEP_MS + 250));
    return () => timers.forEach(clearTimeout);
  }, []);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="fixed inset-0 z-[100] bg-background flex flex-col items-center justify-center"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4, ease: "easeInOut" }}
        >
          <motion.h1
            className="font-heading font-bold text-4xl text-foreground mb-10"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
          >
            Welcome!
          </motion.h1>
          <div className="relative h-16 w-full overflow-hidden">
            {VEHICLES.map((Icon, i) => (
              <motion.div
                key={i}
                className="absolute inset-0 flex items-center justify-center text-primary"
                initial={{ x: "-120%", opacity: 0 }}
                animate={
                  idx === i
                    ? { x: "120%", opacity: 1 }
                    : { x: "-120%", opacity: 0 }
                }
                transition={{ duration: STEP_MS / 1000, ease: "easeInOut" }}
              >
                <Icon className="w-14 h-14" strokeWidth={1.75} />
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}