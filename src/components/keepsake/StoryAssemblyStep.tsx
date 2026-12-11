"use client";

import React, { useEffect, useRef, useState } from "react";
import { BookOpen, CheckCircle2, Loader2, ShieldCheck, Sparkles } from "lucide-react";
import {
  assemble28Pages,
  getActSeedText,
  polishProjectLocally,
} from "@/lib/keepsakePaginator";
import { KeepsakeProject, getOccasionSpec } from "@/lib/keepsakeTypes";

interface StoryAssemblyStepProps {
  project: KeepsakeProject;
  aiConnected: boolean;
  customApiKey?: string;
  onComplete: (assembled: KeepsakeProject, usedAi: boolean) => void;
}

export const StoryAssemblyStep: React.FC<StoryAssemblyStepProps> = ({
  project,
  aiConnected,
  customApiKey,
  onComplete,
}) => {
  const [stage, setStage] = useState<
    "polishing" | "paginating" | "done"
  >("polishing");
  const [statusMessage, setStatusMessage] = useState(
    aiConnected
      ? "Polishing your 5 voice memories with AI (text-only, photos stay local)..."
      : "Weaving your 5 acts into print-ready keepsake prose on-device..."
  );
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    let cancelled = false;

    const run = async () => {
      const spec = getOccasionSpec(project.occasion);
      let working = project;
      let usedAi = false;

      if (aiConnected) {
        try {
          const res = await fetch("/api/polish-story", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              occasion: project.occasion,
              cast: project.cast,
              apiKey: customApiKey || undefined,
              acts: project.acts.map((a, idx) => ({
                actNumber: a.actNumber,
                title: a.chapterTitle || spec.acts[idx].title,
                seedText: getActSeedText(a, spec.acts[idx]),
                selectedChips: a.selectedChips,
              })),
            }),
          });

          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data.acts) && data.acts.length === 5) {
              usedAi = true;
              const nextActs = working.acts.map((act, idx) => {
                const match =
                  data.acts.find(
                    (x: { actNumber: number }) => x.actNumber === act.actNumber
                  ) || data.acts[idx];
                return {
                  ...act,
                  chapterTitle: match?.chapterTitle || act.chapterTitle,
                  polishedBeat1: match?.polishedBeat1 || act.polishedBeat1,
                  polishedBeat2: match?.polishedBeat2 || act.polishedBeat2,
                  pullQuote: match?.pullQuote || act.pullQuote,
                };
              }) as KeepsakeProject["acts"];

              working = {
                ...working,
                cast: {
                  ...working.cast,
                  dedicationNote:
                    working.cast.dedicationNote.trim() ||
                    data.dedicationNote ||
                    "",
                },
                acts: nextActs,
              };
            }
          }
        } catch {
          // Graceful fallback to local deterministic polish
        }
      }

      if (!usedAi) {
        working = polishProjectLocally(working);
      } else {
        // Fill any gaps cleanly
        working = polishProjectLocally(working);
      }

      if (cancelled) return;
      setStage("paginating");
      setStatusMessage(
        "Paginating 28 square hardcover pages (8.5\" × 8.5\" with 0.125\" bleed)..."
      );

      await new Promise((r) => window.setTimeout(r, 450));
      const assembled = assemble28Pages(working);

      if (cancelled) return;
      setStage("done");
      setStatusMessage("Your 28-page keepsake storybook is ready to preview!");

      await new Promise((r) => window.setTimeout(r, 400));
      if (!cancelled) {
        onComplete(assembled, usedAi);
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [aiConnected, customApiKey, onComplete, project]);

  return (
    <div className="ks-step ks-assembly-step">
      <div className="ks-assembly-card">
        <div className="ks-assembly-icon">
          {stage === "done" ? (
            <CheckCircle2 size={38} />
          ) : (
            <Loader2 size={38} className="ks-spin" />
          )}
        </div>
        <span className="ks-kicker">Step 4 &mdash; Story Assembly &amp; Pagination</span>
        <h2>Building &ldquo;{project.cast.bookTitle}&rdquo;</h2>
        <p className="ks-muted">{statusMessage}</p>

        <div className="ks-assembly-checklist">
          <div className={`ks-check-item ${stage !== "polishing" ? "is-done" : "is-active"}`}>
            <Sparkles size={16} />
            <span>Narrative polish across all 5 milestone acts</span>
          </div>
          <div
            className={`ks-check-item ${
              stage === "done"
                ? "is-done"
                : stage === "paginating"
                  ? "is-active"
                  : ""
            }`}
          >
            <BookOpen size={16} />
            <span>Mapping 14 facing spreads (28 pages &middot; 8.5&quot; &times; 8.5&quot;)</span>
          </div>
          <div className="ks-check-item is-done">
            <ShieldCheck size={16} />
            <span>All photos remain strictly on your device</span>
          </div>
        </div>
      </div>
    </div>
  );
};
