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
  CharacterFace,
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

interface IllustrationResult {
  imageUrl?: string;
  model?: string;
  error?: string;
}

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
        const json = await res.json();
        if (res.ok && json.imageUrl) {
          return {
            imageUrl: json.imageUrl as string,
            model: json.model as string | undefined,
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
    setGenError(null);
    setIsGenerating(true);
    setGenTitle(`Creating ${adventureData.childName || "Your"}'s Book`);
    setGenDetail("Writing personalized story pages with Gemini...");
    setGenProgress(15);

    try {
      if (!useLiveAi) {
        await new Promise((r) => setTimeout(r, 600));
        setGenProgress(75);
        const previewBook = buildPreviewAdventureBook(adventureData);
        await new Promise((r) => setTimeout(r, 300));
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
        `Illustrating the cover with ${adventureData.childName}'s face...`
      );
      setGenProgress(28);

      const coverResult = await requestIllustration({
        prompt:
          storyJson.coverPrompt || `${adventureData.childName} storybook cover`,
        mode: "cover",
        artStyle: adventureData.artStyle,
        heroName: adventureData.childName,
        faces,
      });
      if (coverResult.model) detectedImageModel = coverResult.model;

      const coverAnchor = extractInlinePhoto(coverResult.imageUrl);
      doneArt += 1;
      setGenProgress(28 + Math.round((doneArt / totalArt) * 68));

      // Generate pages in parallel batches of 2 so cover anchor + face likeness stay consistent and fast
      const illustratedPages: BookPage[] = [];
      for (let i = 0; i < rawPages.length; i += 2) {
        const batch = rawPages.slice(i, i + 2);
        const batchRange =
          batch.length > 1
            ? `pages ${i + 1}–${i + batch.length}`
            : `page ${i + 1}`;
        setGenDetail(
          `Illustrating ${batchRange} of ${rawPages.length} with ${adventureData.childName}'s face...`
        );

        const batchResults = await Promise.all(
          batch.map((p) =>
            requestIllustration({
              prompt: p.imagePrompt,
              mode: "page",
              artStyle: adventureData.artStyle,
              heroName: adventureData.childName,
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
            text: p.text,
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
        title: storyJson.title || `${adventureData.childName}'s Adventure`,
        subtitle:
          storyJson.subtitle ||
          `A ${adventureData.occasion} Storybook for ${adventureData.childName}`,
        dedication: adventureData.dedication,
        coverImageUrl: coverResult.imageUrl || "",
        coverImageError: coverResult.error,
        coverPrompt: storyJson.coverPrompt || "",
        artStyle: adventureData.artStyle,
        createdAt: new Date().toISOString(),
        mode: "gemini",
        imageModel: detectedImageModel,
        meta: {
          heroName: adventureData.childName,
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
    setGenError(null);
    setIsGenerating(true);
    setGenTitle("Writing The Story of Us");
    setGenDetail("Weaving your family memories together...");
    setGenProgress(15);

    try {
      if (!useLiveAi) {
        await new Promise((r) => setTimeout(r, 600));
        setGenProgress(75);
        const previewBook = buildPreviewFamilyBook(familyData);
        await new Promise((r) => setTimeout(r, 300));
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
            text: p.text,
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

  const handleRegenerateCoverArt = async () => {
    if (!activeBook) return;
    setActiveBook((prev) =>
      prev ? { ...prev, isRegeneratingCover: true, coverImageError: undefined } : prev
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
      if (res.imageUrl && !SAMPLE_BOOKS.some((s) => s.id === next.id)) {
        saveBookToLibrary(next);
        setSavedBooks((list) => list.map((b) => (b.id === next.id ? next : b)));
      }
      return next;
    });
  };

  const handleRegeneratePageArt = async (pageNumber: number) => {
    if (!activeBook) return;
    const target = activeBook.pages.find((p) => p.pageNumber === pageNumber);
    if (!target) return;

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

    const coverAnchor = extractInlinePhoto(activeBook.coverImageUrl);
    const res = await requestIllustration({
      prompt: target.imagePrompt || target.text,
      mode: "page",
      artStyle: activeBook.artStyle,
      heroName: activeBook.meta.heroName,
      faces: getBookFaces(activeBook),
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
      if (res.imageUrl && !SAMPLE_BOOKS.some((s) => s.id === next.id)) {
        saveBookToLibrary(next);
        setSavedBooks((list) => list.map((b) => (b.id === next.id ? next : b)));
      }
      return next;
    });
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
                onRegenerateCoverArt={handleRegenerateCoverArt}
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
          <span>Powered by Gemini 3.5 Flash-Lite &amp; Nano Banana 2.1</span>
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
