"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  Copy,
  Palette,
  RotateCcw,
  Shuffle,
  Sliders,
  Sparkles,
  X,
} from "lucide-react";
import {
  QUICK_ACCENT_SWATCHES,
  QUICK_SURFACE_SWATCHES,
  SITE_THEME_PRESETS,
  SiteThemeColors,
  buildCssVariablesSnippet,
  computeDerivedThemeVars,
  getContrastRatio,
} from "@/lib/themes";

interface ThemePlaygroundProps {
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  activePresetId: string | null;
  colors: SiteThemeColors;
  onSelectPreset: (presetId: string) => void;
  onChangeColors: (next: SiteThemeColors) => void;
  onReset: () => void;
  onApplyAccentToBook?: (accentHex: string) => void;
  hasActiveBook?: boolean;
}

const COLOR_FIELDS: {
  key: keyof SiteThemeColors;
  label: string;
  hint: string;
}[] = [
  { key: "paper", label: "Page Paper", hint: "Main site background" },
  { key: "card", label: "Card Surface", hint: "Book & form cards" },
  { key: "ink", label: "Typography Ink", hint: "Headings & body copy" },
  { key: "accent", label: "Primary Accent", hint: "Buttons & highlights" },
  { key: "sage", label: "Secondary Tone", hint: "Badges & trust accents" },
  { key: "gold", label: "Foil & Rule", hint: "Stationery borders & kickers" },
];

export const ThemePlayground: React.FC<ThemePlaygroundProps> = ({
  isOpen,
  onOpen,
  onClose,
  activePresetId,
  colors,
  onSelectPreset,
  onChangeColors,
  onReset,
  onApplyAccentToBook,
  hasActiveBook,
}) => {
  const [tab, setTab] = useState<"presets" | "custom">("presets");
  const [copiedCss, setCopiedCss] = useState(false);
  const [appliedSpine, setAppliedSpine] = useState(false);

  const activePreset = useMemo(
    () => SITE_THEME_PRESETS.find((p) => p.id === activePresetId) || null,
    [activePresetId]
  );

  const inkPaperRatio = useMemo(
    () => getContrastRatio(colors.ink, colors.paper),
    [colors.ink, colors.paper]
  );

  const derived = useMemo(() => computeDerivedThemeVars(colors), [colors]);
  const btnContrastRatio = useMemo(
    () => getContrastRatio(derived["--on-accent"], colors.accent),
    [derived, colors.accent]
  );

  const handleShuffle = () => {
    const surface =
      QUICK_SURFACE_SWATCHES[
        Math.floor(Math.random() * QUICK_SURFACE_SWATCHES.length)
      ];
    const accent =
      QUICK_ACCENT_SWATCHES[
        Math.floor(Math.random() * QUICK_ACCENT_SWATCHES.length)
      ];
    onChangeColors({
      paper: surface.paper,
      card: surface.card,
      ink: surface.ink,
      accent: accent.accent,
      sage: surface.isDark ? "#6FA38B" : accent.sage,
      gold: surface.isDark ? "#D4A857" : accent.gold,
    });
  };

  const handleCopyCss = async () => {
    const snippet = buildCssVariablesSnippet(
      colors,
      activePreset ? activePreset.name : "Custom Palette"
    );
    try {
      await navigator.clipboard.writeText(snippet);
      setCopiedCss(true);
      window.setTimeout(() => setCopiedCss(false), 2400);
    } catch {
      // Ignore clipboard failure in restricted contexts
    }
  };

  const handleSyncBookSpine = () => {
    if (!onApplyAccentToBook) return;
    onApplyAccentToBook(colors.accent);
    setAppliedSpine(true);
    window.setTimeout(() => setAppliedSpine(false), 2200);
  };

  const handleColorInput = (key: keyof SiteThemeColors, rawValue: string) => {
    const formatted = rawValue.startsWith("#") ? rawValue : `#${rawValue}`;
    if (/^#[0-9A-Fa-f]{6}$/.test(formatted)) {
      onChangeColors({
        ...colors,
        [key]: formatted.toUpperCase(),
      });
    }
  };

  return (
    <>
      {!isOpen && (
        <button
          id="floating-theme-studio-btn"
          type="button"
          className="theme-fab no-print"
          onClick={onOpen}
          aria-label="Open Website Theme Studio"
          title="Play with website color themes & palettes"
        >
          <span className="theme-fab-dots" aria-hidden="true">
            <span style={{ background: colors.paper }} />
            <span style={{ background: colors.accent }} />
            <span style={{ background: colors.gold }} />
          </span>
          <Palette size={15} />
          <span>{activePreset ? activePreset.name : "Custom Theme"}</span>
        </button>
      )}

      {isOpen && (
        <aside
          className="theme-drawer no-print"
          aria-label="Website Theme & Color Studio"
        >
          <div className="theme-drawer-header">
            <div>
              <span className="theme-drawer-kicker">Live Design Lab</span>
              <h2>Website Theme Studio</h2>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <button
                type="button"
                className="theme-mini-btn"
                onClick={handleShuffle}
                title="Shuffle a harmonious paper + accent combination"
              >
                <Shuffle size={13} /> Shuffle
              </button>
              <button
                id="close-theme-studio-btn"
                type="button"
                className="theme-close-btn"
                onClick={onClose}
                aria-label="Close Theme Studio"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          <p className="theme-drawer-sub">
            Click any palette or mix custom colors — every page, button, and
            spread updates live behind this panel.
          </p>

          <div className="theme-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "presets"}
              className={`theme-tab-btn ${tab === "presets" ? "active" : ""}`}
              onClick={() => setTab("presets")}
            >
              <Sparkles size={13} /> 8 Curated Palettes
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "custom"}
              className={`theme-tab-btn ${tab === "custom" ? "active" : ""}`}
              onClick={() => setTab("custom")}
            >
              <Sliders size={13} /> Mix &amp; Fine-Tune
            </button>
          </div>

          <div className="theme-drawer-body">
            {tab === "presets" ? (
              <div className="theme-preset-list">
                {SITE_THEME_PRESETS.map((preset) => {
                  const selected = activePresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      id={`theme-preset-${preset.id}`}
                      type="button"
                      className={`theme-preset-card ${selected ? "selected" : ""}`}
                      onClick={() => onSelectPreset(preset.id)}
                    >
                      <div className="theme-preset-swatches" aria-hidden="true">
                        <span
                          title="Paper"
                          style={{ background: preset.colors.paper }}
                        />
                        <span
                          title="Card"
                          style={{ background: preset.colors.card }}
                        />
                        <span
                          title="Ink"
                          style={{ background: preset.colors.ink }}
                        />
                        <span
                          title="Accent"
                          style={{ background: preset.colors.accent }}
                        />
                        <span
                          title="Secondary"
                          style={{ background: preset.colors.sage }}
                        />
                        <span
                          title="Foil"
                          style={{ background: preset.colors.gold }}
                        />
                      </div>
                      <div className="theme-preset-info">
                        <div className="theme-preset-title-row">
                          <strong>{preset.name}</strong>
                          <span className="theme-vibe-tag">{preset.vibe}</span>
                        </div>
                        <span className="theme-preset-desc">
                          {preset.tagline}
                        </span>
                      </div>
                      {selected && (
                        <span className="theme-check-badge" aria-hidden="true">
                          <Check size={13} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="theme-custom-body">
                <div className="theme-mix-group">
                  <span className="theme-mix-label">1. Swap Paper Surface</span>
                  <div className="theme-quick-chips">
                    {QUICK_SURFACE_SWATCHES.map((s) => {
                      const active =
                        colors.paper.toUpperCase() === s.paper.toUpperCase();
                      return (
                        <button
                          key={s.label}
                          type="button"
                          className={`theme-quick-chip ${active ? "active" : ""}`}
                          onClick={() =>
                            onChangeColors({
                              ...colors,
                              paper: s.paper,
                              card: s.card,
                              ink: s.ink,
                            })
                          }
                        >
                          <span
                            className="theme-chip-dot"
                            style={{ background: s.paper }}
                          />
                          {s.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="theme-mix-group">
                  <span className="theme-mix-label">2. Swap Primary Accent</span>
                  <div className="theme-quick-chips">
                    {QUICK_ACCENT_SWATCHES.map((a) => {
                      const active =
                        colors.accent.toUpperCase() === a.accent.toUpperCase();
                      return (
                        <button
                          key={a.label}
                          type="button"
                          className={`theme-quick-chip ${active ? "active" : ""}`}
                          onClick={() =>
                            onChangeColors({
                              ...colors,
                              accent: a.accent,
                              sage: a.sage,
                              gold: a.gold,
                            })
                          }
                        >
                          <span
                            className="theme-chip-dot"
                            style={{ background: a.accent }}
                          />
                          {a.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="theme-mix-group">
                  <span className="theme-mix-label">
                    3. Fine-Tune Exact Hex Colors
                  </span>
                  <div className="theme-color-pickers">
                    {COLOR_FIELDS.map((field) => (
                      <label key={field.key} className="theme-color-row">
                        <div className="theme-color-meta">
                          <strong>{field.label}</strong>
                          <span>{field.hint}</span>
                        </div>
                        <div className="theme-color-controls">
                          <span className="theme-hex-code">
                            {colors[field.key].toUpperCase()}
                          </span>
                          <input
                            type="color"
                            value={colors[field.key]}
                            onChange={(e) =>
                              handleColorInput(field.key, e.target.value)
                            }
                            aria-label={field.label}
                          />
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="theme-contrast-box">
                  <div>
                    <span className="theme-contrast-k">Text Readability</span>
                    <strong>
                      {`${inkPaperRatio.toFixed(1)}:1 `}
                      <span
                        className={`contrast-pill ${
                          inkPaperRatio >= 7
                            ? "pass"
                            : inkPaperRatio >= 4.5
                              ? "ok"
                              : "warn"
                        }`}
                      >
                        {inkPaperRatio >= 7
                          ? "AAA"
                          : inkPaperRatio >= 4.5
                            ? "AA"
                            : "Low"}
                      </span>
                    </strong>
                  </div>
                  <div>
                    <span className="theme-contrast-k">Button Contrast</span>
                    <strong>
                      {`${btnContrastRatio.toFixed(1)}:1 `}
                      <span
                        className={`contrast-pill ${
                          btnContrastRatio >= 4.5 ? "pass" : "ok"
                        }`}
                      >
                        {btnContrastRatio >= 4.5 ? "AA+" : "Large"}
                      </span>
                    </strong>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="theme-drawer-footer">
            {hasActiveBook && onApplyAccentToBook && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ width: "100%", justifyContent: "center" }}
                onClick={handleSyncBookSpine}
              >
                {appliedSpine ? (
                  <>
                    <Check size={14} /> Synced Accent to Hardcover Spine!
                  </>
                ) : (
                  <>
                    <Palette size={14} /> Sync Accent to Hardcover Print Spine
                  </>
                )}
              </button>
            )}
            <div className="theme-footer-actions">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={onReset}
              >
                <RotateCcw size={13} /> Reset
              </button>
              <button
                id="copy-theme-css-btn"
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleCopyCss}
              >
                {copiedCss ? (
                  <>
                    <Check size={14} /> Copied :root CSS!
                  </>
                ) : (
                  <>
                    <Copy size={14} /> Copy :root CSS
                  </>
                )}
              </button>
            </div>
          </div>
        </aside>
      )}
    </>
  );
};
