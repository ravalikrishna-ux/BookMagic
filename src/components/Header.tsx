"use client";

import React from "react";
import {
  ArrowRight,
  BookOpen,
  Gift,
  Heart,
  Library,
  Palette,
  Settings,
} from "lucide-react";
import { PRIMARY_STORY_MODEL_LABEL } from "@/lib/models";
import { StudioView } from "@/lib/types";

interface HeaderProps {
  activeView: StudioView;
  onNavigate: (view: StudioView) => void;
  onReadSample: () => void;
  savedCount: number;
  aiConnected: boolean;
  aiStatusLoading: boolean;
  onOpenSettings: () => void;
  onOpenThemes?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onNavigate,
  onReadSample,
  savedCount,
  aiConnected,
  aiStatusLoading,
  onOpenSettings,
  onOpenThemes,
}) => {
  return (
    <div className="header-stack no-print">
      <div className="announcement-bar">
        <div className="container announcement-inner">
          <span>
            <Gift
              size={13}
              style={{
                display: "inline",
                verticalAlign: "-2px",
                marginRight: 6,
              }}
            />
            <strong>Six True Things</strong> — Personalized Keepsake Hardcovers
            for Couples &amp; New Parents &bull; Fully customizable for print
          </span>
          <button
            type="button"
            className="announcement-link"
            onClick={onReadSample}
          >
            Peek Inside Sample <ArrowRight size={12} />
          </button>
        </div>
      </div>

      <header className="site-header">
        <div className="container header-inner">
          <button
            id="nav-brand-home"
            type="button"
            className="brand-button"
            onClick={() => onNavigate("valentine")}
          >
            <span className="brand-mark" aria-hidden="true">
              <BookOpen size={20} strokeWidth={2.2} />
            </span>
            <span>
              <span className="brand-name">BookMagic</span>
              <span className="brand-tagline">
                Heirloom Publishing &bull; Six True Things
              </span>
            </span>
          </button>

          <nav className="nav-links" aria-label="Main navigation">
            <button
              id="nav-valentine-studio"
              type="button"
              className={`nav-pill nav-pill-valentine ${activeView === "valentine" ? "active" : ""}`}
              onClick={() => onNavigate("valentine")}
            >
              <Heart
                size={14}
                fill={activeView === "valentine" ? "currentColor" : "none"}
              />
              Six True Things
            </button>
            <button
              id="nav-read-sample"
              type="button"
              className="nav-pill"
              onClick={onReadSample}
            >
              Read a Sample
            </button>
            <button
              id="nav-bookshelf"
              type="button"
              className={`nav-pill ${activeView === "bookshelf" ? "active" : ""}`}
              onClick={() => onNavigate("bookshelf")}
            >
              <Library size={14} />
              My Books
              {savedCount > 0 && (
                <span className="nav-badge">{savedCount}</span>
              )}
            </button>
          </nav>

          <div className="header-actions">
            {onOpenThemes && (
              <button
                id="nav-theme-studio"
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={onOpenThemes}
              >
                <Palette size={14} /> Themes
              </button>
            )}
            <button
              id="nav-start-story"
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onNavigate("valentine")}
            >
              Create Your Book
            </button>
            <button
              id="nav-ai-settings"
              type="button"
              className="settings-icon-btn"
              onClick={onOpenSettings}
              aria-label="AI and Studio Settings"
              title={
                aiStatusLoading
                  ? "Checking Gemini AI status..."
                  : aiConnected
                    ? `${PRIMARY_STORY_MODEL_LABEL} Connected — Click to manage API key`
                    : "Preview Mode — Click to connect Gemini API key"
              }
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
              <Settings size={15} />
            </button>
          </div>
        </div>
      </header>
    </div>
  );
};
