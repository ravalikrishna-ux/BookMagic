"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import {
  DEFAULT_ADVENTURE_DATA,
  DEFAULT_FAMILY_DATA,
  SAMPLE_BOOKS,
} from "@/lib/constants";
import {
  buildPreviewAdventureBook,
  buildPreviewFamilyBook,
} from "@/lib/fallbackGenerator";
import {
  PRIMARY_IMAGE_MODEL,
  PRIMARY_STORY_MODEL,
  PRIMARY_STORY_MODEL_LABEL,
} from "@/lib/models";
import {
  clearWizardDraft,
  deleteBookFromLibrary,
  deletePortraitFromLibrary,
  loadSavedBooks,
  loadSavedHeroes,
  loadSavedPortraits,
  loadWizardDraft,
  saveBookToLibrary,
  saveHeroProfile,
  savePortraitToLibrary,
  saveWizardDraft,
} from "@/lib/storage";
import {
  SITE_THEME_PRESETS,
  SITE_THEME_STORAGE_KEY,
  SiteThemeColors,
  applyThemeToDocument,
} from "@/lib/themes";
import {
  AdventureFormData,
  BookPage,
  CatalogBook,
  CharacterFace,
  FamilyFormData,
  SavedHeroProfile,
  SavedPortrait,
  Storybook,
  StudioView,
  ValentineFormData,
} from "@/lib/types";
import {
  DEFAULT_VALENTINE_DATA,
  SAMPLE_VALENTINE_BOOK,
  VALENTINE_CUSTOM_AI_PAGES,
  VALENTINE_PREBUILT_COVER,
  VALENTINE_PREBUILT_PAGE_ART,
  buildPreviewValentineBook,
  buildVerbatimPage11Text,
  buildVerbatimPage12Text,
  canUsePrebuiltValentinePages,
  resolveValentinePublishingMeta,
} from "@/lib/valentineStory";
import { AdventureWizard } from "./AdventureWizard";
import { BookReader } from "./BookReader";
import { BookshelfView } from "./BookshelfView";
import { DreamersStudio } from "./DreamersStudio";
import { FamilyWizard } from "./FamilyWizard";
import { GeneratingOverlay } from "./GeneratingOverlay";
import { Header } from "./Header";
import { LandingView } from "./LandingView";
import { SettingsModal } from "./SettingsModal";
import { ThemePlayground } from "./ThemePlayground";
import { ValentineWizard } from "./ValentineWizard";
import { KeepsakeStudio } from "./keepsake/KeepsakeStudio";

/**
 * When true, only the Six True Things Keepsake Edition flow,
 * interactive reader, and bookshelf are exposed. Flip to false to restore
 * the full storefront, children's adventures, family story, and portraits.
 */
const VALENTINE_ONLY_MODE = true;

interface IllustrationResult {
  imageUrl?: string;
  model?: string;
  error?: string;
}

type UndoItem =
  | { kind: "book"; item: Storybook }
  | { kind: "portrait"; item: SavedPortrait };

function extractInlinePhoto(
  dataUrl: string | null | undefined
): { base64: string; mimeType: string } | null {
  if (!dataUrl || !dataUrl.startsWith("data:") || !dataUrl.includes("base64,")) {
    return null;
  }
  const [header, base64] = dataUrl.split("base64,");
  const mimeMatch = header.match(/data:([^;]+);/);
  return {
    base64,
    mimeType: mimeMatch?.[1] || "image/png",
  };
}

async function loadImageUrlAsInline(
  url: string | null | undefined
): Promise<{ base64: string; mimeType: string } | null> {
  if (!url) return null;
  const direct = extractInlinePhoto(url);
  if (direct) return direct;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    return extractInlinePhoto(dataUrl);
  } catch {
    return null;
  }
}

const VALID_HASH_VIEWS: StudioView[] = VALENTINE_ONLY_MODE
  ? ["keepsake", "valentine", "bookshelf"]
  : [
      "keepsake",
      "landing",
      "adventure",
      "family",
      "valentine",
      "dreamers",
      "bookshelf",
    ];

function normalizeView(target: StudioView): StudioView {
  if (!VALENTINE_ONLY_MODE) return target;
  if (
    target === "keepsake" ||
    target === "valentine" ||
    target === "bookshelf" ||
    target === "reader"
  ) {
    return target;
  }
  return "keepsake";
}

function isSampleBookId(id: string): boolean {
  return (
    id === SAMPLE_VALENTINE_BOOK.id ||
    SAMPLE_BOOKS.some((s) => s.id === id)
  );
}

export const BookMagicApp: React.FC = () => {
  const [view, setView] = useState<StudioView>("keepsake");
  const [adventureStep, setAdventureStep] = useState(1);
  const [familyStep, setFamilyStep] = useState(1);
  const [valentineStep, setValentineStep] = useState(1);
  const [adventureData, setAdventureData] = useState<AdventureFormData>(
    DEFAULT_ADVENTURE_DATA
  );
  const [familyData, setFamilyData] =
    useState<FamilyFormData>(DEFAULT_FAMILY_DATA);
  const [valentineData, setValentineData] = useState<ValentineFormData>(
    DEFAULT_VALENTINE_DATA
  );
  const [draftHydrated, setDraftHydrated] = useState(false);
  const [selectedKeepsakeProjectId, setSelectedKeepsakeProjectId] = useState<
    string | null
  >(null);

  const [savedBooks, setSavedBooks] = useState<Storybook[]>([]);
  const [savedPortraits, setSavedPortraits] = useState<SavedPortrait[]>([]);
  const [savedHeroes, setSavedHeroes] = useState<SavedHeroProfile[]>([]);
  const [activeBook, setActiveBook] = useState<Storybook | null>(
    VALENTINE_ONLY_MODE ? SAMPLE_VALENTINE_BOOK : SAMPLE_BOOKS[0]
  );

  const [hasServerKey, setHasServerKey] = useState(false);
  const [customApiKey, setCustomApiKey] = useState("");
  const [aiStatusLoading, setAiStatusLoading] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [themeOpen, setThemeOpen] = useState(false);
  const [themePresetId, setThemePresetId] = useState<string | null>(
    SITE_THEME_PRESETS[0].id
  );
  const [themeColors, setThemeColors] = useState<SiteThemeColors>(
    SITE_THEME_PRESETS[0].colors
  );

  const [isGenerating, setIsGenerating] = useState(false);
  const [genTitle, setGenTitle] = useState("Binding your storybook...");
  const [genDetail, setGenDetail] = useState("");
  const [genProgress, setGenProgress] = useState(12);
  const [genHasPhoto, setGenHasPhoto] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  const [undoToast, setUndoToast] = useState<UndoItem | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  const aiConnected = hasServerKey || Boolean(customApiKey);

  useEffect(() => {
    applyThemeToDocument(themeColors);
  }, [themeColors]);

  const saveThemePreference = useCallback(
    (presetId: string | null, colors: SiteThemeColors) => {
      if (typeof window === "undefined") return;
      try {
        window.localStorage.setItem(
          SITE_THEME_STORAGE_KEY,
          JSON.stringify({ presetId, colors })
        );
      } catch {
        // Ignore storage quota errors
      }
    },
    []
  );

  const handleSelectThemePreset = useCallback(
    (presetId: string) => {
      const preset = SITE_THEME_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      setThemePresetId(preset.id);
      setThemeColors(preset.colors);
      saveThemePreference(preset.id, preset.colors);
    },
    [saveThemePreference]
  );

  const handleChangeThemeColors = useCallback(
    (nextColors: SiteThemeColors) => {
      const matching = SITE_THEME_PRESETS.find(
        (p) =>
          p.colors.paper.toUpperCase() === nextColors.paper.toUpperCase() &&
          p.colors.card.toUpperCase() === nextColors.card.toUpperCase() &&
          p.colors.ink.toUpperCase() === nextColors.ink.toUpperCase() &&
          p.colors.accent.toUpperCase() === nextColors.accent.toUpperCase() &&
          p.colors.sage.toUpperCase() === nextColors.sage.toUpperCase() &&
          p.colors.gold.toUpperCase() === nextColors.gold.toUpperCase()
      );
      const nextPresetId = matching ? matching.id : null;
      setThemePresetId(nextPresetId);
      setThemeColors(nextColors);
      saveThemePreference(nextPresetId, nextColors);
    },
    [saveThemePreference]
  );

  const handleResetTheme = useCallback(() => {
    const def = SITE_THEME_PRESETS[0];
    setThemePresetId(def.id);
    setThemeColors(def.colors);
    saveThemePreference(def.id, def.colors);
  }, [saveThemePreference]);

  const navigateTo = useCallback((nextView: StudioView) => {
    const safeView = normalizeView(nextView);
    setGenError(null);
    setView(safeView);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "instant" });
      if (VALID_HASH_VIEWS.includes(safeView)) {
        const isHome = safeView === "keepsake";
        const nextHash = isHome ? "" : `#${safeView}`;
        if (window.location.hash !== nextHash) {
          window.history.replaceState(
            null,
            "",
            nextHash || `${window.location.pathname}${window.location.search}`
          );
        }
      }
    }
  }, []);

  const handleBrowseSection = useCallback(
    (sectionId: string) => {
      setGenError(null);
      setView("landing");
      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", window.location.pathname);
        window.setTimeout(() => {
          const el = document.getElementById(sectionId);
          if (el) {
            el.scrollIntoView({ behavior: "smooth", block: "start" });
          } else {
            window.scrollTo({ top: 0, behavior: "smooth" });
          }
        }, 40);
      }
    },
    []
  );

  const handleSelectCatalogBook = useCallback(
    (catalogBook: CatalogBook) => {
      if (catalogBook.kind === "valentine") {
        navigateTo("valentine");
        return;
      }
      if (catalogBook.kind === "family") {
        setFamilyStep(1);
        navigateTo("family");
        return;
      }

      setAdventureData((prev) => {
        const nextExtra =
          catalogBook.defaultCoStarRole && prev.extraCharacters.length === 0
            ? [
                {
                  id: `face-${Date.now()}`,
                  name: "",
                  role: catalogBook.defaultCoStarRole,
                  photo: null,
                },
              ]
            : prev.extraCharacters;

        return {
          ...prev,
          catalogBookId: catalogBook.id,
          catalogTitle: catalogBook.title,
          catalogPremise: catalogBook.preset.premise,
          outcomeBadge: catalogBook.outcomeBadge,
          theme: catalogBook.preset.theme,
          goal: catalogBook.preset.goal,
          occasion: catalogBook.preset.occasion,
          artStyle: catalogBook.preset.artStyle,
          narrativeStyle: catalogBook.preset.narrativeStyle,
          qualities: catalogBook.preset.qualities,
          extraCharacters: nextExtra,
        };
      });
      setAdventureStep(1);
      navigateTo("adventure");
    },
    [navigateTo]
  );

  useEffect(() => {
    let active = true;

    const init = async () => {
      if (typeof window !== "undefined") {
        try {
          const rawTheme = window.localStorage.getItem(SITE_THEME_STORAGE_KEY);
          if (rawTheme) {
            const parsed = JSON.parse(rawTheme) as {
              presetId?: string | null;
              colors?: SiteThemeColors;
            };
            if (active && parsed?.colors?.paper && parsed?.colors?.accent) {
              applyThemeToDocument(parsed.colors);
              setThemePresetId(parsed.presetId ?? null);
              setThemeColors(parsed.colors);
            }
          }
        } catch {
          // Ignore malformed theme JSON
        }
      }

      const storedKey =
        typeof window !== "undefined"
          ? window.sessionStorage.getItem("bookmagic_gemini_key") || ""
          : "";
      if (storedKey && active) setCustomApiKey(storedKey);

      try {
        const res = await fetch("/api/health");
        const info = await res.json();
        if (active && typeof info?.hasServerKey === "boolean") {
          setHasServerKey(info.hasServerKey);
        }
      } catch {
        // Ignore network errors
      } finally {
        if (active) setAiStatusLoading(false);
      }
    };

    init();

    loadSavedBooks().then((books) => {
      if (active) setSavedBooks(books);
    });
    loadSavedPortraits().then((portraits) => {
      if (active) setSavedPortraits(portraits);
    });
    loadSavedHeroes().then((heroes) => {
      if (active) setSavedHeroes(heroes);
    });

    loadWizardDraft().then((draft) => {
      if (!active) return;
      if (draft) {
        if (draft.adventureData) {
          setAdventureData({ ...DEFAULT_ADVENTURE_DATA, ...draft.adventureData });
        }
        if (draft.familyData) {
          setFamilyData({ ...DEFAULT_FAMILY_DATA, ...draft.familyData });
        }
        if (draft.valentineData) {
          setValentineData({
            ...DEFAULT_VALENTINE_DATA,
            ...draft.valentineData,
            genericAppearance: {
              ...DEFAULT_VALENTINE_DATA.genericAppearance,
              ...(draft.valentineData.genericAppearance || {}),
            },
          });
        }
        if (draft.adventureStep) setAdventureStep(draft.adventureStep);
        if (draft.familyStep) setFamilyStep(draft.familyStep);
        if (typeof draft.valentineStep === "number") {
          setValentineStep(Math.max(1, draft.valentineStep));
        }
      }
      // Always start on the homepage when the website loads
      setView("keepsake");
      if (typeof window !== "undefined" && window.location.hash) {
        window.history.replaceState(
          null,
          "",
          `${window.location.pathname}${window.location.search}`
        );
      }
      setDraftHydrated(true);
    });

    return () => {
      active = false;
      if (undoTimerRef.current) {
        window.clearTimeout(undoTimerRef.current);
      }
    };
  }, []);

  // Auto-persist wizard drafts so refreshing mid-wizard keeps all work intact
  useEffect(() => {
    if (!draftHydrated) return;
    const persistView: StudioView =
      view === "reader" ? (VALENTINE_ONLY_MODE ? "valentine" : "landing") : view;
    saveWizardDraft({
      view: persistView,
      adventureStep,
      familyStep,
      valentineStep,
      adventureData,
      familyData,
      valentineData,
    });
  }, [
    draftHydrated,
    view,
    adventureStep,
    familyStep,
    valentineStep,
    adventureData,
    familyData,
    valentineData,
  ]);

  const handleSaveCustomKey = (key: string) => {
    setCustomApiKey(key);
    if (typeof window !== "undefined") {
      if (key) {
        window.sessionStorage.setItem("bookmagic_gemini_key", key);
      } else {
        window.sessionStorage.removeItem("bookmagic_gemini_key");
      }
    }
  };

  const apiHeaders = useCallback((): Record<string, string> => {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (customApiKey) {
      headers["x-gemini-api-key"] = customApiKey;
    }
    return headers;
  }, [customApiKey]);

  const openBookInReader = useCallback((book: Storybook) => {
    setActiveBook(book);
    setView("reader");
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, []);

  const persistAndOpenBook = useCallback(
    async (book: Storybook) => {
      await saveBookToLibrary(book);
      setSavedBooks((prev) => [book, ...prev.filter((b) => b.id !== book.id)]);
      openBookInReader(book);
    },
    [openBookInReader]
  );

  const requestIllustration = useCallback(
    async (params: {
      prompt: string;
      mode: "cover" | "page";
      artStyle: Storybook["artStyle"];
      heroName: string;
      faces: CharacterFace[];
      styleAnchor?: { base64: string; mimeType: string } | null;
    }): Promise<IllustrationResult> => {
      try {
        const serializedFaces = params.faces
          .filter((f) => f.photo?.base64)
          .map((f) => ({
            name: f.name.trim() || params.heroName,
            role: f.role || "Character",
            base64: f.photo!.base64,
            mimeType: f.photo!.mimeType,
          }));

        const res = await fetch("/api/generate-image", {
          method: "POST",
          headers: apiHeaders(),
          body: JSON.stringify({
            prompt: params.prompt,
            mode: params.mode,
            artStyle: params.artStyle,
            heroName: params.heroName,
            faces: serializedFaces,
            styleAnchor: params.styleAnchor || null,
          }),
        });
        const json = (await res.json().catch(() => ({}))) as {
          imageUrl?: string;
          model?: string;
          error?: string;
        };
        if (res.ok && json.imageUrl) {
          return {
            imageUrl: json.imageUrl,
            model: json.model,
          };
        }
        return {
          error:
            json.error || `Image generation failed with status ${res.status}.`,
        };
      } catch (err) {
        return {
          error:
            err instanceof Error
              ? err.message
              : "Network error generating illustration.",
        };
      }
    },
    [apiHeaders]
  );

  const handleGenerateAdventure = async (useLiveAi: boolean) => {
    const cleanChildName = adventureData.childName.trim();
    if (cleanChildName) {
      const heroProfile: SavedHeroProfile = {
        id: `hero-${cleanChildName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
        name: cleanChildName,
        age: adventureData.childAge,
        photo: adventureData.photo,
        updatedAt: new Date().toISOString(),
      };
      saveHeroProfile(heroProfile).then(() => {
        setSavedHeroes((prev) => [
          heroProfile,
          ...prev.filter((h) => h.id !== heroProfile.id),
        ]);
      });
    }

    const hasUploadedFace =
      Boolean(adventureData.photo) ||
      adventureData.extraCharacters.some((c) => Boolean(c.photo));

    setGenError(null);
    setGenHasPhoto(hasUploadedFace);
    setIsGenerating(true);
    setGenTitle(`Creating ${cleanChildName || "Your"}'s Book`);
    setGenDetail(
      useLiveAi
        ? `Writing personalized story pages with ${PRIMARY_STORY_MODEL_LABEL}...`
        : "Assembling your free Template Preview..."
    );
    setGenProgress(15);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }

    try {
      if (!useLiveAi) {
        await new Promise((r) => setTimeout(r, 500));
        setGenProgress(78);
        const previewBook = buildPreviewAdventureBook(adventureData);
        await new Promise((r) => setTimeout(r, 250));
        await persistAndOpenBook(previewBook);
        return;
      }

      const storyRes = await fetch("/api/generate-story", {
        method: "POST",
        headers: apiHeaders(),
        body: JSON.stringify({ kind: "adventure", data: adventureData }),
      });
      const storyJson = await storyRes.json();
      if (!storyRes.ok) {
        throw new Error(storyJson.error || "Failed to write story.");
      }

      const rawPages: Array<{
        pageNumber: number;
        chapterBadge?: string;
        soundEffect?: string;
        text: string;
        interactiveCue?: string;
        imagePrompt: string;
      }> = storyJson.pages || [];

      const faces: CharacterFace[] = [];
      if (adventureData.photo) {
        faces.push({
          id: "main-star",
          name: adventureData.childName.trim() || "Child",
          role: `Main Star (age ${adventureData.childAge})`,
          photo: adventureData.photo,
        });
      }
      for (const extra of adventureData.extraCharacters) {
        if (extra.photo) {
          faces.push(extra);
        }
      }

      const totalArt = rawPages.length + 1;
      let doneArt = 0;
      let detectedImageModel: string | undefined;

      setGenDetail(
        faces.length > 0
          ? `Illustrating the cover with ${adventureData.childName.trim()}'s face...`
          : "Illustrating your book cover..."
      );
      setGenProgress(28);

      const coverResult = await requestIllustration({
        prompt:
          storyJson.coverPrompt || `${adventureData.childName} storybook cover`,
        mode: "cover",
        artStyle: adventureData.artStyle,
        heroName: adventureData.childName.trim(),
        faces,
      });
      if (coverResult.model) detectedImageModel = coverResult.model;

      const coverAnchor = extractInlinePhoto(coverResult.imageUrl);
      doneArt += 1;
      setGenProgress(28 + Math.round((doneArt / totalArt) * 68));

      const illustratedPages: BookPage[] = [];
      for (let i = 0; i < rawPages.length; i += 2) {
        const batch = rawPages.slice(i, i + 2);
        const batchRange =
          batch.length > 1
            ? `pages ${i + 1}–${i + batch.length}`
            : `page ${i + 1}`;
        setGenDetail(
          faces.length > 0
            ? `Illustrating ${batchRange} of ${rawPages.length} with ${adventureData.childName.trim()}'s face...`
            : `Illustrating ${batchRange} of ${rawPages.length}...`
        );

        const batchResults = await Promise.all(
          batch.map((p) =>
            requestIllustration({
              prompt: p.imagePrompt,
              mode: "page",
              artStyle: adventureData.artStyle,
              heroName: adventureData.childName.trim(),
              faces,
              styleAnchor: coverAnchor,
            })
          )
        );

        batch.forEach((p, idx) => {
          const res = batchResults[idx];
          if (res.model) detectedImageModel = res.model;
          illustratedPages.push({
            pageNumber: p.pageNumber || i + idx + 1,
            chapterBadge: p.chapterBadge,
            soundEffect: p.soundEffect,
            text: p.text,
            interactiveCue: p.interactiveCue,
            imagePrompt: p.imagePrompt,
            imageUrl: res.imageUrl || "",
            imageError: res.error,
          });
        });

        doneArt += batch.length;
        setGenProgress(28 + Math.round((doneArt / totalArt) * 68));
      }

      const finalBook: Storybook = {
        id: `book-${Date.now()}`,
        kind: "adventure",
        title: storyJson.title || `${adventureData.childName.trim()}'s Adventure`,
        subtitle:
          storyJson.subtitle ||
          `A ${adventureData.occasion} Storybook for ${adventureData.childName.trim()}`,
        dedication: adventureData.dedication,
        refrain: storyJson.refrain,
        wonderWord: storyJson.wonderWord,
        coverImageUrl: coverResult.imageUrl || "",
        coverImageError: coverResult.error,
        coverPrompt: storyJson.coverPrompt || "",
        artStyle: adventureData.artStyle,
        createdAt: new Date().toISOString(),
        mode: "gemini",
        imageModel: detectedImageModel,
        meta: {
          heroName: adventureData.childName.trim(),
          themeLabel: adventureData.theme,
          occasionOrTone: adventureData.occasion,
        },
        referencePhoto: adventureData.photo,
        referenceFaces: faces,
        pages: illustratedPages,
      };

      await persistAndOpenBook(finalBook);
    } catch (err) {
      setGenError(
        err instanceof Error
          ? err.message
          : "Something went wrong while creating your book."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateFamily = async (useLiveAi: boolean) => {
    const hasUploadedFace = Boolean(familyData.photo);

    setGenError(null);
    setGenHasPhoto(hasUploadedFace);
    setIsGenerating(true);
    setGenTitle("Writing The Story of Us");
    setGenDetail(
      useLiveAi
        ? "Weaving your family memories together..."
        : "Assembling your Template Preview..."
    );
    setGenProgress(15);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }

    try {
      if (!useLiveAi) {
        await new Promise((r) => setTimeout(r, 500));
        setGenProgress(78);
        const previewBook = buildPreviewFamilyBook(familyData);
        await new Promise((r) => setTimeout(r, 250));
        await persistAndOpenBook(previewBook);
        return;
      }

      const storyRes = await fetch("/api/generate-story", {
        method: "POST",
        headers: apiHeaders(),
        body: JSON.stringify({ kind: "family", data: familyData }),
      });
      const storyJson = await storyRes.json();
      if (!storyRes.ok) {
        throw new Error(storyJson.error || "Failed to write family story.");
      }

      const rawPages: Array<{
        pageNumber: number;
        chapterBadge?: string;
        soundEffect?: string;
        text: string;
        interactiveCue?: string;
        imagePrompt: string;
      }> = storyJson.pages || [];

      const faces: CharacterFace[] = familyData.photo
        ? [
            {
              id: "family-photo",
              name: "Our Family",
              role: "Family Reference",
              photo: familyData.photo,
            },
          ]
        : [];

      const totalArt = rawPages.length + 1;
      let doneArt = 0;
      let detectedImageModel: string | undefined;

      setGenDetail("Painting your family storybook cover...");
      setGenProgress(28);

      const coverResult = await requestIllustration({
        prompt: storyJson.coverPrompt || "Warm family storybook cover",
        mode: "cover",
        artStyle: familyData.artStyle,
        heroName: "Our Family",
        faces,
      });
      if (coverResult.model) detectedImageModel = coverResult.model;

      const coverAnchor = extractInlinePhoto(coverResult.imageUrl);
      doneArt += 1;
      setGenProgress(28 + Math.round((doneArt / totalArt) * 68));

      const illustratedPages: BookPage[] = [];
      for (let i = 0; i < rawPages.length; i += 2) {
        const batch = rawPages.slice(i, i + 2);
        setGenDetail(
          `Illustrating chapters ${i + 1}–${Math.min(i + 2, rawPages.length)} of ${rawPages.length}...`
        );

        const batchResults = await Promise.all(
          batch.map((p) =>
            requestIllustration({
              prompt: p.imagePrompt,
              mode: "page",
              artStyle: familyData.artStyle,
              heroName: "Our Family",
              faces,
              styleAnchor: coverAnchor,
            })
          )
        );

        batch.forEach((p, idx) => {
          const res = batchResults[idx];
          if (res.model) detectedImageModel = res.model;
          illustratedPages.push({
            pageNumber: p.pageNumber || i + idx + 1,
            chapterBadge: p.chapterBadge,
            soundEffect: p.soundEffect,
            text: p.text,
            interactiveCue: p.interactiveCue,
            imagePrompt: p.imagePrompt,
            imageUrl: res.imageUrl || "",
            imageError: res.error,
          });
        });

        doneArt += batch.length;
        setGenProgress(28 + Math.round((doneArt / totalArt) * 68));
      }

      const kidNames = familyData.children
        .map((c) => c.name.trim())
        .filter(Boolean)
        .join(" & ");

      const finalBook: Storybook = {
        id: `family-${Date.now()}`,
        kind: "family",
        title: storyJson.title || "The Story of Us",
        subtitle: storyJson.subtitle || "A Family Origin Keepsake",
        dedication: familyData.dedication,
        refrain: storyJson.refrain,
        wonderWord: storyJson.wonderWord,
        coverImageUrl: coverResult.imageUrl || "",
        coverImageError: coverResult.error,
        coverPrompt: storyJson.coverPrompt || "",
        artStyle: familyData.artStyle,
        createdAt: new Date().toISOString(),
        mode: "gemini",
        imageModel: detectedImageModel,
        meta: {
          heroName: kidNames || "Our Family",
          themeLabel: "The Story of Us",
          occasionOrTone: familyData.tone,
        },
        referencePhoto: familyData.photo,
        referenceFaces: faces,
        pages: illustratedPages,
      };

      await persistAndOpenBook(finalBook);
    } catch (err) {
      setGenError(
        err instanceof Error
          ? err.message
          : "Something went wrong while creating your family book."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateValentine = async (useLiveAi: boolean) => {
    const giver = valentineData.giverName.trim() || "You";
    const partner = valentineData.partnerName.trim() || "Partner";
    const child = valentineData.childName.trim() || "Baby";
    const pubMeta = resolveValentinePublishingMeta(valentineData);
    const useRealPhotos = valentineData.characterMode === "photos";
    const hasUploadedFace =
      useRealPhotos &&
      Boolean(valentineData.couplePhoto || valentineData.childPhoto);

    setGenError(null);
    setGenHasPhoto(hasUploadedFace);
    setIsGenerating(true);
    setGenTitle(`Binding "${pubMeta.title}"`);
    setGenDetail(
      useLiveAi
        ? `Weaving your six true things into 12 heirloom spreads with ${PRIMARY_STORY_MODEL_LABEL}...`
        : "Assembling your 12-spread keepsake preview..."
    );
    setGenProgress(14);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }

    try {
      if (!useLiveAi) {
        await new Promise((r) => setTimeout(r, 450));
        setGenProgress(82);
        const previewBook = buildPreviewValentineBook(valentineData);
        await new Promise((r) => setTimeout(r, 200));
        await persistAndOpenBook(previewBook);
        return;
      }

      // Token-optimized generic-character path:
      // 0 LLM text tokens (prebuilt literary spine) + 10 prebuilt heirloom artworks
      // (Cover + Pages 1, 3, 5, 6, 7, 8, 9, 11, 12). Only the 3 visually bespoke
      // user scenes (Pages 2, 4, 10) are custom-painted live with Gemini (~80% fewer tokens).
      if (canUsePrebuiltValentinePages(valentineData)) {
        const baseBook = buildPreviewValentineBook(valentineData);
        setGenDetail(
          "Loaded 9 prebuilt heirloom spreads — painting your Meeting & Ritual pages (3 of 12)..."
        );
        setGenProgress(32);

        const coverAnchor = await loadImageUrlAsInline(VALENTINE_PREBUILT_COVER);
        const customSet = new Set<number>(VALENTINE_CUSTOM_AI_PAGES);
        const targetPages = baseBook.pages.filter((p) =>
          customSet.has(p.pageNumber)
        );

        let detectedImageModel: string | undefined;
        let doneCustom = 0;
        const customImageMap = new Map<
          number,
          { imageUrl?: string; error?: string }
        >();

        await Promise.all(
          targetPages.map(async (p) => {
            const res = await requestIllustration({
              prompt: p.imagePrompt,
              mode: "page",
              artStyle: valentineData.artStyle,
              heroName:
                p.pageNumber <= 8
                  ? `${giver} & ${partner}`
                  : `${giver}, ${partner} & ${child}`,
              faces: [],
              styleAnchor: coverAnchor,
            });
            if (res.model) detectedImageModel = res.model;
            customImageMap.set(p.pageNumber, {
              imageUrl: res.imageUrl,
              error: res.error,
            });
            doneCustom += 1;
            setGenProgress(
              32 + Math.round((doneCustom / targetPages.length) * 64)
            );
          })
        );

        const optimizedBook: Storybook = {
          ...baseBook,
          id: `valentine-${Date.now()}`,
          mode: "gemini",
          imageModel: detectedImageModel || "Prebuilt + Gemini Hybrid",
          coverImageUrl: VALENTINE_PREBUILT_COVER,
          pages: baseBook.pages.map((p) => {
            const custom = customImageMap.get(p.pageNumber);
            if (custom) {
              return {
                ...p,
                imageUrl: custom.imageUrl || p.imageUrl,
                imageError: custom.imageUrl ? undefined : custom.error,
              };
            }
            return {
              ...p,
              imageUrl: VALENTINE_PREBUILT_PAGE_ART[p.pageNumber] || p.imageUrl,
            };
          }),
        };

        await persistAndOpenBook(optimizedBook);
        return;
      }

      const storyRes = await fetch("/api/generate-story", {
        method: "POST",
        headers: apiHeaders(),
        body: JSON.stringify({ kind: "valentine", data: valentineData }),
      });
      const storyJson = await storyRes.json();
      if (!storyRes.ok) {
        throw new Error(
          storyJson.error || "Failed to write your keepsake story."
        );
      }

      const rawPages: Array<{
        pageNumber: number;
        chapterBadge?: string;
        text: string;
        imagePrompt: string;
        layout?: "standard" | "gift-letter";
        isVerbatim?: boolean;
      }> = storyJson.pages || [];

      const coupleFace: CharacterFace | null =
        useRealPhotos && valentineData.couplePhoto
          ? {
              id: "couple-face",
              name: `${giver} & ${partner}`,
              role: valentineData.couplePhotoCue.trim()
                ? `The Couple (${valentineData.couplePhotoCue.trim()})`
                : "The Couple (Parents)",
              photo: valentineData.couplePhoto,
            }
          : null;

      const childFace: CharacterFace | null =
        useRealPhotos && valentineData.childPhoto
          ? {
              id: "child-face",
              name: child,
              role: "Their Baby / Child",
              photo: valentineData.childPhoto,
            }
          : null;

      const coupleOnlyFaces = coupleFace ? [coupleFace] : [];
      const allThreeFaces = [coupleFace, childFace].filter(
        Boolean
      ) as CharacterFace[];

      const totalArt = rawPages.length + 1;
      let doneArt = 0;
      let detectedImageModel: string | undefined;

      setGenDetail(`Illustrating the front cover of "${pubMeta.title}"...`);
      setGenProgress(24);

      const coverResult = await requestIllustration({
        prompt:
          storyJson.coverPrompt ||
          `Heirloom picture-book cover starring ${giver}, ${partner}, and ${child} in warm morning light`,
        mode: "cover",
        artStyle: valentineData.artStyle,
        heroName: `${giver}, ${partner} & ${child}`,
        faces: allThreeFaces,
      });
      if (coverResult.model) detectedImageModel = coverResult.model;

      const coverAnchor = extractInlinePhoto(coverResult.imageUrl);
      doneArt += 1;
      setGenProgress(24 + Math.round((doneArt / totalArt) * 72));

      const exactPage11 = buildVerbatimPage11Text(valentineData);
      const exactPage12 = buildVerbatimPage12Text(valentineData);

      const illustratedPages: BookPage[] = [];
      for (let i = 0; i < rawPages.length; i += 2) {
        const batch = rawPages.slice(i, i + 2);
        const batchRange =
          batch.length > 1
            ? `spreads ${i + 1}–${i + batch.length}`
            : `spread ${i + 1}`;
        setGenDetail(
          `Illustrating ${batchRange} of ${rawPages.length}...`
        );

        const batchResults = await Promise.all(
          batch.map((p, idx) => {
            const pageNum = p.pageNumber || i + idx + 1;
            const isPage11 = pageNum === 11 || i + idx === 10;

            // On Page 11, mount the couple's real photo opposite their verbatim letter when using real photos
            if (isPage11 && useRealPhotos && valentineData.couplePhoto?.dataUrl) {
              return Promise.resolve<IllustrationResult>({
                imageUrl: valentineData.couplePhoto.dataUrl,
              });
            }

            // Pages 1–8 are BEFORE the child arrives: pass couple face only so baby never appears early.
            const pageFaces =
              pageNum <= 8 ? coupleOnlyFaces : allThreeFaces;

            return requestIllustration({
              prompt: p.imagePrompt,
              mode: "page",
              artStyle: valentineData.artStyle,
              heroName:
                pageNum <= 8
                  ? `${giver} & ${partner}`
                  : `${giver}, ${partner} & ${child}`,
              faces: pageFaces,
              styleAnchor: coverAnchor,
            });
          })
        );

        batch.forEach((p, idx) => {
          const res = batchResults[idx];
          if (res.model) detectedImageModel = res.model;
          const pageNum = p.pageNumber || i + idx + 1;
          const isPage11 = pageNum === 11 || i + idx === 10;
          const isPage12 = pageNum === 12 || i + idx === 11;

          illustratedPages.push({
            pageNumber: pageNum,
            chapterBadge: isPage11
              ? "In My Own Words"
              : isPage12
                ? "Still Being Written"
                : p.chapterBadge,
            text: isPage11 ? exactPage11 : isPage12 ? exactPage12 : p.text,
            imagePrompt: p.imagePrompt,
            imageUrl: res.imageUrl || "",
            imageError: res.error,
            layout: isPage11 ? "gift-letter" : "standard",
            framedPhotoUrl:
              isPage11 && useRealPhotos
                ? valentineData.couplePhoto?.dataUrl
                : undefined,
            framedPhotoCaption: isPage11 ? `${giver} & ${partner}` : undefined,
            isVerbatim: isPage11 || isPage12,
          });
        });

        doneArt += batch.length;
        setGenProgress(24 + Math.round((doneArt / totalArt) * 72));
      }

      const finalBook: Storybook = {
        id: `valentine-${Date.now()}`,
        kind: "valentine",
        title: pubMeta.title,
        subtitle: pubMeta.subtitle,
        dedication: pubMeta.dedication,
        refrain: pubMeta.refrain,
        publishSettings: pubMeta.imprintPublisher
          ? { imprintPublisher: pubMeta.imprintPublisher }
          : undefined,
        coverImageUrl: coverResult.imageUrl || "",
        coverImageError: coverResult.error,
        coverPrompt: storyJson.coverPrompt || "",
        artStyle: valentineData.artStyle,
        createdAt: new Date().toISOString(),
        mode: "gemini",
        imageModel: detectedImageModel,
        meta: {
          heroName: `${giver}, ${partner} & ${child}`,
          themeLabel: "Couples Keepsake Edition",
          occasionOrTone: pubMeta.signOff.replace(/\.$/, ""),
        },
        valentineMeta: {
          giverName: giver,
          partnerName: partner,
          childName: child,
          motif: valentineData.detailOnlyYouKnow.trim(),
          verbatimGiftNote: exactPage11,
          couplePhotoDataUrl: useRealPhotos
            ? valentineData.couplePhoto?.dataUrl
            : undefined,
        },
        referencePhoto: useRealPhotos
          ? valentineData.couplePhoto || valentineData.childPhoto
          : null,
        referenceFaces: allThreeFaces,
        pages: illustratedPages,
      };

      await persistAndOpenBook(finalBook);
    } catch (err) {
      setGenError(
        err instanceof Error
          ? err.message
          : "Something went wrong while creating your Valentine's keepsake."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleUpdateBook = async (updated: Storybook) => {
    setActiveBook(updated);
    if (!isSampleBookId(updated.id)) {
      await saveBookToLibrary(updated);
      setSavedBooks((prev) =>
        prev.map((b) => (b.id === updated.id ? updated : b))
      );
    }
  };

  const getBookFaces = (book: Storybook): CharacterFace[] => {
    if (book.referenceFaces && book.referenceFaces.length > 0) {
      return book.referenceFaces;
    }
    if (book.referencePhoto) {
      return [
        {
          id: "ref",
          name: book.meta.heroName,
          role: "Main Star",
          photo: book.referencePhoto,
        },
      ];
    }
    return [];
  };

  const handleRegenerateCoverArt = async (): Promise<string | null> => {
    if (!activeBook) return "No book is open.";
    setActiveBook((prev) =>
      prev
        ? { ...prev, isRegeneratingCover: true, coverImageError: undefined }
        : prev
    );

    const res = await requestIllustration({
      prompt: activeBook.coverPrompt || `${activeBook.title} book cover`,
      mode: "cover",
      artStyle: activeBook.artStyle,
      heroName: activeBook.meta.heroName,
      faces: getBookFaces(activeBook),
    });

    setActiveBook((prev) => {
      if (!prev) return prev;
      const next: Storybook = {
        ...prev,
        isRegeneratingCover: false,
        coverImageUrl: res.imageUrl || prev.coverImageUrl,
        coverImageError: res.error,
        imageModel: res.model || prev.imageModel,
      };
      if (res.imageUrl && !isSampleBookId(next.id)) {
        saveBookToLibrary(next);
        setSavedBooks((list) => list.map((b) => (b.id === next.id ? next : b)));
      }
      return next;
    });

    return res.error || null;
  };

  const handleRegeneratePageArt = async (
    pageNumber: number
  ): Promise<string | null> => {
    if (!activeBook) return "No book is open.";
    const target = activeBook.pages.find((p) => p.pageNumber === pageNumber);
    if (!target) return "Page not found.";

    setActiveBook((prev) =>
      prev
        ? {
            ...prev,
            pages: prev.pages.map((p) =>
              p.pageNumber === pageNumber
                ? { ...p, isGeneratingImage: true, imageError: undefined }
                : p
            ),
          }
        : prev
    );

    const coverAnchor = await loadImageUrlAsInline(activeBook.coverImageUrl);
    const allFaces = getBookFaces(activeBook);
    const scopedFaces =
      activeBook.kind === "valentine" && pageNumber <= 8
        ? allFaces.filter((f) => f.id === "couple-face")
        : allFaces;

    const res = await requestIllustration({
      prompt: target.imagePrompt || target.text,
      mode: "page",
      artStyle: activeBook.artStyle,
      heroName: activeBook.meta.heroName,
      faces: scopedFaces,
      styleAnchor: coverAnchor,
    });

    setActiveBook((prev) => {
      if (!prev) return prev;
      const next: Storybook = {
        ...prev,
        imageModel: res.model || prev.imageModel,
        pages: prev.pages.map((p) =>
          p.pageNumber === pageNumber
            ? {
                ...p,
                isGeneratingImage: false,
                imageUrl: res.imageUrl || p.imageUrl,
                imageError: res.error,
              }
            : p
        ),
      };
      if (res.imageUrl && !isSampleBookId(next.id)) {
        saveBookToLibrary(next);
        setSavedBooks((list) => list.map((b) => (b.id === next.id ? next : b)));
      }
      return next;
    });

    return res.error || null;
  };

  const handleUsePortraitInBook = (dataUrl: string) => {
    const base64 = dataUrl.includes("base64,") ? dataUrl.split("base64,")[1] : "";
    if (base64) {
      setAdventureData((prev) => ({
        ...prev,
        photo: { base64, mimeType: "image/png", dataUrl },
      }));
    }
    setAdventureStep(1);
    navigateTo("adventure");
  };

  const showUndoBanner = (item: UndoItem) => {
    setUndoToast(item);
    if (undoTimerRef.current) {
      window.clearTimeout(undoTimerRef.current);
    }
    undoTimerRef.current = window.setTimeout(() => setUndoToast(null), 6000);
  };

  const handleDeleteBook = async (id: string) => {
    const removed = savedBooks.find((b) => b.id === id);
    await deleteBookFromLibrary(id);
    setSavedBooks((prev) => prev.filter((b) => b.id !== id));
    if (removed) showUndoBanner({ kind: "book", item: removed });
  };

  const handleDeletePortrait = async (id: string) => {
    const removed = savedPortraits.find((p) => p.id === id);
    await deletePortraitFromLibrary(id);
    setSavedPortraits((prev) => prev.filter((p) => p.id !== id));
    if (removed) showUndoBanner({ kind: "portrait", item: removed });
  };

  const handleUndoDelete = async () => {
    if (!undoToast) return;
    if (undoToast.kind === "book") {
      await saveBookToLibrary(undoToast.item);
      setSavedBooks((prev) => [undoToast.item, ...prev]);
    } else {
      await savePortraitToLibrary(undoToast.item);
      setSavedPortraits((prev) => [undoToast.item, ...prev]);
    }
    setUndoToast(null);
  };

  const handleResetAdventureDraft = async () => {
    setAdventureData(DEFAULT_ADVENTURE_DATA);
    setAdventureStep(1);
    await clearWizardDraft();
  };

  const handleResetFamilyDraft = async () => {
    setFamilyData(DEFAULT_FAMILY_DATA);
    setFamilyStep(1);
    await clearWizardDraft();
  };

  const handleResetValentineDraft = async () => {
    setValentineData(DEFAULT_VALENTINE_DATA);
    setValentineStep(1);
    await clearWizardDraft();
  };

  const valentineSavedCount = savedBooks.filter(
    (b) => b.kind === "valentine"
  ).length;

  const isFullScreenGuided =
    (view === "keepsake" || view === "valentine") && !isGenerating;

  return (
    <div className="app-shell">
      {!isFullScreenGuided && (
        <Header
          activeView={view}
          onNavigate={navigateTo}
          onReadSample={() =>
            openBookInReader(
              VALENTINE_ONLY_MODE ? SAMPLE_VALENTINE_BOOK : SAMPLE_BOOKS[0]
            )
          }
          savedCount={
            VALENTINE_ONLY_MODE
              ? valentineSavedCount
              : savedBooks.length + savedPortraits.length
          }
          aiConnected={aiConnected}
          aiStatusLoading={aiStatusLoading}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenThemes={() => setThemeOpen(true)}
        />
      )}

      <main
        className={`main-content ${isFullScreenGuided ? "main-content-fullscreen" : ""}`}
      >
        {isGenerating ? (
          <GeneratingOverlay
            title={genTitle}
            statusDetail={genDetail}
            progressPercent={genProgress}
            hasPhoto={genHasPhoto}
          />
        ) : (
          <>
            {view === "keepsake" && (
              <KeepsakeStudio
                aiConnected={aiConnected}
                customApiKey={customApiKey}
                initialProjectId={selectedKeepsakeProjectId}
                onConsumeInitialProjectId={() =>
                  setSelectedKeepsakeProjectId(null)
                }
                onOpenSettings={() => setSettingsOpen(true)}
                onOpenThemes={() => setThemeOpen(true)}
                onOpenLegacyBookshelf={() => navigateTo("bookshelf")}
              />
            )}
            {!VALENTINE_ONLY_MODE && view === "landing" && (
              <LandingView
                onNavigate={navigateTo}
                onOpenBook={openBookInReader}
                onSelectCatalogBook={handleSelectCatalogBook}
              />
            )}

            {!VALENTINE_ONLY_MODE && view === "adventure" && (
              <AdventureWizard
                data={adventureData}
                savedHeroes={savedHeroes}
                onChange={(patch) =>
                  setAdventureData((prev) => ({ ...prev, ...patch }))
                }
                onResetDraft={handleResetAdventureDraft}
                onBrowseCatalog={() => handleBrowseSection("story-catalog")}
                onGenerate={handleGenerateAdventure}
                aiConnected={aiConnected}
                onOpenSettings={() => setSettingsOpen(true)}
                error={genError}
              />
            )}

            {!VALENTINE_ONLY_MODE && view === "family" && (
              <FamilyWizard
                data={familyData}
                step={familyStep}
                onStepChange={(s) => {
                  setFamilyStep(s);
                  if (typeof window !== "undefined") {
                    window.scrollTo({ top: 0, behavior: "instant" });
                  }
                }}
                onChange={(patch) =>
                  setFamilyData((prev) => ({ ...prev, ...patch }))
                }
                onResetDraft={handleResetFamilyDraft}
                onGenerate={handleGenerateFamily}
                aiConnected={aiConnected}
                onOpenSettings={() => setSettingsOpen(true)}
                error={genError}
              />
            )}

            {view === "valentine" && (
              <ValentineWizard
                data={valentineData}
                step={valentineStep}
                onStepChange={(s) => {
                  setValentineStep(s);
                  if (typeof window !== "undefined") {
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }
                }}
                onChange={(patch) =>
                  setValentineData((prev) => ({ ...prev, ...patch }))
                }
                onResetDraft={handleResetValentineDraft}
                onGenerate={handleGenerateValentine}
                onReadSample={() => openBookInReader(SAMPLE_VALENTINE_BOOK)}
                onOpenBookshelf={() => navigateTo("bookshelf")}
                savedCount={valentineSavedCount}
                aiConnected={aiConnected}
                onOpenSettings={() => setSettingsOpen(true)}
                onOpenThemes={() => setThemeOpen(true)}
                error={genError}
              />
            )}

            {!VALENTINE_ONLY_MODE && view === "dreamers" && (
              <DreamersStudio
                aiConnected={aiConnected}
                customApiKey={customApiKey}
                onOpenSettings={() => setSettingsOpen(true)}
                onPortraitSaved={async (portrait) => {
                  await savePortraitToLibrary(portrait);
                  setSavedPortraits((prev) => [portrait, ...prev]);
                }}
                onUsePortraitInBook={handleUsePortraitInBook}
              />
            )}

            {view === "reader" && activeBook && (
              <BookReader
                book={activeBook}
                onUpdateBook={handleUpdateBook}
                onRegenerateCoverArt={handleRegenerateCoverArt}
                onRegeneratePageArt={handleRegeneratePageArt}
                onBackToShelf={() => navigateTo("bookshelf")}
                aiConnected={aiConnected}
              />
            )}

            {view === "bookshelf" && (
              <BookshelfView
                books={savedBooks}
                portraits={savedPortraits}
                onOpenBook={openBookInReader}
                onOpenKeepsakeBook={(projectId) => {
                  setSelectedKeepsakeProjectId(projectId);
                  navigateTo("keepsake");
                }}
                onDeleteBook={handleDeleteBook}
                onDeletePortrait={handleDeletePortrait}
                onUsePortraitAsCover={handleUsePortraitInBook}
                onNavigate={navigateTo}
              />
            )}
          </>
        )}
      </main>

      {undoToast && (
        <div
          className="floating-toast no-print info"
          role="status"
          aria-live="polite"
        >
          <span>
            {undoToast.kind === "book"
              ? `Removed "${undoToast.item.title}"`
              : `Removed ${undoToast.item.themeName} portrait`}
          </span>
          <button
            type="button"
            className="toast-action-btn"
            onClick={handleUndoDelete}
          >
            <RotateCcw size={13} /> Undo
          </button>
        </div>
      )}

      {!isFullScreenGuided && (
        <footer className="site-footer no-print">
          <div className="container footer-inner">
            <span>
              <strong>BookMagic</strong> —{" "}
              {VALENTINE_ONLY_MODE
                ? "Six True Things • Customizable Keepsake Hardcovers"
                : "Personalized AI Storybooks & Family Keepsakes"}
            </span>
            <span>
              {`Powered by ${PRIMARY_STORY_MODEL} & ${PRIMARY_IMAGE_MODEL}`}
            </span>
          </div>
        </footer>
      )}

      {(view !== "keepsake" || themeOpen) && (
        <ThemePlayground
          isOpen={themeOpen}
          onOpen={() => setThemeOpen(true)}
          onClose={() => setThemeOpen(false)}
          activePresetId={themePresetId}
          colors={themeColors}
          onSelectPreset={handleSelectThemePreset}
          onChangeColors={handleChangeThemeColors}
          onReset={handleResetTheme}
          hasActiveBook={Boolean(activeBook)}
          onApplyAccentToBook={(accentHex) => {
            if (!activeBook) return;
            handleUpdateBook({
              ...activeBook,
              publishSettings: {
                ...(activeBook.publishSettings || {}),
                accentColorHex: accentHex,
              },
            });
          }}
        />
      )}

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        hasServerKey={hasServerKey}
        customApiKey={customApiKey}
        onSaveCustomKey={handleSaveCustomKey}
      />
    </div>
  );
};
