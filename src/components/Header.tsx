"use client";

import React from "react";
import {
  BookOpen,
  Camera,
  Heart,
  Library,
  Settings,
  Sparkles,
} from "lucide-react";
import { StudioView } from "@/lib/types";

interface HeaderProps {
  activeView: StudioView;
  onNavigate: (view: StudioView) => void;
  savedCount: number;
  aiConnected: boolean;
  aiStatusLoading: boolean;
  onOpenSettings: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onNavigate,
  savedCount,
  aiConnected,
  aiStatusLoading,
  onOpenSettings,
}) => {
  return (
    <header className="site-header no-print">
      <div className="container header-inner">
        <button
          id="nav-brand-home"
          type="button"
          className="brand-button"
          onClick={() => onNavigate("landing")}
        >
          <span className="brand-mark" aria-hidden="true">
            <BookOpen size={20} strokeWidth={2.2} />
          </span>
          <span>
            <span className="brand-name">BookMagic</span>
            <span className="brand-tagline">Personalized Storybook Studio</span>
          </span>
        </button>

        <nav className="nav-links" aria-label="Studio navigation">
          <button
            id="nav-adventure-studio"
            type="button"
            className={`nav-pill ${activeView === "adventure" ? "active" : ""}`}
            onClick={() => onNavigate("adventure")}
          >
            <Sparkles size={15} />
            Adventure Book
          </button>
          <button
            id="nav-family-studio"
            type="button"
            className={`nav-pill ${activeView === "family" ? "active" : ""}`}
            onClick={() => onNavigate("family")}
          >
            <Heart size={15} />
            Story of Us
          </button>
          <button
            id="nav-dreamers-studio"
            type="button"
            className={`nav-pill ${activeView === "dreamers" ? "active" : ""}`}
            onClick={() => onNavigate("dreamers")}
          >
            <Camera size={15} />
            Dreamers Portraits
          </button>
          <button
            id="nav-bookshelf"
            type="button"
            className={`nav-pill ${activeView === "bookshelf" ? "active" : ""}`}
            onClick={() => onNavigate("bookshelf")}
          >
            <Library size={15} />
            Bookshelf
            {savedCount > 0 && <span className="nav-badge">{savedCount}</span>}
          </button>
        </nav>

        <div className="header-actions">
          <button
            id="nav-ai-settings"
            type="button"
            className="ai-status-btn"
            onClick={onOpenSettings}
            title="Configure Gemini AI Key"
          >
            <span
              className={`status-dot ${
                aiStatusLoading
                  ? "loading"
                  : aiConnected
                    ? "connected"
                    : ""
              }`}
              aria-hidden="true"
            />
            <span>
              {aiStatusLoading
                ? "Checking AI..."
                : aiConnected
                  ? "Gemini AI Ready"
                  : "Preview Mode"}
            </span>
            <Settings size={14} />
          </button>
        </div>
      </div>
    </header>
  );
};
