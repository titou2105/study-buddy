"use client";

import { useEffect, useState } from "react";
import { AskForm, type SubjectChip } from "@/components/ask-form";
import { PathPanel } from "@/components/path-panel";
import { loadPath } from "@/lib/path-storage";
import { cn } from "@/lib/utils";

type Tab = "question" | "parcours";

const TABS: { id: Tab; label: string }[] = [
  { id: "question", label: "Question" },
  { id: "parcours", label: "Parcours" },
];

/** Deux façons d'apprendre : une question libre (US-3.2) ou un parcours pas à pas (US-3.5). */
export function HomeTabs({ subjects }: { subjects: SubjectChip[] }) {
  const [tab, setTab] = useState<Tab>("question");

  // Un parcours en cours ? On y revient directement après un rechargement.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- synchronisation unique avec localStorage
    if (loadPath()) setTab("parcours");
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label="Mode" className="glass-2 flex w-fit gap-1 rounded-xl p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            id={`tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            onClick={() => setTab(t.id)}
            className={cn(
              "min-h-10 rounded-lg px-4 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-ring",
              tab === t.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-primary",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === "question" ? <AskForm subjects={subjects} /> : <PathPanel subjects={subjects} />}
      </div>
    </div>
  );
}
