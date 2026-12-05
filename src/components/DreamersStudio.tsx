"use client";

import React, { useRef, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Camera,
  Download,
  KeyRound,
  RefreshCw,
  Sparkles,
  Wand2,
} from "lucide-react";
import { DREAMER_THEMES } from "@/lib/constants";
import { compressImageFile } from "@/lib/imageUtils";
import { DreamerTheme, PhotoPayload, SavedPortrait } from "@/lib/types";

interface DreamersStudioProps {
  aiConnected: boolean;
  customApiKey: string;
  onOpenSettings: () => void;
  onPortraitSaved: (portrait: SavedPortrait) => void;
  onUsePortraitInBook: (dataUrl: string) => void;
}

export const DreamersStudio: React.FC<DreamersStudioProps> = ({
  aiConnected,
  customApiKey,
  onOpenSettings,
  onPortraitSaved,
  onUsePortraitInBook,
}) => {
  const [photo, setPhoto] = useState<PhotoPayload | null>(null);
  const [selectedTheme, setSelectedTheme] = useState<DreamerTheme>(
    DREAMER_THEMES[0]
  );
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [generatedMode, setGeneratedMode] = useState<"gemini" | "preview">(
    "preview"
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setError(null);
      const compressed = await compressImageFile(file);
      setPhoto(compressed);
      setGeneratedUrl(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load image.");
    }
  };

  const handleTransform = async (useLiveAi: boolean) => {
    if (!photo) {
      setError("Please upload a baby or child photo first.");
      return;
    }

    setIsGenerating(true);
    setError(null);

    try {
      let resultUrl = selectedTheme.previewImage;
      let mode: "gemini" | "preview" = "preview";

      if (useLiveAi) {
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        if (customApiKey) {
          headers["x-gemini-api-key"] = customApiKey;
        }
        const res = await fetch("/api/generate-image", {
          method: "POST",
          headers,
          body: JSON.stringify({
            mode: "portrait",
            prompt: selectedTheme.prompt,
            photo: { base64: photo.base64, mimeType: photo.mimeType },
          }),
        });
        const payload = await res.json();
        if (!res.ok) {
          throw new Error(payload.error || "Could not transform portrait.");
        }
        resultUrl = payload.imageUrl;
        mode = "gemini";
      } else {
        await new Promise((r) => setTimeout(r, 700));
      }

      setGeneratedUrl(resultUrl);
      setGeneratedMode(mode);

      onPortraitSaved({
        id: `portrait-${Date.now()}`,
        themeId: selectedTheme.id,
        themeName: selectedTheme.name,
        originalDataUrl: photo.dataUrl,
        generatedDataUrl: resultUrl,
        createdAt: new Date().toISOString(),
        mode,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Portrait generation failed."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = () => {
    if (!generatedUrl) return;
    const link = document.createElement("a");
    link.href = generatedUrl;
    link.download = `bookmagic-${selectedTheme.id}-portrait.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="container dreamers-layout">
      <div className="section-heading">
        <div>
          <p className="section-kicker">Little Dreamers Keepsake Studio</p>
          <h1 className="section-title">
            Magical newborn &amp; childhood portraits
          </h1>
          <p className="section-desc">
            Upload any photo and reimagine your little dreamer inside a fine-art
            storybook world — then download or carry it right onto a book cover.
          </p>
        </div>
      </div>

      {error && (
        <div className="alert-error" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="dreamers-grid">
        <div className="dreamers-panel">
          <h2
            style={{
              fontFamily: "var(--font-display)",
              fontSize: "1.25rem",
              margin: "0 0 12px",
            }}
          >
            1. Upload Photo
          </h2>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoUpload}
            style={{ display: "none" }}
          />
          <div
            id="dreamers-upload-btn"
            className="upload-zone"
            style={{ flexDirection: "column", textAlign: "center", padding: 20 }}
            role="button"
            tabIndex={0}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
          >
            {photo ? (
              <img
                src={photo.dataUrl}
                alt="Uploaded baby photo"
                style={{
                  width: 150,
                  height: 150,
                  borderRadius: 18,
                  objectFit: "cover",
                  boxShadow: "var(--shadow-sm)",
                }}
              />
            ) : (
              <div className="upload-icon-box">
                <Camera size={28} />
              </div>
            )}
            <div>
              <strong style={{ display: "block" }}>
                {photo ? "Tap to swap photo" : "Choose baby or child photo"}
              </strong>
              <span style={{ fontSize: "0.82rem", color: "var(--ink-muted)" }}>
                Soft natural lighting gives the dreamiest results
              </span>
            </div>
          </div>

          <div style={{ marginTop: 20, display: "flex", flexDirection: "column", gap: 10 }}>
            <button
              id="dreamers-transform-btn"
              type="button"
              className="btn btn-primary"
              disabled={!photo || isGenerating}
              onClick={() => handleTransform(aiConnected)}
            >
              <Wand2 size={16} />
              {isGenerating
                ? "Painting your portrait..."
                : aiConnected
                  ? `Transform into ${selectedTheme.name}`
                  : `Preview ${selectedTheme.name}`}
            </button>

            {!aiConnected && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={onOpenSettings}
              >
                <KeyRound size={14} /> Connect Gemini Key for Live AI Portraits
              </button>
            )}
          </div>
        </div>

        <div>
          {generatedUrl && photo ? (
            <div className="dreamers-panel">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 10,
                  marginBottom: 18,
                }}
              >
                <div>
                  <h2
                    style={{
                      fontFamily: "var(--font-display)",
                      fontSize: "1.45rem",
                      margin: 0,
                    }}
                  >
                    {selectedTheme.name} Portrait
                  </h2>
                  <p
                    style={{
                      margin: "2px 0 0",
                      fontSize: "0.86rem",
                      color: "var(--ink-muted)",
                    }}
                  >
                    {generatedMode === "gemini"
                      ? "Generated live with Gemini 2.5 Flash Image and saved to your Bookshelf."
                      : "Magic Preview sample shown — add a Gemini API key in Settings to transform your photo live."}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setGeneratedUrl(null)}
                >
                  <RefreshCw size={14} /> Try Another Theme
                </button>
              </div>

              <div className="before-after-grid">
                <div className="portrait-frame">
                  <img src={photo.dataUrl} alt="Original uploaded photo" />
                  <span className="portrait-label">Original</span>
                </div>
                <div className="portrait-frame">
                  <img
                    src={generatedUrl}
                    alt={`${selectedTheme.name} transformed keepsake`}
                  />
                  <span className="portrait-label magic">
                    <Sparkles
                      size={11}
                      style={{ display: "inline", marginRight: 4 }}
                    />
                    {selectedTheme.name}
                  </span>
                </div>
              </div>

              <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleDownload}
                >
                  <Download size={16} /> Download Portrait
                </button>
                <button
                  type="button"
                  className="btn btn-sage"
                  onClick={() => onUsePortraitInBook(generatedUrl)}
                >
                  <BookOpen size={16} /> Turn Into a Storybook
                </button>
              </div>
            </div>
          ) : (
            <div className="dreamers-panel">
              <h2
                style={{
                  fontFamily: "var(--font-display)",
                  fontSize: "1.25rem",
                  margin: "0 0 6px",
                }}
              >
                2. Select a Dream Theme
              </h2>
              <p
                style={{
                  color: "var(--ink-muted)",
                  fontSize: "0.9rem",
                  margin: "0 0 18px",
                }}
              >
                Pick the studio aesthetic for your keepsake portrait.
              </p>

              <div className="option-grid-3">
                {DREAMER_THEMES.map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    className={`theme-choice-card ${
                      selectedTheme.id === theme.id ? "selected" : ""
                    }`}
                    onClick={() => setSelectedTheme(theme)}
                  >
                    <img
                      src={theme.previewImage}
                      alt={theme.name}
                      className="theme-choice-thumb"
                    />
                    <div className="theme-choice-body">
                      <strong>{theme.name}</strong>
                      <span>{theme.description}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
