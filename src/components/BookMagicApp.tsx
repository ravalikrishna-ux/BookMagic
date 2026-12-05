"use client";

import React, { useCallback, useEffect, useState } from "react";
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
  deleteBookFromLibrary,
  deletePortraitFromLibrary,
  loadSavedBooks,
  loadSavedPortraits,
  saveBookToLibrary,
  savePortraitToLibrary,
} from "@/lib/storage";
import {
  AdventureFormData,
  BookPage,
  FamilyFormData,
  SavedPortrait,
  Storybook,
  StudioView,
} from "@/lib/types";
import { AdventureWizard } from "./AdventureWizard";
import { BookReader } from "./BookReader";
import { BookshelfView } from "./BookshelfView";
import { DreamersStudio } from "./DreamersStudio";
import { FamilyWizard } from "./FamilyWizard";
import { GeneratingOverlay } from "./GeneratingOverlay";
import { Header } from "./Header";
import { LandingView } from "./LandingView";
import { SettingsModal } from "./SettingsModal";

const FALLBACK_PAGE_ART = [
  "/images/cover-adventure.jpg",
  "/images/scene-kitchen.jpg",
  "/images/scene-space.jpg",
  "/images/scene-family.jpg",
  "/images/scene-bedtime.jpg",
  "/images/scene-dreamer.jpg",
];

export const BookMagicApp: React.FC = () => {
  const [view, setView] = useState<StudioView>("landing");
  const [adventureData, setAdventureData] = useState<AdventureFormData>(
    DEFAULT_ADVENTURE_DATA
  );
  const [familyData, setFamilyData] =
    useState<FamilyFormData>(DEFAULT_FAMILY_DATA);

  const [savedBooks, setSavedBooks] = useState<Storybook[]>([]);
  const [savedPortraits, setSavedPortraits] = useState<SavedPortrait[]>([]);
  const [activeBook, setActiveBook] = useState<Storybook | null>(
    SAMPLE_BOOKS[0]
  );

  const [hasServerKey, setHasServerKey] = useState(false);
  const [customApiKey, setCustomApiKey] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [genTitle, setGenTitle] = useState("Binding your storybook...");
  const [genDetail, setGenDetail] = useState("");
  const [genProgress, setGenProgress] = useState(12);
  const [genError, setGenError] = useState<string | null>(null);

  const aiConnected = hasServerKey || Boolean(customApiKey);

  useEffect(() => {
    Promise.resolve().then(() => {
      const storedKey =
        typeof window !== "undefined"
          ? window.sessionStorage.getItem("bookmagic_gemini_key") || ""
          : "";
      if (storedKey) setCustomApiKey(storedKey);
    });

    fetch("/api/health")
      .then((res) => res.json())
      .then((info) => {
        if (typeof info?.hasServerKey === "boolean") {
          setHasServerKey(info.hasServerKey);
        }
      })
      .catch(() => {});

    loadSavedBooks().then(setSavedBooks);
    loadSavedPortraits().then(setSavedPortraits);
  }, []);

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

  const persistAndOpenBook = useCallback(async (book: Storybook) => {
    await saveBookToLibrary(book);
    setSavedBooks((prev) => [book, ...prev.filter((b) => b.id !== book.id)]);
    setActiveBook(book);
    setView("reader");
  }, []);

  const requestIllustration = useCallback(
    async (
      prompt: string,
      mode: "cover" | "page",
      artStyle: Storybook["artStyle"],
      photo: { base64: string; mimeType: string } | null | undefined,
      fallbackIndex: number
    ): Promise<string> => {
      try {
        const res = await fetch("/api/generate-image", {
          method: "POST",
          headers: apiHeaders(),
          body: JSON.stringify({
            prompt,
            mode,
            artStyle,
            photo: photo
              ? { base64: photo.base64, mimeType: photo.mimeType }
              : null,
          }),
        });
        const json = await res.json();
        if (res.ok && json.imageUrl) {
          return json.imageUrl as string;
        }
      } catch {
        // Fallback to cohesive local art if an individual image call fails
      }
      return FALLBACK_PAGE_ART[fallbackIndex % FALLBACK_PAGE_ART.length];
    },
    [apiHeaders]
  );

  const handleGenerateAdventure = async (useLiveAi: boolean) => {
    setGenError(null);
    setIsGenerating(true);
    setGenTitle(`Creating ${adventureData.childName || "Your"}'s Book`);
    setGenDetail("Writing personalized story pages...");
    setGenProgress(15);

    try {
      if (!useLiveAi) {
        await new Promise((r) => setTimeout(r, 650));
        setGenProgress(75);
        const previewBook = buildPreviewAdventureBook(adventureData);
        await new Promise((r) => setTimeout(r, 350));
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
        text: string;
        imagePrompt: string;
      }> = storyJson.pages || [];

      const totalArt = rawPages.length + 1;
      let doneArt = 0;

      setGenDetail("Painting the illustrated book cover...");
      setGenProgress(30);

      const coverImageUrl = await requestIllustration(
        storyJson.coverPrompt || `${adventureData.childName} storybook cover`,
        "cover",
        adventureData.artStyle,
        adventureData.photo,
        0
      );
      doneArt += 1;
      setGenProgress(30 + Math.round((doneArt / totalArt) * 65));

      const illustratedPages: BookPage[] = [];
      for (let i = 0; i < rawPages.length; i++) {
        const p = rawPages[i];
        setGenDetail(
          `Illustrating page ${i + 1} of ${rawPages.length}...`
        );
        const imageUrl = await requestIllustration(
          p.imagePrompt,
          "page",
          adventureData.artStyle,
          adventureData.photo,
          i + 1
        );
        illustratedPages.push({
          pageNumber: p.pageNumber || i + 1,
          text: p.text,
          imagePrompt: p.imagePrompt,
          imageUrl,
        });
        doneArt += 1;
        setGenProgress(30 + Math.round((doneArt / totalArt) * 65));
      }

      const finalBook: Storybook = {
        id: `book-${Date.now()}`,
        kind: "adventure",
        title: storyJson.title || `${adventureData.childName}'s Adventure`,
        subtitle:
          storyJson.subtitle ||
          `A ${adventureData.occasion} Storybook for ${adventureData.childName}`,
        dedication: adventureData.dedication,
        coverImageUrl,
        coverPrompt: storyJson.coverPrompt || "",
        artStyle: adventureData.artStyle,
        createdAt: new Date().toISOString(),
        mode: "gemini",
        meta: {
          heroName: adventureData.childName,
          themeLabel: adventureData.theme,
          occasionOrTone: adventureData.occasion,
        },
        referencePhoto: adventureData.photo,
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
    setGenError(null);
    setIsGenerating(true);
    setGenTitle("Writing The Story of Us");
    setGenDetail("Weaving your family memories together...");
    setGenProgress(15);

    try {
      if (!useLiveAi) {
        await new Promise((r) => setTimeout(r, 650));
        setGenProgress(75);
        const previewBook = buildPreviewFamilyBook(familyData);
        await new Promise((r) => setTimeout(r, 350));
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
        text: string;
        imagePrompt: string;
      }> = storyJson.pages || [];

      const totalArt = rawPages.length + 1;
      let doneArt = 0;

      setGenDetail("Painting your family storybook cover...");
      setGenProgress(30);

      const coverImageUrl = await requestIllustration(
        storyJson.coverPrompt || "Warm family storybook cover",
        "cover",
        familyData.artStyle,
        familyData.photo,
        3
      );
      doneArt += 1;
      setGenProgress(30 + Math.round((doneArt / totalArt) * 65));

      const illustratedPages: BookPage[] = [];
      for (let i = 0; i < rawPages.length; i++) {
        const p = rawPages[i];
        setGenDetail(
          `Illustrating chapter ${i + 1} of ${rawPages.length}...`
        );
        const imageUrl = await requestIllustration(
          p.imagePrompt,
          "page",
          familyData.artStyle,
          familyData.photo,
          i
        );
        illustratedPages.push({
          pageNumber: p.pageNumber || i + 1,
          text: p.text,
          imagePrompt: p.imagePrompt,
          imageUrl,
        });
        doneArt += 1;
        setGenProgress(30 + Math.round((doneArt / totalArt) * 65));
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
        coverImageUrl,
        coverPrompt: storyJson.coverPrompt || "",
        artStyle: familyData.artStyle,
        createdAt: new Date().toISOString(),
        mode: "gemini",
        meta: {
          heroName: kidNames || "Our Family",
          themeLabel: "The Story of Us",
          occasionOrTone: familyData.tone,
        },
        referencePhoto: familyData.photo,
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

  const handleUpdateBook = async (updated: Storybook) => {
    setActiveBook(updated);
    const isSample = SAMPLE_BOOKS.some((s) => s.id === updated.id);
    if (!isSample) {
      await saveBookToLibrary(updated);
      setSavedBooks((prev) =>
        prev.map((b) => (b.id === updated.id ? updated : b))
      );
    }
  };

  const handleRegeneratePageArt = async (pageNumber: number) => {
    if (!activeBook) return;
    const target = activeBook.pages.find((p) => p.pageNumber === pageNumber);
    if (!target) return;

    const markBusy = (busy: boolean, newUrl?: string) => {
      setActiveBook((prev) => {
        if (!prev) return prev;
        const next: Storybook = {
          ...prev,
          pages: prev.pages.map((p) =>
            p.pageNumber === pageNumber
              ? {
                  ...p,
                  isGeneratingImage: busy,
                  imageUrl: newUrl || p.imageUrl,
                }
              : p
          ),
        };
        if (!busy && newUrl && !SAMPLE_BOOKS.some((s) => s.id === next.id)) {
          saveBookToLibrary(next);
          setSavedBooks((list) =>
            list.map((b) => (b.id === next.id ? next : b))
          );
        }
        return next;
      });
    };

    markBusy(true);
    const newUrl = await requestIllustration(
      target.imagePrompt || target.text,
      "page",
      activeBook.artStyle,
      activeBook.referencePhoto,
      pageNumber
    );
    markBusy(false, newUrl);
  };

  const handleUsePortraitInBook = (dataUrl: string) => {
    const base64 = dataUrl.includes("base64,") ? dataUrl.split("base64,")[1] : "";
    if (base64) {
      setAdventureData((prev) => ({
        ...prev,
        photo: { base64, mimeType: "image/png", dataUrl },
      }));
    }
    setView("adventure");
  };

  const handleDeleteBook = async (id: string) => {
    await deleteBookFromLibrary(id);
    setSavedBooks((prev) => prev.filter((b) => b.id !== id));
  };

  const handleDeletePortrait = async (id: string) => {
    await deletePortraitFromLibrary(id);
    setSavedPortraits((prev) => prev.filter((p) => p.id !== id));
  };

  return (
    <div className="app-shell">
      <Header
        activeView={view}
        onNavigate={(nextView) => {
          setGenError(null);
          setView(nextView);
        }}
        savedCount={savedBooks.length + savedPortraits.length}
        aiConnected={aiConnected}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="main-content">
        {isGenerating ? (
          <GeneratingOverlay
            title={genTitle}
            statusDetail={genDetail}
            progressPercent={genProgress}
          />
        ) : (
          <>
            {view === "landing" && (
              <LandingView
                onNavigate={(v) => {
                  setGenError(null);
                  setView(v);
                }}
                onOpenBook={(book) => {
                  setActiveBook(book);
                  setView("reader");
                }}
              />
            )}

            {view === "adventure" && (
              <AdventureWizard
                data={adventureData}
                onChange={(patch) =>
                  setAdventureData((prev) => ({ ...prev, ...patch }))
                }
                onGenerate={handleGenerateAdventure}
                aiConnected={aiConnected}
                onOpenSettings={() => setSettingsOpen(true)}
                error={genError}
              />
            )}

            {view === "family" && (
              <FamilyWizard
                data={familyData}
                onChange={(patch) =>
                  setFamilyData((prev) => ({ ...prev, ...patch }))
                }
                onGenerate={handleGenerateFamily}
                aiConnected={aiConnected}
                onOpenSettings={() => setSettingsOpen(true)}
                error={genError}
              />
            )}

            {view === "dreamers" && (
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
                onRegeneratePageArt={handleRegeneratePageArt}
                onBackToShelf={() => setView("bookshelf")}
                aiConnected={aiConnected}
              />
            )}

            {view === "bookshelf" && (
              <BookshelfView
                books={savedBooks}
                portraits={savedPortraits}
                onOpenBook={(book) => {
                  setActiveBook(book);
                  setView("reader");
                }}
                onDeleteBook={handleDeleteBook}
                onDeletePortrait={handleDeletePortrait}
                onUsePortraitAsCover={handleUsePortraitInBook}
                onNavigate={(v) => setView(v)}
              />
            )}
          </>
        )}
      </main>

      <footer className="site-footer no-print">
        <div className="container footer-inner">
          <span>
            <strong>BookMagic</strong> — Personalized AI Storybooks &amp; Family
            Keepsakes
          </span>
          <span>Powered by Gemini 2.5 Flash &amp; Gemini 2.5 Flash Image</span>
        </div>
      </footer>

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
