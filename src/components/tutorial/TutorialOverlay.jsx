import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Plane,
  ReceiptText,
  Tags,
  Users,
  PieChart,
  Coins,
  Share2,
  ArrowRight,
  ArrowLeft,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { markTutorialDone } from "@/lib/tutorialState";

const STEPS = [
  {
    icon: Plane,
    title: "Welcome to Trip Track",
    body: "Create a trip or join one with an invite code. Every trip is a shared space for your group's expenses.",
    accent: "from-primary to-accent",
  },
  {
    icon: ReceiptText,
    title: "Add expenses",
    body: "Snap a receipt to auto-fill the total, tax, and date. Or enter amounts manually — in any currency.",
    accent: "from-accent to-primary",
  },
  {
    icon: Tags,
    title: "Categories & who pays",
    body: "Group costs into categories like Food or Transport, and choose exactly who shares each expense.",
    accent: "from-primary to-chart-2",
  },
  {
    icon: Users,
    title: "Members & roles",
    body: "Invite friends with a code. Admins and co-admins can manage members and keep things organized.",
    accent: "from-chart-2 to-accent",
  },
  {
    icon: PieChart,
    title: "Smart splits",
    body: "See who owes what with equal splits or debt settlement — the math is done for you.",
    accent: "from-accent to-chart-3",
  },
  {
    icon: Coins,
    title: "Currency & offline",
    body: "Foreign amounts convert to your trip's currency automatically. Offline? No problem — changes sync when you reconnect.",
    accent: "from-chart-3 to-primary",
  },
  {
    icon: Share2,
    title: "Share & settings",
    body: "Share a read-only trip link, toggle dark mode, and revisit this tour anytime from Profile settings.",
    accent: "from-primary to-accent",
  },
];

export default function TutorialOverlay({ onClose }) {
  const [step, setStep] = useState(0);
  const total = STEPS.length;
  const isLast = step === total - 1;
  const current = STEPS[step];
  const Icon = current.icon;

  const next = () => {
    if (isLast) {
      markTutorialDone();
      onClose();
    } else {
      setStep((s) => s + 1);
    }
  };

  const back = () => setStep((s) => Math.max(0, s - 1));

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center px-5">
      <motion.div
        className="absolute inset-0 bg-foreground/40 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      />

      <motion.div
        className="relative w-full max-w-sm rounded-3xl bg-card border border-border shadow-2xl overflow-hidden"
        initial={{ opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 24, scale: 0.96 }}
        transition={{ type: "spring", stiffness: 260, damping: 24 }}
      >
        {/* Illustration */}
        <div className={`relative h-40 bg-gradient-to-br ${current.accent} flex items-center justify-center`}>
          <motion.div
            key={step}
            initial={{ scale: 0.6, opacity: 0, rotate: -8 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 220, damping: 18 }}
          >
            <Icon className="w-16 h-16 text-white" strokeWidth={1.5} />
          </motion.div>
          <div className="absolute top-3 right-4 text-xs font-medium text-white/80">
            {step + 1} / {total}
          </div>
        </div>

        {/* Content */}
        <div className="p-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.2 }}
            >
              <h2 className="font-heading text-xl font-semibold text-foreground">
                {current.title}
              </h2>
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                {current.body}
              </p>
            </motion.div>
          </AnimatePresence>

          {/* Progress dots */}
          <div className="flex items-center justify-center gap-2 mt-5">
            {STEPS.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  i === step ? "w-6 bg-primary" : "w-1.5 bg-muted"
                }`}
              />
            ))}
          </div>

          {/* Controls */}
          <div className="flex items-center gap-3 mt-6">
            <Button
              variant="ghost"
              size="sm"
              onClick={back}
              disabled={step === 0}
              className="flex-1"
            >
              <ArrowLeft className="w-4 h-4" /> Back
            </Button>
            <Button size="sm" onClick={next} className="flex-1">
              {isLast ? (
                <>
                  <Check className="w-4 h-4" /> Get started
                </>
              ) : (
                <>
                  Next <ArrowRight className="w-4 h-4" />
                </>
              )}
            </Button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}