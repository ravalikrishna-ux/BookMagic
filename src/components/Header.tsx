"use client";

import React from "react";
import {
  ArrowRight,
  BookOpen,
  Camera,
  Gift,
  Library,
  Settings,
  Sparkles,
} from "lucide-react";
import { StudioView } from "@/lib/types";

interface HeaderProps {
  activeView: StudioView;
  onNavigate: (view: StudioView) => void;
  onBrowseSection: (sectionId: string) => void;
  onReadSample: () => void;
  savedCount: number;
  aiConnected: boolean;
  aiStatusLoading: boolean;
  onOpenSettings: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onNavigate,
  onBrowseSection,
  onReadSample,
  savedCount,
  aiConnected,
  aiStatusLoading,
  onOpenSettings,
}) => {
  return (
    <div className="header-stack no-print">
      <div className="announcement-bar">
        <div className="container announcement-inner">
          <span>
            <Gift size={13} style={{ display: "inline", verticalAlign: "-2px", marginRight: 6 }} />
            Printed to order in 3–5 business days &bull; Free personalized
            preview in minutes — no account needed
          </span>
          <button
            type="button"
            className="announcement-link"
            onClick={() => onBrowseSection("story-catalog")}
          >
            Browse Best Sellers <ArrowRight size={12} />
          </button>
        </div>
      </div>

      <header className="site-header">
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
              <span className="brand-tagline">
                Personalized Hardcover Storybooks
              </span>
            </span>
          </button>

          <nav className="nav-links" aria-label="Main navigation">
            <button
              id="nav-browse-books"
              type="button"
              className={`nav-pill ${activeView === "landing" ? "active" : ""}`}
              onClick={() => onBrowseSection("story-catalog")}
            >
              Browse Books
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
              id="nav-bookmagic-plus"
              type="button"
              className="nav-pill nav-pill-club"
              onClick={() => onBrowseSection("bookmagic-plus")}
            >
              <Sparkles size={14} />
              BookMagic+
              <span className="club-save-tag">Save 44%</span>
            </button>
            <button
              id="nav-dreamers-studio"
              type="button"
              className={`nav-pill ${activeView === "dreamers" ? "active" : ""}`}
              onClick={() => onNavigate("dreamers")}
            >
              <Camera size={14} />
              Portraits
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
            <button
              id="nav-start-story"
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onNavigate("adventure")}
            >
              Preview Free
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
                    ? "Gemini 4 Neon Connected — Click to manage API key"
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
