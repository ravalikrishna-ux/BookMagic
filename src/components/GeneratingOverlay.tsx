"use client";

import React, { useEffect, useState } from "react";
import { LOADING_MESSAGES } from "@/lib/constants";

interface GeneratingOverlayProps {
  title: string;
  statusDetail: string;
  progressPercent: number;
}

export const GeneratingOverlay: React.FC<GeneratingOverlayProps> = ({
  title,
  statusDetail,
  progressPercent,
}) => {
  const [msgIndex, setMsgIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setMsgIndex((prev) => (prev + 1) % LOADING_MESSAGES.length);
    }, 2600);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="container">
      <div className="generating-card" role="status" aria-live="polite">
        <div className="spinner-ring" aria-hidden="true" />
        <h2
          style={{
            fontFamily: "var(--font-display)",
            fontSize: "1.8rem",
            margin: "0 0 8px",
          }}
        >
          {title}
        </h2>
        <p style={{ color: "var(--ink-muted)", margin: "0 0 6px" }}>
          {statusDetail || LOADING_MESSAGES[msgIndex]}
        </p>
        <div className="progress-track">
          <div
            className="progress-fill"
            style={{ width: `${Math.max(8, Math.min(100, progressPercent))}%` }}
          />
        </div>
        <p style={{ fontSize: "0.82rem", color: "var(--ink-subtle)", margin: 0 }}>
          {LOADING_MESSAGES[msgIndex]}
        </p>
      </div>
    </div>
  );
};
