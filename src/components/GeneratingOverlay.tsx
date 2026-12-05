"use client";

import React, { useEffect, useState } from "react";
import {
  LOADING_MESSAGES_NO_PHOTO,
  LOADING_MESSAGES_WITH_PHOTO,
} from "@/lib/constants";

interface GeneratingOverlayProps {
  title: string;
  statusDetail: string;
  progressPercent: number;
  hasPhoto: boolean;
}

export const GeneratingOverlay: React.FC<GeneratingOverlayProps> = ({
  title,
  statusDetail,
  progressPercent,
  hasPhoto,
}) => {
  const messages = hasPhoto
    ? LOADING_MESSAGES_WITH_PHOTO
    : LOADING_MESSAGES_NO_PHOTO;
  const [msgIndex, setMsgIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setMsgIndex((prev) => (prev + 1) % messages.length);
    }, 2600);
    return () => window.clearInterval(timer);
  }, [messages.length]);

  const currentMessage = messages[msgIndex % messages.length];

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
          {statusDetail || currentMessage}
        </p>
        <div className="progress-track">
          <div
            className="progress-fill"
            style={{ width: `${Math.max(8, Math.min(100, progressPercent))}%` }}
          />
        </div>
        <p style={{ fontSize: "0.82rem", color: "var(--ink-subtle)", margin: 0 }}>
          {currentMessage}
        </p>
      </div>
    </div>
  );
};
