import React, { useState, useEffect } from "react";
import { AnimatePresence } from "framer-motion";
import TutorialOverlay from "./TutorialOverlay";
import {
  isTutorialDone,
  TUTORIAL_REPLAY_EVENT,
} from "@/lib/tutorialState";

// Wraps the app and shows the first-run tutorial overlay once.
// Also listens for replay requests dispatched from Profile settings.
export default function TutorialGate({ children }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    // Only auto-launch on first run; never on auth pages.
    const onAuth = ["/login", "/register", "/forgot-password", "/reset-password"].includes(
      window.location.pathname
    );
    if (!onAuth && !isTutorialDone()) {
      // Small delay so the app shell settles before the overlay appears.
      const t = setTimeout(() => setShow(true), 600);
      return () => clearTimeout(t);
    }
  }, []);

  useEffect(() => {
    const onReplay = () => setShow(true);
    window.addEventListener(TUTORIAL_REPLAY_EVENT, onReplay);
    return () => window.removeEventListener(TUTORIAL_REPLAY_EVENT, onReplay);
  }, []);

  return (
    <>
      {children}
      <AnimatePresence>
        {show && <TutorialOverlay onClose={() => setShow(false)} />}
      </AnimatePresence>
    </>
  );
}