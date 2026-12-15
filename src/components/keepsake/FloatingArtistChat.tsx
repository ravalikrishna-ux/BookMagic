"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  ImagePlus,
  Loader2,
  Mail,
  PenLine,
  RotateCcw,
  Send,
  Settings,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import {
  ARTIST_AVATAR_SRC,
  ARTIST_NAME,
  ARTIST_PREVIEW_QUICK_CHIPS,
  ARTIST_ROLE,
  getStepWhisper,
} from "@/lib/artistPersona";
import {
  getAssetBase64ForAi,
  loadRememberedEmail,
  saveRememberedEmail,
} from "@/lib/keepsakeStorage";
import {
  ActInput,
  BookEditorAction,
  BookPageSpec,
  CastMetadata,
  GeneratedStoryArc,
  IllustrationThemeId,
  InterviewChatMessage,
  InterviewExtractedProfile,
  KeepsakeProject,
  LocalMediaAsset,
  OccasionId,
  StoryInterviewState,
  countGeneratedIllustrations,
  createInitialInterviewState,
  ensureProjectSession,
  getIllustrationTheme,
  getOccasionSpec,
  isValidEmail,
} from "@/lib/keepsakeTypes";
import {
  runLocalBookEditorFallback,
  runLocalInterviewFallback,
} from "@/lib/localInterviewFallback";
import type { BookEditorContext } from "@/lib/serverStoryChat";
import type { SlotEditOptions } from "./SpreadPreviewStep";

export interface FloatingArtistSpreadContext {
  spreadIdx: number;
  label: string;
  isCoverSpread: boolean;
  visiblePages: BookPageSpec[];
}

export interface FloatingArtistChatProps {
  isOpen: boolean;
  onOpen: () => void;
  onMinimize: () => void;
  project: KeepsakeProject;
  mediaMeta: Record<string, LocalMediaAsset>;
  previewUrls: Record<string, string>;
  aiConnected: boolean;
  customApiKey?: string;
  isAsyncRunning: boolean;
  isBuildingArc: boolean;
  activeSpread?: FloatingArtistSpreadContext | null;
  onOpenSettings: () => void;
  onConfirmSessionEmail: (
    email: string,
    emailed: boolean,
    savedAt: string
  ) => void;
  onNavigateToStep: (
    step: KeepsakeProject["currentStep"],
    creationMode?: "chat" | "form"
  ) => void;
  onUpdateInterview: (
    updater: (prev: StoryInterviewState) => StoryInterviewState,
    castAndOccasionSync?: {
      occasion?: OccasionId;
      castPatch?: Partial<CastMetadata>;
    }
  ) => void;
  onAddMemoryPhotos: (files: FileList) => Promise<void>;
  onBuildStoryArc: () => Promise<void> | void;
  onIllustrateFromOutline: (arc: GeneratedStoryArc) => void;
  onEditCover: (options?: SlotEditOptions) => Promise<void>;
  onEditSlot: (
    pageNumber: number,
    slotId: string,
    options?: SlotEditOptions
  ) => Promise<void>;
  onApplyVisualDirectiveGlobally: (
    directive: string,
    reillustrateNow: boolean
  ) => void;
  onUpdatePage: (pageNumber: number, patch: Partial<BookPageSpec>) => void;
  onApplyActEdit: (
    actNumber: 1 | 2 | 3 | 4 | 5,
    patch: Partial<ActInput>
  ) => void;
  onUpdateCast: (patch: Partial<CastMetadata>) => void;
  onReillustrateWithTheme: (themeId: IllustrationThemeId) => void;
}

interface PendingBulkDirective {
  messageId: string;
  directive: string;
  editInstruction: string;
}

function createMessageId(prefix: string): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${performance.now().toFixed(3).replace(".", "")}`;
}

function dedupeStrings(items: (string | undefined | null)[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const clean = typeof item === "string" ? item.trim() : "";
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}

function buildCastPatchFromProfile(
  profile: InterviewExtractedProfile,
  currentCast: CastMetadata
): Partial<CastMetadata> {
  const directives = dedupeStrings([
    ...(currentCast.visualDirectives || []),
    ...(profile.visualDirectives || []),
  ]);
  return {
    ...(profile.occasionLabel ? { occasionLabel: profile.occasionLabel } : {}),
    ...(profile.recipientName ? { recipientName: profile.recipientName } : {}),
    ...(profile.recipientRole ? { recipientRole: profile.recipientRole } : {}),
    ...(profile.creatorName ? { creatorName: profile.creatorName } : {}),
    ...(profile.childName ? { childName: profile.childName } : {}),
    ...(profile.childAgeOnTrip
      ? { childAgeOnTrip: profile.childAgeOnTrip }
      : {}),
    ...(profile.tripDestination
      ? { tripDestination: profile.tripDestination }
      : {}),
    ...(profile.tripDates ? { tripDates: profile.tripDates } : {}),
    ...(profile.travelBuddy ? { travelBuddy: profile.travelBuddy } : {}),
    ...(profile.suggestedTitle ? { bookTitle: profile.suggestedTitle } : {}),
    ...(profile.suggestedSubtitle ? { subtitle: profile.suggestedSubtitle } : {}),
    ...(profile.illustrationThemeId
      ? { illustrationThemeId: profile.illustrationThemeId }
      : {}),
    ...(profile.voiceStyle ? { voiceStyle: profile.voiceStyle } : {}),
    visualDirectives: directives,
  };
}

function getStepScreenLabel(
  step: number,
  creationMode?: "chat" | "form",
  spreadLabel?: string
): string {
  if (step === 1) return "Home — Choosing an edition";
  if (step === 2) {
    return creationMode === "form"
      ? "Quick Personalization Form"
      : "Story Blueprint Canvas";
  }
  if (step === 3) return "Chapter Photos & Notes";
  if (step === 4) return "Illustrating Book Progress";
  if (step === 5) {
    return spreadLabel
      ? `Spread Preview (${spreadLabel})`
      : "Spread Preview";
  }
  return "Download & Print Export";
}

export const FloatingArtistChat: React.FC<FloatingArtistChatProps> = ({
  isOpen,
  onOpen,
  onMinimize,
  project,
  mediaMeta,
  previewUrls,
  aiConnected,
  customApiKey,
  isAsyncRunning,
  isBuildingArc,
  activeSpread,
  onOpenSettings,
  onConfirmSessionEmail,
  onNavigateToStep,
  onUpdateInterview,
  onAddMemoryPhotos,
  onBuildStoryArc,
  onIllustrateFromOutline,
  onEditCover,
  onEditSlot,
  onApplyVisualDirectiveGlobally,
  onUpdatePage,
  onApplyActEdit,
  onUpdateCast,
  onReillustrateWithTheme,
}) => {
  const [inputText, setInputText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [executingLabel, setExecutingLabel] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingAssetIds, setPendingAssetIds] = useState<string[]>([]);
  const [pendingBulk, setPendingBulk] = useState<PendingBulkDirective | null>(
    null
  );
  const [dismissedWhispers, setDismissedWhispers] = useState<
    Record<string, boolean>
  >({});
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [isDraggingPhoto, setIsDraggingPhoto] = useState(false);
  const [undoableIds, setUndoableIds] = useState<Record<string, boolean>>({});
  const [undoneIds, setUndoneIds] = useState<Record<string, boolean>>({});
  const [readyGlow, setReadyGlow] = useState(false);
  const [gateEmail, setGateEmail] = useState(
    () => project.session?.email || ""
  );
  const [gateEmailError, setGateEmailError] = useState<string | null>(null);
  const [gateSubmitting, setGateSubmitting] = useState(false);

  const hasConfirmedEmail = isValidEmail(project.session?.email);

  const undoHandlersRef = useRef<Record<string, () => void>>({});
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const gateInputRef = useRef<HTMLInputElement | null>(null);
  const knownPhotoIdsRef = useRef<Set<string>>(
    new Set((project.memoryPhotos || []).map((m) => m.assetId))
  );
  const attachNextNewPhotosRef = useRef(false);

  useEffect(() => {
    let active = true;
    const target = project.session?.email?.trim() || loadRememberedEmail();
    if (!target) return;
    const timer = window.setTimeout(() => {
      if (active) {
        setGateEmail((curr) => (curr.trim() ? curr : target));
      }
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [project.session?.email]);

  const isHomeStorefront = project.currentStep === 1 && !project.interview;
  const interview = useMemo(
    () =>
      project.interview ||
      createInitialInterviewState(
        project.currentStep === 1 ? null : project.occasion,
        project.currentStep === 1 ? undefined : project.cast
      ),
    [project.interview, project.currentStep, project.occasion, project.cast]
  );

  const messages = interview.messages;
  const memoryPhotos = useMemo(
    () => project.memoryPhotos || [],
    [project.memoryPhotos]
  );
  const visualDirectives = project.cast.visualDirectives || [];
  const artTheme = getIllustrationTheme(project.cast.illustrationThemeId);
  const occasionSpec = getOccasionSpec(
    interview.extractedProfile.occasion || project.occasion
  );

  const isPreviewStep = project.currentStep === 5;
  const currentSpreadLabel = activeSpread?.label || "Cover";
  const isCoverSpread = activeSpread ? activeSpread.isCoverSpread : true;
  const visiblePages = useMemo(
    () => activeSpread?.visiblePages || [],
    [activeSpread]
  );

  const combinedDirectives = useMemo(
    () =>
      dedupeStrings([
        ...(project.cast.visualDirectives || []),
        ...(interview.extractedProfile.visualDirectives || []),
      ]),
    [project.cast.visualDirectives, interview.extractedProfile.visualDirectives]
  );

  const userTurns = messages.filter((m) => m.role === "user").length;
  const hasUserSpoken = userTurns > 0;
  const hasCastDetails = Boolean(
    project.cast.recipientName.trim() ||
      project.cast.childName.trim() ||
      project.cast.creatorName.trim() ||
      interview.extractedProfile.recipientName?.trim() ||
      interview.extractedProfile.childName?.trim() ||
      interview.extractedProfile.creatorName?.trim() ||
      interview.extractedProfile.travelBuddy?.trim()
  );
  const canBuildArc = Boolean(
    interview.readyToBuildArc ||
      (interview.extractedProfile.keyMemories &&
        interview.extractedProfile.keyMemories.length > 0) ||
      (hasCastDetails && userTurns >= 2) ||
      memoryPhotos.length > 0
  );

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 96)}px`;
  }, [inputText, isOpen]);

  const focusComposer = () => {
    inputRef.current?.focus();
  };

  const whisperText = useMemo(
    () =>
      getStepWhisper(project.currentStep, {
        creationMode: project.creationMode,
        spreadLabel: currentSpreadLabel,
        isAsyncRunning,
        hasOutline: Boolean(interview.storyArc),
      }),
    [
      project.currentStep,
      project.creationMode,
      currentSpreadLabel,
      isAsyncRunning,
      interview.storyArc,
    ]
  );

  const whisperKey = `${project.currentStep}:${project.creationMode || "chat"}`;
  const showWhisper =
    !isOpen && Boolean(whisperText) && !dismissedWhispers[whisperKey];

  const isWorking = isSending || isBuildingArc || isAsyncRunning || Boolean(executingLabel);

  useEffect(() => {
    const currentIds = memoryPhotos.map((m) => m.assetId);
    const added = currentIds.filter((id) => !knownPhotoIdsRef.current.has(id));
    knownPhotoIdsRef.current = new Set(currentIds);

    if (added.length > 0 && attachNextNewPhotosRef.current) {
      attachNextNewPhotosRef.current = false;
      setPendingAssetIds((prev) => Array.from(new Set([...prev, ...added])));
    }
  }, [memoryPhotos]);

  useEffect(() => {
    if (isOpen && (messages.length > 1 || Boolean(executingLabel))) {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [isOpen, messages.length, executingLabel]);

  useEffect(() => {
    if (!interview.storyArc) return;
    const tOn = setTimeout(() => setReadyGlow(true), 0);
    const tOff = setTimeout(() => setReadyGlow(false), 2600);
    return () => {
      clearTimeout(tOn);
      clearTimeout(tOff);
    };
  }, [interview.storyArc]);

  const registerUndo = (messageId: string, fn: () => void) => {
    undoHandlersRef.current[messageId] = fn;
    setUndoableIds((prev) => ({ ...prev, [messageId]: true }));
  };

  const handleUndo = (messageId: string) => {
    const fn = undoHandlersRef.current[messageId];
    if (!fn || undoneIds[messageId]) return;
    fn();
    setUndoneIds((prev) => ({ ...prev, [messageId]: true }));
  };

  const handleUploadFromChat = async (files: FileList | null) => {
    if (!hasConfirmedEmail || !files || files.length === 0) return;
    attachNextNewPhotosRef.current = true;
    await onAddMemoryPhotos(files);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDropPhotos = async (e: React.DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingPhoto(false);
    if (!hasConfirmedEmail) {
      if (!isOpen) onOpen();
      return;
    }
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await handleUploadFromChat(e.dataTransfer.files);
      if (!isOpen) onOpen();
    }
  };

  const handleGateEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = gateEmail.trim();
    if (!isValidEmail(clean)) {
      setGateEmailError("Please enter a valid email address to continue.");
      gateInputRef.current?.focus();
      return;
    }

    setGateSubmitting(true);
    setGateEmailError(null);

    const normalized = ensureProjectSession(project);
    const session = normalized.session!;
    const progressDone =
      session.generationProgress?.done ?? countGeneratedIllustrations(project);
    const progressTotal = session.generationProgress?.total ?? 12;

    let resumeUrl = "";
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("session", session.sessionCode);
      if (session.asyncJob?.jobId && session.asyncJob?.accessToken) {
        url.searchParams.set("job", session.asyncJob.jobId);
        url.searchParams.set("t", session.asyncJob.accessToken);
      }
      url.hash = "";
      resumeUrl = url.toString();
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8_000);

    try {
      const res = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          sessionCode: session.sessionCode,
          projectId: project.id,
          email: clean,
          bookTitle: project.cast.bookTitle,
          occasion: project.occasion,
          currentStep: project.currentStep,
          progressDone,
          progressTotal,
          resumeUrl,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 400) {
          setGateEmailError(
            data?.error || "Please enter a valid email address to continue."
          );
          gateInputRef.current?.focus();
          return;
        }
        const savedAt = new Date().toISOString();
        saveRememberedEmail(clean);
        onConfirmSessionEmail(clean, false, savedAt);
        return;
      }

      const savedAt = data.savedAt || new Date().toISOString();
      const emailed = Boolean(data.emailed);
      saveRememberedEmail(clean);
      onConfirmSessionEmail(clean, emailed, savedAt);
    } catch {
      const savedAt = new Date().toISOString();
      saveRememberedEmail(clean);
      onConfirmSessionEmail(clean, false, savedAt);
    } finally {
      window.clearTimeout(timer);
      setGateSubmitting(false);
    }
  };

  const buildBookContext = (): BookEditorContext => ({
    bookTitle: project.cast.bookTitle,
    subtitle: project.cast.subtitle,
    illustrationThemeId: project.cast.illustrationThemeId,
    voiceStyle: project.cast.voiceStyle,
    recipientName: project.cast.recipientName,
    creatorName: project.cast.creatorName,
    childName: project.cast.childName,
    visualDirectives,
    currentSpreadLabel,
    isCoverSpread,
    hasCoverImage: Boolean(project.coverAssetId),
    visiblePages: visiblePages.map((p) => ({
      pageNumber: p.pageNumber,
      template: p.template,
      kicker: p.kicker,
      headline: p.headline,
      bodyText: p.bodyText,
      pullQuote: p.pullQuote,
      actNumber: p.actNumber,
      slots: p.photoSlots.map((s) => ({
        slotId: s.slotId,
        label: s.placeholderLabel,
        hasImage: Boolean(
          s.assetId &&
            (previewUrls[s.assetId] || mediaMeta[s.assetId]?.remoteAssetUrl)
        ),
        actNumber: s.actNumber,
        scenePrompt: s.scenePrompt,
      })),
    })),
    actsSummary: project.acts.map((a) => ({
      actNumber: a.actNumber,
      chapterTitle: a.chapterTitle,
      beat1Preview: a.polishedBeat1.slice(0, 120),
      beat2Preview: a.polishedBeat2.slice(0, 120),
    })),
  });

  const executeBookEditorAction = async (
    action: BookEditorAction,
    assistantMsgId: string
  ): Promise<string | null> => {
    if (action.type === "none") return null;

    if (action.type === "add_visual_directive") {
      const rule = action.visualDirectiveToSave || action.visualEditInstruction;
      if (rule) {
        onApplyVisualDirectiveGlobally(rule, false);
        return `Saved rule: "${rule}"`;
      }
      return null;
    }

    if (action.type === "edit_all_illustrations") {
      const directive =
        action.visualDirectiveToSave ||
        action.visualEditInstruction ||
        "Apply visual edit";
      onApplyVisualDirectiveGlobally(directive, false);
      setPendingBulk({
        messageId: assistantMsgId,
        directive,
        editInstruction: action.visualEditInstruction || directive,
      });
      return `Saved book-wide visual note`;
    }

    if (action.type === "edit_current_illustration") {
      const editInstruction =
        action.visualEditInstruction || action.visualDirectiveToSave;
      if (!editInstruction) return null;
      const saveRule = Boolean(action.visualDirectiveToSave);

      if (
        action.targetPageNumber === 0 ||
        action.targetSlotId === "cover" ||
        (isCoverSpread && action.targetPageNumber === undefined)
      ) {
        setExecutingLabel("Updating Front Cover artwork...");
        await onEditCover({
          editInstruction,
          saveAsGlobalDirective: saveRule,
        });
        return "Front Cover updated";
      }

      const targetPage =
        visiblePages.find((p) => p.pageNumber === action.targetPageNumber) ||
        visiblePages.find((p) => p.photoSlots.length > 0);
      const targetSlot =
        targetPage?.photoSlots.find((s) => s.slotId === action.targetSlotId) ||
        targetPage?.photoSlots[0];

      if (targetPage && targetSlot) {
        setExecutingLabel(`Updating Page ${targetPage.pageNumber}...`);
        await onEditSlot(targetPage.pageNumber, targetSlot.slotId, {
          editInstruction,
          saveAsGlobalDirective: saveRule,
        });
        return `Page ${targetPage.pageNumber} updated`;
      }
      return null;
    }

    if (action.type === "edit_page_text") {
      const targetPage =
        visiblePages.find((p) => p.pageNumber === action.targetPageNumber) ||
        visiblePages.find((p) => p.bodyText && p.photoSlots.length === 0) ||
        visiblePages[0];
      if (!targetPage || !action.storyEditInstruction) return null;

      const prevSnapshot: Partial<BookPageSpec> = {
        headline: targetPage.headline,
        bodyText: targetPage.bodyText,
        pullQuote: targetPage.pullQuote,
      };

      setExecutingLabel(`Refining Page ${targetPage.pageNumber} copy...`);
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (customApiKey?.trim()) {
        headers["x-gemini-api-key"] = customApiKey.trim();
      }
      const res = await fetch("/api/edit-story", {
        method: "POST",
        headers,
        body: JSON.stringify({
          scope: "page",
          instruction: action.storyEditInstruction,
          cast: project.cast,
          page: {
            pageNumber: targetPage.pageNumber,
            headline: targetPage.headline,
            bodyText: targetPage.bodyText,
            pullQuote: targetPage.pullQuote,
          },
          apiKey: customApiKey?.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || "Could not rewrite page text.");
      }
      onUpdatePage(targetPage.pageNumber, {
        ...(data.headline !== undefined ? { headline: data.headline } : {}),
        ...(data.bodyText !== undefined ? { bodyText: data.bodyText } : {}),
        ...(data.pullQuote !== undefined ? { pullQuote: data.pullQuote } : {}),
      });
      registerUndo(assistantMsgId, () =>
        onUpdatePage(targetPage.pageNumber, prevSnapshot)
      );
      return `Page ${targetPage.pageNumber} updated`;
    }

    if (action.type === "edit_story_arc") {
      const actNum = action.targetActNumber || visiblePages[0]?.actNumber || 1;
      const targetAct = project.acts[actNum - 1];
      if (!targetAct || !action.storyEditInstruction) return null;

      const prevActSnapshot: Partial<ActInput> = {
        chapterTitle: targetAct.chapterTitle,
        polishedBeat1: targetAct.polishedBeat1,
        polishedBeat2: targetAct.polishedBeat2,
        pullQuote: targetAct.pullQuote,
        heroScenePrompt: targetAct.heroScenePrompt,
        companionScenePrompt: targetAct.companionScenePrompt,
      };

      setExecutingLabel(`Revising Chapter ${actNum}...`);
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (customApiKey?.trim()) {
        headers["x-gemini-api-key"] = customApiKey.trim();
      }
      const res = await fetch("/api/edit-story", {
        method: "POST",
        headers,
        body: JSON.stringify({
          scope: "act",
          instruction: action.storyEditInstruction,
          cast: project.cast,
          act: {
            actNumber: targetAct.actNumber,
            chapterTitle: targetAct.chapterTitle,
            polishedBeat1: targetAct.polishedBeat1,
            polishedBeat2: targetAct.polishedBeat2,
            pullQuote: targetAct.pullQuote,
            heroScenePrompt: targetAct.heroScenePrompt,
            companionScenePrompt: targetAct.companionScenePrompt,
          },
          apiKey: customApiKey?.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || "Could not revise that chapter.");
      }
      onApplyActEdit(targetAct.actNumber, {
        ...(data.chapterTitle ? { chapterTitle: data.chapterTitle } : {}),
        ...(data.polishedBeat1 ? { polishedBeat1: data.polishedBeat1 } : {}),
        ...(data.polishedBeat2 ? { polishedBeat2: data.polishedBeat2 } : {}),
        ...(data.pullQuote ? { pullQuote: data.pullQuote } : {}),
        ...(data.heroScenePrompt
          ? { heroScenePrompt: data.heroScenePrompt }
          : {}),
        ...(data.companionScenePrompt
          ? { companionScenePrompt: data.companionScenePrompt }
          : {}),
      });
      registerUndo(assistantMsgId, () =>
        onApplyActEdit(targetAct.actNumber, prevActSnapshot)
      );
      return `Chapter ${actNum} updated`;
    }

    if (action.type === "update_cast" && action.castPatch) {
      const prevCastSnapshot: Partial<CastMetadata> = {
        bookTitle: project.cast.bookTitle,
        subtitle: project.cast.subtitle,
        dedicationNote: project.cast.dedicationNote,
        voiceStyle: project.cast.voiceStyle,
      };
      onUpdateCast(action.castPatch);
      registerUndo(assistantMsgId, () => onUpdateCast(prevCastSnapshot));
      return "Book details updated";
    }

    if (action.type === "switch_art_theme" && action.illustrationThemeId) {
      onReillustrateWithTheme(action.illustrationThemeId);
      return `Switched style to ${getIllustrationTheme(action.illustrationThemeId).name}`;
    }

    return null;
  };

  const handleSend = async (overrideText?: string) => {
    const clean = (overrideText !== undefined ? overrideText : inputText).trim();
    if ((!clean && pendingAssetIds.length === 0) || isSending) return;

    const low = clean.toLowerCase();
    if (low === "open settings") {
      if (overrideText === undefined) setInputText("");
      onOpenSettings();
      return;
    }

    const messageContent =
      clean || "Here are a few photos I'd love featured in our book.";
    const attached = [...pendingAssetIds];

    if (!isPreviewStep && (low === "create my story now" || low === "create my story")) {
      if (overrideText === undefined) setInputText("");
      setPendingAssetIds([]);
      await onBuildStoryArc();
      return;
    }

    const userMsg: InterviewChatMessage = {
      id: createMessageId("msg-u"),
      role: "user",
      content: messageContent,
      createdAt: new Date().toISOString(),
      attachedAssetIds: attached.length > 0 ? attached : undefined,
    };

    const nextHistory = [...messages, userMsg];
    onUpdateInterview((prev) => ({
      ...prev,
      messages: nextHistory,
    }));

    if (overrideText === undefined) setInputText("");
    setPendingAssetIds([]);
    setErrorMsg(null);
    setPendingBulk(null);
    setIsSending(true);

    try {
      if (isPreviewStep) {
        const bookContext = buildBookContext();

        if (!aiConnected) {
          await new Promise((r) => setTimeout(r, 200));
          const local = runLocalBookEditorFallback(
            messageContent,
            bookContext,
            visiblePages
          );
          const assistantId = createMessageId("ed-ai");
          let actionLabel: string | undefined;

          if (local.action.type === "edit_all_illustrations") {
            const directive =
              local.action.visualDirectiveToSave ||
              local.action.visualEditInstruction ||
              messageContent;
            onApplyVisualDirectiveGlobally(directive, false);
            setPendingBulk({
              messageId: assistantId,
              directive,
              editInstruction: directive,
            });
            actionLabel = `Saved visual note: "${directive}"`;
          } else if (local.action.type === "add_visual_directive") {
            const directive = local.action.visualDirectiveToSave || messageContent;
            onApplyVisualDirectiveGlobally(directive, false);
            actionLabel = `Saved visual note: "${directive}"`;
          }

          const assistantMsg: InterviewChatMessage = {
            id: assistantId,
            role: "assistant",
            content: local.reply,
            createdAt: new Date().toISOString(),
            quickReplies: local.quickReplies,
            actionLabel,
            model: "studio",
          };
          onUpdateInterview((prev) => ({
            ...prev,
            messages: [...nextHistory, assistantMsg],
          }));
          return;
        }

        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        if (customApiKey?.trim()) {
          headers["x-gemini-api-key"] = customApiKey.trim();
        }

        const res = await fetch("/api/story-chat", {
          method: "POST",
          headers,
          body: JSON.stringify({
            mode: "book_editor",
            userMessage: messageContent,
            history: messages.slice(-16).map((m) => ({
              role: m.role,
              content: m.content,
            })),
            bookContext,
            previousInteractionId: interview.editInteractionId || null,
            apiKey: customApiKey?.trim() || undefined,
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(
            data?.error || `Maren couldn't reply right now (HTTP ${res.status}).`
          );
        }

        const assistantId = createMessageId("ed-ai");
        const action: BookEditorAction = data.action || { type: "none" };
        const baseMsg: InterviewChatMessage = {
          id: assistantId,
          role: "assistant",
          content:
            data.reply || "Done — let me update that right on your spread.",
          createdAt: new Date().toISOString(),
          quickReplies: Array.isArray(data.quickReplies) ? data.quickReplies : [],
          model: data.model,
        };

        const withReply = [...nextHistory, baseMsg];
        onUpdateInterview((prev) => ({
          ...prev,
          messages: withReply,
          editInteractionId: data.interactionId || prev.editInteractionId,
        }));

        const actionLabel = await executeBookEditorAction(action, assistantId);
        if (actionLabel) {
          onUpdateInterview((prev) => ({
            ...prev,
            messages: withReply.map((m) =>
              m.id === assistantId ? { ...m, actionLabel } : m
            ),
          }));
          setReadyGlow(true);
          setTimeout(() => setReadyGlow(false), 2400);
        }
        return;
      }

      // Interview / Studio Guidance mode across Steps 1, 2, 3, 4, 6
      if (!aiConnected) {
        await new Promise((r) => setTimeout(r, 200));
        const userTurns = nextHistory.filter((m) => m.role === "user").length;
        const local = runLocalInterviewFallback(
          messageContent,
          {
            ...interview.extractedProfile,
            occasion: interview.extractedProfile.occasion || project.occasion,
            visualDirectives: combinedDirectives,
          },
          userTurns,
          memoryPhotos.length
        );
        const assistantMsg: InterviewChatMessage = {
          id: createMessageId("msg-ai"),
          role: "assistant",
          content: local.reply,
          createdAt: new Date().toISOString(),
          quickReplies: local.quickReplies,
          model: local.model,
        };
        const castPatch = buildCastPatchFromProfile(
          local.extractedProfile,
          project.cast
        );
        onUpdateInterview(
          (prev) => ({
            ...prev,
            messages: [...nextHistory, assistantMsg],
            stage: local.stage,
            progressPercent: local.progressPercent,
            readyToBuildArc: local.readyToBuildArc,
            extractedProfile: local.extractedProfile,
          }),
          {
            occasion: local.extractedProfile.occasion,
            castPatch,
          }
        );
        return;
      }

      const inlineImages = (
        await Promise.all(
          attached.slice(0, 2).map(async (assetId) => {
            const b64 = await getAssetBase64ForAi(assetId, 384).catch(
              () => null
            );
            if (!b64) return null;
            return {
              base64: b64.base64,
              mimeType: b64.mimeType,
              label: mediaMeta[assetId]?.locationName || undefined,
            };
          })
        )
      ).filter((x): x is NonNullable<typeof x> => Boolean(x));

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (customApiKey?.trim()) {
        headers["x-gemini-api-key"] = customApiKey.trim();
      }

      const res = await fetch("/api/story-chat", {
        method: "POST",
        headers,
        body: JSON.stringify({
          mode: "interview",
          userMessage: messageContent,
          history: messages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
          currentProfile: {
            ...interview.extractedProfile,
            visualDirectives: combinedDirectives,
          },
          uploadedPhotoCount: memoryPhotos.length,
          attachedImages: inlineImages,
          previousInteractionId: interview.lastInteractionId || null,
          currentStep: project.currentStep,
          currentStepLabel: getStepScreenLabel(
            project.currentStep,
            project.creationMode,
            currentSpreadLabel
          ),
          apiKey: customApiKey?.trim() || undefined,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data?.error || `Maren couldn't reply right now (HTTP ${res.status}).`
        );
      }

      const assistantMsg: InterviewChatMessage = {
        id: createMessageId("msg-ai"),
        role: "assistant",
        content: data.reply,
        createdAt: new Date().toISOString(),
        quickReplies: Array.isArray(data.quickReplies) ? data.quickReplies : [],
        model: data.model,
      };

      const nextProfile: InterviewExtractedProfile =
        data.extractedProfile || interview.extractedProfile;
      const castPatch = buildCastPatchFromProfile(nextProfile, project.cast);

      onUpdateInterview(
        (prev) => ({
          ...prev,
          messages: [...nextHistory, assistantMsg],
          stage: data.stage || prev.stage,
          progressPercent:
            typeof data.progressPercent === "number"
              ? data.progressPercent
              : prev.progressPercent,
          readyToBuildArc: Boolean(data.readyToBuildArc),
          lastInteractionId: data.interactionId || prev.lastInteractionId,
          extractedProfile: nextProfile,
        }),
        {
          occasion: nextProfile.occasion,
          castPatch,
        }
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Could not reach Maren right now."
      );
    } finally {
      setIsSending(false);
      setExecutingLabel(null);
    }
  };

  const renderAvatar = (size: "sm" | "md" | "lg") => {
    const dim = size === "lg" ? 44 : size === "md" ? 38 : 26;
    return (
      <span
        className={`bm-artist-avatar-wrap is-${size} ${
          isWorking ? "is-working" : readyGlow ? "is-ready" : ""
        }`}
        style={{ width: dim, height: dim }}
      >
        {!avatarFailed ? (
          <img
            src={ARTIST_AVATAR_SRC}
            alt={ARTIST_NAME}
            className="bm-artist-avatar-img"
            onError={() => setAvatarFailed(true)}
          />
        ) : (
          <span className="bm-artist-avatar-fallback" aria-hidden="true">
            M
          </span>
        )}
      </span>
    );
  };

  const lastMessage = messages[messages.length - 1];
  const lastAssistantHasQuickReplies =
    lastMessage?.role === "assistant" &&
    Boolean(lastMessage.quickReplies && lastMessage.quickReplies.length > 0);
  const firstVisibleSlotPage = visiblePages.find(
    (p) => p.photoSlots.length > 0
  );

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => void handleUploadFromChat(e.target.files)}
      />

      {!isOpen && (
        <div
          id="floating-artist-dock"
          className="bm-artist-dock"
          onDragOver={(e) => {
            if (!hasConfirmedEmail) return;
            e.preventDefault();
            setIsDraggingPhoto(true);
          }}
          onDragLeave={() => setIsDraggingPhoto(false)}
          onDrop={(e) => void handleDropPhotos(e)}
        >
          {showWhisper && whisperText && (
            <div className="bm-artist-whisper" role="status">
              <button
                type="button"
                className="bm-artist-whisper-text"
                onClick={onOpen}
              >
                {whisperText}
              </button>
              <button
                type="button"
                className="bm-artist-whisper-close"
                aria-label="Dismiss artist note"
                onClick={() =>
                  setDismissedWhispers((prev) => ({
                    ...prev,
                    [whisperKey]: true,
                  }))
                }
              >
                <X size={12} />
              </button>
            </div>
          )}

          <button
            id="floating-artist-launcher"
            type="button"
            className={`bm-artist-launcher ${isWorking ? "is-working" : ""}`}
            aria-label={`Chat with ${ARTIST_NAME}, ${ARTIST_ROLE}`}
            onClick={onOpen}
          >
            {renderAvatar("md")}
            <span className="bm-artist-launcher-copy">
              <strong>
                {isAsyncRunning ? `${ARTIST_NAME} is painting…` : `Ask ${ARTIST_NAME}`}
              </strong>
              <small>{isHomeStorefront ? "Book Artist" : occasionSpec.badge}</small>
            </span>
          </button>
        </div>
      )}

      {isOpen && (
        <aside
          id="floating-artist-card"
          className={`bm-artist-panel ${
            isDraggingPhoto && hasConfirmedEmail ? "is-dragging" : ""
          }`}
          role="dialog"
          aria-modal="false"
          aria-label={`${ARTIST_NAME} — ${ARTIST_ROLE}`}
          onDragOver={(e) => {
            if (!hasConfirmedEmail) return;
            e.preventDefault();
            setIsDraggingPhoto(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
              setIsDraggingPhoto(false);
            }
          }}
          onDrop={(e) => void handleDropPhotos(e)}
        >
          {isDraggingPhoto && hasConfirmedEmail && (
            <div className="bm-artist-drop-overlay" aria-hidden="true">
              <ImagePlus size={22} />
              <span>Drop photos for {ARTIST_NAME}</span>
            </div>
          )}

          {/* Header */}
          <div className="bm-artist-panel-head">
            <div className="bm-artist-identity">
              {renderAvatar("lg")}
              <div>
                <div className="bm-chat-title-row">
                  <h3>{ARTIST_NAME}</h3>
                </div>
                <span className="bm-artist-role">{ARTIST_ROLE}</span>
              </div>
            </div>

            <div className="bm-artist-head-actions">
              <button
                type="button"
                className="bm-icon-btn"
                aria-label={`Minimize ${ARTIST_NAME}`}
                title="Minimize"
                onClick={onMinimize}
              >
                <ChevronDown size={16} />
              </button>
              <button
                type="button"
                className="bm-icon-btn"
                aria-label={`Close ${ARTIST_NAME}`}
                title="Close"
                onClick={onMinimize}
              >
                <X size={15} />
              </button>
            </div>
          </div>

          {!hasConfirmedEmail ? (
            <div className="bm-artist-email-gate">
              <div className="bm-artist-email-intro">
                {renderAvatar("md")}
                <div>
                  <strong>First, where should we save &amp; send your book?</strong>
                  <p>
                    Before we start your book, enter your email so I can save
                    your session and send your illustrated pages when
                    they&apos;re ready.
                  </p>
                </div>
              </div>

              <form
                className="bm-artist-email-form"
                onSubmit={handleGateEmailSubmit}
                noValidate
              >
                <label className="ks-field" htmlFor="artist-gate-email-input">
                  <span>Email address (required)</span>
                  <div className="bm-session-input-wrap">
                    <Mail size={15} className="bm-session-mail-icon" />
                    <input
                      ref={gateInputRef}
                      id="artist-gate-email-input"
                      type="email"
                      required
                      autoFocus
                      autoComplete="email"
                      value={gateEmail}
                      placeholder="you@example.com"
                      aria-required="true"
                      aria-invalid={Boolean(gateEmailError)}
                      disabled={gateSubmitting}
                      onChange={(e) => {
                        setGateEmail(e.target.value);
                        if (gateEmailError) setGateEmailError(null);
                      }}
                    />
                  </div>
                </label>

                {gateEmailError && (
                  <p className="bm-session-error" role="alert">
                    {gateEmailError}
                  </p>
                )}

                <button
                  id="artist-gate-submit-btn"
                  type="submit"
                  className="ks-btn ks-btn-primary ks-btn-md"
                  disabled={gateSubmitting}
                >
                  {gateSubmitting ? (
                    <>
                      <Loader2 size={14} className="ks-spin" /> Saving...
                    </>
                  ) : (
                    <>
                      Start with {ARTIST_NAME} <ArrowRight size={14} />
                    </>
                  )}
                </button>
              </form>
            </div>
          ) : (
            <>
              {/* Live Context Strip */}
              <div className="bm-artist-context-strip">
                {isPreviewStep ? (
                  <div className="bm-artist-context-row">
                    <span
                      className="bm-edit-context-pill"
                      style={{ marginTop: 0 }}
                    >
                      Looking at: <strong>{currentSpreadLabel}</strong> &middot;{" "}
                      {artTheme.name}
                    </span>
                  </div>
                ) : isHomeStorefront ? (
                  <div className="bm-artist-context-row">
                    <span
                      className="bm-edit-context-pill"
                      style={{ marginTop: 0 }}
                    >
                      Studio Advisor &middot;{" "}
                      <strong>Find the right edition &amp; style</strong>
                    </span>
                  </div>
                ) : (
                  <div className="bm-artist-context-row">
                    <span
                      className="bm-edit-context-pill"
                      style={{ marginTop: 0 }}
                    >
                      Shaping:{" "}
                      <strong>
                        {project.cast.bookTitle || occasionSpec.title}
                      </strong>{" "}
                      &middot; {artTheme.name}
                    </span>
                    {project.currentStep <= 2 && (
                      <span className="bm-artist-pct-pill">
                        {interview.progressPercent}% ready
                      </span>
                    )}
                  </div>
                )}

                {visualDirectives.length > 0 && (
                  <div className="bm-directive-list" style={{ marginTop: 6 }}>
                    {visualDirectives.slice(0, 3).map((rule) => (
                      <span key={rule} className="bm-directive-chip is-compact">
                        {rule}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {!aiConnected && (
                <div className="bm-edit-key-note">
                  <span>
                    Preview Mode — add a studio key for live painting &amp;
                    writing.
                  </span>
                  <button
                    type="button"
                    className="ks-btn ks-btn-secondary ks-btn-xs"
                    onClick={onOpenSettings}
                  >
                    <Settings size={12} /> Settings
                  </button>
                </div>
              )}

              {/* Messages */}
              <div className="bm-artist-messages">
                {messages.map((msg, idx) => {
                  const isLast = idx === messages.length - 1;
                  return (
                    <div
                      key={msg.id}
                      className={`bm-chat-msg-row ${
                        msg.role === "user" ? "is-user" : "is-assistant"
                      }`}
                    >
                      <div
                        className={`bm-artist-bubble-row ${
                          msg.role === "assistant" ? "is-assistant" : "is-user"
                        }`}
                      >
                        {msg.role === "assistant" && renderAvatar("sm")}
                        <div className={`bm-chat-bubble is-${msg.role}`}>
                          <p>{msg.content}</p>
                          {msg.attachedAssetIds &&
                            msg.attachedAssetIds.length > 0 && (
                              <div className="bm-chat-msg-photos">
                                {msg.attachedAssetIds.map((aid) =>
                                  previewUrls[aid] ? (
                                    <img
                                      key={aid}
                                      src={previewUrls[aid]}
                                      alt="Uploaded reference"
                                      className="bm-chat-msg-thumb"
                                    />
                                  ) : null
                                )}
                              </div>
                            )}
                          {msg.actionLabel && (
                            <div className="bm-artist-action-row">
                              <span className="bm-edit-done-chip">
                                <Check size={11} /> {msg.actionLabel}
                              </span>
                              {undoableIds[msg.id] && (
                                <button
                                  type="button"
                                  className="bm-undo-btn"
                                  disabled={Boolean(undoneIds[msg.id])}
                                  onClick={() => handleUndo(msg.id)}
                                >
                                  <RotateCcw size={10} />{" "}
                                  {undoneIds[msg.id] ? "Undone" : "Undo"}
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {pendingBulk && pendingBulk.messageId === msg.id && (
                        <div className="bm-edit-action-card">
                          <strong>
                            <Wand2 size={13} /> Update all 12 spreads with:
                          </strong>
                          <span>&ldquo;{pendingBulk.directive}&rdquo;</span>
                          <div className="bm-edit-action-card-btns">
                            <button
                              type="button"
                              className="ks-btn ks-btn-primary ks-btn-xs"
                              onClick={() => {
                                const bulk = pendingBulk;
                                setPendingBulk(null);
                                onApplyVisualDirectiveGlobally(
                                  bulk.directive,
                                  true
                                );
                              }}
                            >
                              <Sparkles size={12} /> Re-illustrate All 12 Pages
                            </button>
                            {(isCoverSpread || firstVisibleSlotPage) && (
                              <button
                                type="button"
                                className="ks-btn ks-btn-secondary ks-btn-xs"
                                onClick={async () => {
                                  const bulk = pendingBulk;
                                  setPendingBulk(null);
                                  if (isCoverSpread) {
                                    await onEditCover({
                                      editInstruction: bulk.editInstruction,
                                      saveAsGlobalDirective: true,
                                    });
                                  } else if (
                                    firstVisibleSlotPage &&
                                    firstVisibleSlotPage.photoSlots[0]
                                  ) {
                                    await onEditSlot(
                                      firstVisibleSlotPage.pageNumber,
                                      firstVisibleSlotPage.photoSlots[0].slotId,
                                      {
                                        editInstruction: bulk.editInstruction,
                                        saveAsGlobalDirective: true,
                                      }
                                    );
                                  }
                                }}
                              >
                                Edit This Spread Only
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {msg.role === "assistant" &&
                        isLast &&
                        !isSending &&
                        ((msg.quickReplies && msg.quickReplies.length > 0) ||
                          !isPreviewStep) && (
                          <div className="bm-chat-quick-replies is-artist-chips">
                            <span className="bm-artist-reply-hint">
                              {msg.quickReplies && msg.quickReplies.length > 0
                                ? "Pick an option or type your own reply:"
                                : "Type your answer below:"}
                            </span>
                            <div className="bm-artist-chip-list">
                              {(msg.quickReplies || []).map((qr) => (
                                <button
                                  key={qr}
                                  type="button"
                                  className="ks-chip"
                                  onClick={() => void handleSend(qr)}
                                >
                                  {qr}
                                </button>
                              ))}
                              <button
                                type="button"
                                className="ks-chip is-type-option"
                                onClick={focusComposer}
                              >
                                <PenLine size={12} /> Type my own response
                              </button>
                            </div>
                          </div>
                        )}
                    </div>
                  );
                })}

                {(isSending || executingLabel || isBuildingArc) && (
                  <div className="bm-chat-msg-row is-assistant">
                    <div className="bm-artist-bubble-row is-assistant">
                      {renderAvatar("sm")}
                      <div className="bm-chat-bubble is-assistant is-typing">
                        <Loader2 size={14} className="ks-spin" />
                        <span>
                          {isBuildingArc
                            ? "Maren is sketching your 5 chapters..."
                            : executingLabel || "Maren is thinking..."}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                <div ref={chatEndRef} />
              </div>

              {errorMsg && (
                <div
                  className="ks-inline-alert"
                  style={{ margin: "0 14px 8px" }}
                >
                  <AlertTriangle size={14} /> <span>{errorMsg}</span>
                </div>
              )}

              {/* Contextual Studio Progression Bar */}
              {project.currentStep === 1 && hasUserSpoken && (
                <div className="bm-chat-ready-bar">
                  <span>Ready to view your book canvas?</span>
                  <button
                    id="floating-open-studio-btn"
                    type="button"
                    className="ks-btn ks-btn-primary ks-btn-xs"
                    onClick={() => onNavigateToStep(2, "chat")}
                  >
                    Open Live Book Studio <ArrowRight size={13} />
                  </button>
                </div>
              )}

              {project.currentStep === 2 &&
                !interview.storyArc &&
                canBuildArc && (
                  <div className="bm-chat-ready-bar">
                    <span>Ready to sketch your 5 chapters?</span>
                    <button
                      id="floating-create-story-btn"
                      type="button"
                      className="ks-btn ks-btn-primary ks-btn-xs"
                      disabled={isBuildingArc}
                      onClick={() => void onBuildStoryArc()}
                    >
                      {isBuildingArc ? (
                        <>
                          <Loader2 size={12} className="ks-spin" /> Writing...
                        </>
                      ) : (
                        <>
                          <Sparkles size={12} /> Create My Story
                        </>
                      )}
                    </button>
                  </div>
                )}

              {project.currentStep === 2 &&
                interview.storyArc &&
                project.creationMode === "chat" && (
                  <div className="bm-chat-ready-bar">
                    <span>Outline ready — bring the pages to life?</span>
                    <button
                      type="button"
                      className="ks-btn ks-btn-primary ks-btn-xs"
                      onClick={() =>
                        onIllustrateFromOutline(interview.storyArc!)
                      }
                    >
                      Illustrate My Book <ArrowRight size={13} />
                    </button>
                  </div>
                )}

              {/* Footer: Preview fallback quick chips + Photo attachment + Input */}
              <div className="bm-edit-drawer-footer">
                {isPreviewStep && !lastAssistantHasQuickReplies && (
                  <div className="bm-edit-quick-bar">
                    {ARTIST_PREVIEW_QUICK_CHIPS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        className="ks-chip"
                        disabled={isSending}
                        onClick={() => void handleSend(chip)}
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                )}

                {pendingAssetIds.length > 0 && (
                  <div
                    className="bm-chat-pending-photos"
                    style={{ marginBottom: 8 }}
                  >
                    {pendingAssetIds.map((aid) =>
                      previewUrls[aid] ? (
                        <span key={aid} className="bm-pending-chip">
                          <img src={previewUrls[aid]} alt="Queued upload" />
                          <button
                            type="button"
                            aria-label="Remove queued photo"
                            onClick={() =>
                              setPendingAssetIds((p) =>
                                p.filter((x) => x !== aid)
                              )
                            }
                          >
                            <X size={11} />
                          </button>
                        </span>
                      ) : null
                    )}
                  </div>
                )}

                <form
                  className="bm-chat-composer is-compact"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSend();
                  }}
                >
                  <button
                    type="button"
                    className="ks-btn ks-btn-ghost ks-btn-icon bm-composer-photo-btn"
                    title="Add photos"
                    aria-label={`Add photos (${memoryPhotos.length} uploaded)`}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <ImagePlus size={17} />
                    {memoryPhotos.length > 0 && (
                      <span className="bm-composer-photo-count">
                        {memoryPhotos.length}
                      </span>
                    )}
                  </button>

                  <textarea
                    id="story-chat-input"
                    ref={inputRef}
                    rows={1}
                    value={inputText}
                    placeholder={
                      isPreviewStep
                        ? "Type a light, look, or text edit..."
                        : interview.stage === "cast"
                          ? "Type names, ages & details..."
                          : interview.stage === "memories"
                            ? "Share a favorite memory..."
                            : "Type your own reply..."
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        void handleSend();
                      }
                    }}
                    onChange={(e) => setInputText(e.target.value)}
                  />

                  <button
                    id="story-chat-send-btn"
                    type="submit"
                    className="ks-btn ks-btn-primary ks-btn-xs"
                    disabled={
                      isSending ||
                      (!inputText.trim() && pendingAssetIds.length === 0)
                    }
                  >
                    <Send size={14} /> Send
                  </button>
                </form>
              </div>
            </>
          )}
        </aside>
      )}
    </>
  );
};
