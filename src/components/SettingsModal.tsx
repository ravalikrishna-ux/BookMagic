"use client";

import React, { useState } from "react";
import { CheckCircle2, KeyRound, ShieldCheck, X } from "lucide-react";
import {
  FALLBACK_CHAT_MODELS_LABEL,
  FALLBACK_IMAGE_MODELS_LABEL,
  FALLBACK_STORY_MODELS_LABEL,
  PRIMARY_CHAT_MODEL,
  PRIMARY_CHAT_MODEL_LABEL,
  PRIMARY_IMAGE_MODEL,
  PRIMARY_IMAGE_MODEL_LABEL,
  PRIMARY_STORY_MODEL,
  PRIMARY_STORY_MODEL_LABEL,
} from "@/lib/models";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  hasServerKey: boolean;
  customApiKey: string;
  onSaveCustomKey: (key: string) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  hasServerKey,
  customApiKey,
  onSaveCustomKey,
}) => {
  const [draftKey, setDraftKey] = useState(customApiKey);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveCustomKey(draftKey.trim());
    onClose();
  };

  return (
    <div
      className="modal-backdrop no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={onClose}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="settings-modal-title">Gemini AI Connection</h2>
          <button
            id="settings-close-btn"
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Close settings"
          >
            <X size={18} />
          </button>
        </div>

        <p style={{ color: "var(--ink-muted)", fontSize: "0.92rem", marginTop: 0 }}>
          BookMagic uses <strong>{PRIMARY_CHAT_MODEL_LABEL}</strong> (
          <code>{PRIMARY_CHAT_MODEL}</code>, fallback:{" "}
          <code>{FALLBACK_CHAT_MODELS_LABEL}</code>) for friendly story interview
          chat &amp; edits, <strong>{PRIMARY_STORY_MODEL_LABEL}</strong> (
          <code>{PRIMARY_STORY_MODEL}</code>, fallback:{" "}
          <code>{FALLBACK_STORY_MODELS_LABEL}</code>) for crafting your story
          arc and prose, and <strong>{PRIMARY_IMAGE_MODEL_LABEL}</strong> (
          <code>{PRIMARY_IMAGE_MODEL}</code>, fallback:{" "}
          <code>{FALLBACK_IMAGE_MODELS_LABEL}</code>) for face-personalized
          illustrations and visual edits.
        </p>

        {hasServerKey ? (
          <div
            style={{
              padding: "12px 14px",
              borderRadius: "12px",
              background: "var(--sage-soft)",
              color: "var(--sage)",
              display: "flex",
              alignItems: "center",
              gap: "10px",
              fontSize: "0.9rem",
              fontWeight: 600,
              marginBottom: "18px",
            }}
          >
            <CheckCircle2 size={18} />
            Server-side GEMINI_API_KEY is active on this deployment.
          </div>
        ) : (
          <div
            style={{
              padding: "12px 14px",
              borderRadius: "12px",
              background: "var(--gold-soft)",
              color: "#5e4418",
              fontSize: "0.86rem",
              marginBottom: "18px",
            }}
          >
            <strong>No server key detected yet.</strong> For production on
            Vercel, add <code>GEMINI_API_KEY</code> under{" "}
            <strong>Project Settings → Environment Variables</strong>. Or paste
            a personal Gemini API key below for this browser session (without a
            key, BookMagic runs in Template Preview mode).
          </div>
        )}

        <form onSubmit={handleSave}>
          <div className="form-field" style={{ marginBottom: "18px" }}>
            <label htmlFor="custom-gemini-key" className="form-label">
              Optional Browser Session API Key
            </label>
            <input
              id="custom-gemini-key"
              type="password"
              className="input"
              value={draftKey}
              onChange={(e) => setDraftKey(e.target.value)}
              placeholder="Paste your Gemini API key..."
              autoComplete="off"
            />
            <span
              className="form-hint"
              style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
            >
              <ShieldCheck size={13} /> Stored only in your browser&apos;s
              sessionStorage and sent over HTTPS to this app&apos;s API route.
            </span>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "10px",
            }}
          >
            {customApiKey ? (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setDraftKey("");
                  onSaveCustomKey("");
                  onClose();
                }}
              >
                Clear Key
              </button>
            ) : (
              <span />
            )}
            <div style={{ display: "flex", gap: "8px" }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={onClose}
              >
                Cancel
              </button>
              <button
                id="settings-save-btn"
                type="submit"
                className="btn btn-primary btn-sm"
              >
                <KeyRound size={14} /> Save Settings
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
