"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Edit3,
  ImagePlus,
  Loader2,
  MessageCircleHeart,
  Plus,
  Send,
  Settings,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import { getAssetBase64ForAi } from "@/lib/keepsakeStorage";
import {
  CastMetadata,
  GeneratedStoryArc,
  ILLUSTRATION_THEMES,
  IllustrationThemeId,
  InterviewChatMessage,
  InterviewExtractedProfile,
  KeepsakeProject,
  LocalMediaAsset,
  OccasionId,
  StoryArcActPlan,
  StoryInterviewState,
  VoiceStyle,
  createInitialInterviewState,
  getIllustrationTheme,
  getOccasionSpec,
} from "@/lib/keepsakeTypes";
import {
  buildLocalStoryArcFallback,
  runLocalInterviewFallback,
} from "@/lib/localInterviewFallback";
import type { PhotoUploadProgress } from "./MilestoneActStep";

interface StoryInterviewStepProps {
  project: KeepsakeProject;
  mediaMeta: Record<string, LocalMediaAsset>;
  previewUrls: Record<string, string>;
  aiConnected: boolean;
  customApiKey?: string;
  uploadProgress?: PhotoUploadProgress | null;
  onUpdateInterview: (
    updater: (prev: StoryInterviewState) => StoryInterviewState,
    castAndOccasionSync?: {
      occasion?: OccasionId;
      castPatch?: Partial<CastMetadata>;
    }
  ) => void;
  onUpdateCast: (patch: Partial<CastMetadata>) => void;
  onAddMemoryPhotos: (files: FileList) => Promise<void>;
  onRemoveMemoryPhoto: (id: string) => void;
  onApproveStoryArcAndIllustrate: (arc: GeneratedStoryArc) => void;
  onSwitchToForm: () => void;
  onBackHome: () => void;
  onOpenSettings: () => void;
}

const ARC_EDIT_SUGGESTIONS = [
  "Remove my glasses",
  "Switch to rhyme",
  "Make it warmer",
];

function createChatMessageId(prefix: string): string {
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
    ...(profile.childAgeOnTrip ? { childAgeOnTrip: profile.childAgeOnTrip } : {}),
    ...(profile.tripDestination ? { tripDestination: profile.tripDestination } : {}),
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

function formatVoiceLabel(voiceStyle: VoiceStyle): string {
  if (voiceStyle === "gentle_rhyme") return "Bedtime Rhyme";
  if (voiceStyle === "conversational") return "Playful";
  return "Warm & Heartfelt";
}

export const StoryInterviewStep: React.FC<StoryInterviewStepProps> = ({
  project,
  mediaMeta,
  previewUrls,
  aiConnected,
  customApiKey,
  uploadProgress,
  onUpdateInterview,
  onUpdateCast,
  onAddMemoryPhotos,
  onRemoveMemoryPhoto,
  onApproveStoryArcAndIllustrate,
  onSwitchToForm,
  onBackHome,
  onOpenSettings,
}) => {
  const interview = useMemo(
    () =>
      project.interview ||
      createInitialInterviewState(project.occasion, project.cast),
    [project.interview, project.occasion, project.cast]
  );

  const [activeTab, setActiveTab] = useState<"chat" | "arc">(
    interview.storyArc ? "arc" : "chat"
  );
  const [inputText, setInputText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [pendingAssetIds, setPendingAssetIds] = useState<string[]>([]);
  const [newDirectiveText, setNewDirectiveText] = useState("");
  const [isBuildingArc, setIsBuildingArc] = useState(false);
  const [arcError, setArcError] = useState<string | null>(null);
  const [arcRevisionInput, setArcRevisionInput] = useState("");
  const [showBriefExtras, setShowBriefExtras] = useState(false);
  const [showArcExtras, setShowArcExtras] = useState(false);
  const [expandedEditActs, setExpandedEditActs] = useState<
    Record<number, boolean>
  >({});
  const [expandedSceneActs, setExpandedSceneActs] = useState<
    Record<number, boolean>
  >({});
  const [dragOver, setDragOver] = useState(false);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const knownPhotoIdsRef = useRef<Set<string>>(
    new Set((project.memoryPhotos || []).map((m) => m.assetId))
  );
  const attachNextNewPhotosRef = useRef(false);

  const memoryPhotos = useMemo(
    () => project.memoryPhotos || [],
    [project.memoryPhotos]
  );

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [interview.messages.length, isSending]);

  // Auto-attach newly uploaded photos from chat composer
  useEffect(() => {
    const currentIds = memoryPhotos.map((m) => m.assetId);
    const added = currentIds.filter((id) => !knownPhotoIdsRef.current.has(id));
    knownPhotoIdsRef.current = new Set(currentIds);

    if (added.length > 0 && attachNextNewPhotosRef.current) {
      attachNextNewPhotosRef.current = false;
      setPendingAssetIds((prev) => Array.from(new Set([...prev, ...added])));
    }
  }, [memoryPhotos]);

  const activeOccasion = interview.extractedProfile.occasion || project.occasion;
  const occasionSpec = getOccasionSpec(activeOccasion);
  const activeArtTheme = getIllustrationTheme(
    project.cast.illustrationThemeId ||
      interview.extractedProfile.illustrationThemeId
  );

  const combinedDirectives = useMemo(
    () =>
      dedupeStrings([
        ...(project.cast.visualDirectives || []),
        ...(interview.extractedProfile.visualDirectives || []),
      ]),
    [project.cast.visualDirectives, interview.extractedProfile.visualDirectives]
  );

  const userMessagesCount = interview.messages.filter(
    (m) => m.role === "user"
  ).length;
  const canBuildArc =
    userMessagesCount >= 1 ||
    (interview.extractedProfile.keyMemories?.length || 0) > 0 ||
    Boolean(project.cast.recipientName.trim() || project.cast.childName.trim()) ||
    memoryPhotos.length > 0;

  const handleUploadFromChat = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    attachNextNewPhotosRef.current = true;
    await onAddMemoryPhotos(files);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleAddVisualDirective = (rawText: string) => {
    const clean = rawText.trim();
    if (!clean) return;
    const next = dedupeStrings([...combinedDirectives, clean]);
    onUpdateInterview(
      (prev) => ({
        ...prev,
        extractedProfile: {
          ...prev.extractedProfile,
          visualDirectives: next,
        },
      }),
      { castPatch: { visualDirectives: next } }
    );
    setNewDirectiveText("");
  };

  const handleRemoveVisualDirective = (directive: string) => {
    const next = combinedDirectives.filter(
      (d) => d.toLowerCase() !== directive.toLowerCase()
    );
    onUpdateInterview(
      (prev) => ({
        ...prev,
        extractedProfile: {
          ...prev.extractedProfile,
          visualDirectives: next,
        },
      }),
      { castPatch: { visualDirectives: next } }
    );
  };

  const handleSendMessage = async (overrideText?: string) => {
    const trimmed = (overrideText ?? inputText).trim();
    const attached = [...pendingAssetIds];
    if ((!trimmed && attached.length === 0) || isSending) return;

    const messageContent =
      trimmed ||
      `I uploaded ${attached.length} ${
        attached.length === 1 ? "photo" : "photos"
      } for our book!`;

    const userMsg: InterviewChatMessage = {
      id: createChatMessageId("msg-user"),
      role: "user",
      content: messageContent,
      createdAt: new Date().toISOString(),
      ...(attached.length > 0 ? { attachedAssetIds: attached } : {}),
    };

    if (!overrideText) setInputText("");
    setPendingAssetIds([]);
    setChatError(null);
    setIsSending(true);

    const historyBeforeSend = interview.messages;
    onUpdateInterview((prev) => ({
      ...prev,
      messages: [...prev.messages, userMsg],
    }));

    try {
      if (!aiConnected) {
        await new Promise((r) => setTimeout(r, 220));
        const local = runLocalInterviewFallback(
          messageContent,
          interview.extractedProfile,
          userMessagesCount + 1,
          memoryPhotos.length
        );
        const assistantMsg: InterviewChatMessage = {
          id: createChatMessageId("msg-ai"),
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
            messages: [...prev.messages, assistantMsg],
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
          history: historyBeforeSend.map((m) => ({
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
          apiKey: customApiKey?.trim() || undefined,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data?.error || `Story Guide reply failed (HTTP ${res.status}).`
        );
      }

      const assistantMsg: InterviewChatMessage = {
        id: createChatMessageId("msg-ai"),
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
          messages: [...prev.messages, assistantMsg],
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
      setChatError(
        err instanceof Error
          ? err.message
          : "Could not reach the Story Guide right now."
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleBuildOrReviseStoryArc = async (revisionInstruction?: string) => {
    if (isBuildingArc) return;
    setIsBuildingArc(true);
    setArcError(null);
    const cleanRev = revisionInstruction?.trim();

    try {
      if (!aiConnected) {
        await new Promise((r) => setTimeout(r, 320));
        const localArc = buildLocalStoryArcFallback(
          project,
          {
            ...interview.extractedProfile,
            visualDirectives: combinedDirectives,
          },
          cleanRev
        );
        onUpdateInterview(
          (prev) => ({
            ...prev,
            storyArc: localArc,
            readyToBuildArc: true,
            progressPercent: 100,
            stage: "ready",
            extractedProfile: {
              ...prev.extractedProfile,
              visualDirectives: localArc.updatedVisualDirectives,
            },
          }),
          {
            castPatch: {
              bookTitle: localArc.bookTitle,
              subtitle: localArc.subtitle,
              dedicationNote: localArc.dedicationNote,
              visualDirectives: localArc.updatedVisualDirectives,
            },
          }
        );
        if (cleanRev) setArcRevisionInput("");
        setActiveTab("arc");
        return;
      }

      const samplePhotos = (
        await Promise.all(
          memoryPhotos.slice(0, 5).map(async (m) => {
            const b64 = await getAssetBase64ForAi(m.assetId, 384).catch(
              () => null
            );
            if (!b64) return null;
            return {
              base64: b64.base64,
              mimeType: b64.mimeType,
              label:
                m.caption ||
                mediaMeta[m.assetId]?.locationName ||
                undefined,
            };
          })
        )
      ).filter((x): x is NonNullable<typeof x> => Boolean(x));

      const photoSignals = memoryPhotos.slice(0, 12).map((m) => {
        const meta = mediaMeta[m.assetId];
        return {
          capturedAt: meta?.capturedAt || null,
          locationName: meta?.locationName || null,
          gps: meta?.gps || null,
          caption: m.caption || undefined,
        };
      });

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (customApiKey?.trim()) {
        headers["x-gemini-api-key"] = customApiKey.trim();
      }

      const res = await fetch("/api/build-story-arc", {
        method: "POST",
        headers,
        body: JSON.stringify({
          occasion: activeOccasion,
          cast: {
            ...project.cast,
            visualDirectives: combinedDirectives,
          },
          interviewMessages: interview.messages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
          extractedProfile: {
            ...interview.extractedProfile,
            visualDirectives: combinedDirectives,
          },
          photoSignals,
          samplePhotos,
          currentStoryArc: cleanRev ? interview.storyArc || null : null,
          revisionInstruction: cleanRev || undefined,
          apiKey: customApiKey?.trim() || undefined,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data?.error || `Could not write the story outline (HTTP ${res.status}).`
        );
      }

      const nextDirectives = dedupeStrings([
        ...combinedDirectives,
        ...(Array.isArray(data.updatedVisualDirectives)
          ? data.updatedVisualDirectives
          : []),
      ]);

      const builtArc: GeneratedStoryArc = {
        bookTitle: data.bookTitle || project.cast.bookTitle,
        subtitle: data.subtitle || project.cast.subtitle,
        arcSummary: data.arcSummary || "",
        emotionalTheme: data.emotionalTheme || "",
        visualStyleNotes: data.visualStyleNotes || "",
        dedicationNote: data.dedicationNote || project.cast.dedicationNote,
        coverScenePrompt: data.coverScenePrompt || "",
        closingScenePrompt: data.closingScenePrompt || "",
        acts: data.acts,
        model: data.model,
        generatedAt: data.generatedAt || new Date().toISOString(),
      };

      onUpdateInterview(
        (prev) => ({
          ...prev,
          storyArc: builtArc,
          readyToBuildArc: true,
          progressPercent: 100,
          stage: "ready",
          extractedProfile: {
            ...prev.extractedProfile,
            suggestedTitle: builtArc.bookTitle,
            suggestedSubtitle: builtArc.subtitle,
            visualDirectives: nextDirectives,
          },
        }),
        {
          occasion: activeOccasion,
          castPatch: {
            bookTitle: builtArc.bookTitle,
            subtitle: builtArc.subtitle,
            dedicationNote: builtArc.dedicationNote,
            visualDirectives: nextDirectives,
          },
        }
      );

      if (cleanRev) setArcRevisionInput("");
      setActiveTab("arc");
    } catch (err) {
      setArcError(
        err instanceof Error
          ? err.message
          : "Could not create your story right now."
      );
    } finally {
      setIsBuildingArc(false);
    }
  };

  const handlePatchStoryArc = (patch: Partial<GeneratedStoryArc>) => {
    onUpdateInterview((prev) => {
      if (!prev.storyArc) return prev;
      return {
        ...prev,
        storyArc: { ...prev.storyArc, ...patch },
      };
    });
  };

  const handlePatchArcAct = (
    actNumber: 1 | 2 | 3 | 4 | 5,
    patch: Partial<StoryArcActPlan>
  ) => {
    onUpdateInterview((prev) => {
      if (!prev.storyArc) return prev;
      const nextActs = prev.storyArc.acts.map((a) =>
        a.actNumber === actNumber ? { ...a, ...patch } : a
      ) as GeneratedStoryArc["acts"];
      return {
        ...prev,
        storyArc: { ...prev.storyArc, acts: nextActs },
      };
    });
  };

  const lastAssistantIdx = useMemo(() => {
    for (let i = interview.messages.length - 1; i >= 0; i--) {
      if (interview.messages[i].role === "assistant") return i;
    }
    return -1;
  }, [interview.messages]);

  const starringNames = [
    project.cast.recipientName || interview.extractedProfile.recipientName,
    project.cast.childName || interview.extractedProfile.childName,
    project.cast.creatorName || interview.extractedProfile.creatorName,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="bm-chat-shell">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => void handleUploadFromChat(e.target.files)}
      />

      {/* Top Navigation & Mode Bar */}
      <div className="bm-chat-topbar">
        <button type="button" className="ks-btn ks-btn-ghost ks-btn-xs" onClick={onBackHome}>
          <ArrowLeft size={14} /> Back
        </button>

        {interview.storyArc && (
          <div className="bm-chat-tabs" role="tablist" aria-label="Story creation stages">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "chat"}
              className={`bm-chat-tab ${activeTab === "chat" ? "is-active" : ""}`}
              onClick={() => setActiveTab("chat")}
            >
              <MessageCircleHeart size={14} /> 1. Story Chat
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "arc"}
              className={`bm-chat-tab ${activeTab === "arc" ? "is-active" : ""}`}
              onClick={() => setActiveTab("arc")}
            >
              <Sparkles size={14} /> 2. Story Outline
            </button>
          </div>
        )}

        <button
          type="button"
          className="ks-btn ks-btn-ghost ks-btn-xs"
          onClick={onSwitchToForm}
        >
          Use quick form
        </button>
      </div>

      {!aiConnected && (
        <div className="bm-chat-preview-banner">
          <span>
            <strong>Preview Mode</strong> — Add your studio key in Settings for
            live writing &amp; custom illustrations.
          </span>
          <button
            type="button"
            className="ks-btn ks-btn-secondary ks-btn-xs"
            onClick={onOpenSettings}
          >
            <Settings size={13} /> Settings
          </button>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 1: CONVERSATIONAL STORY GUIDE                                   */}
      {/* =================================================================== */}
      {activeTab === "chat" && (
        <div className="bm-chat-grid">
          <section
            className={`bm-chat-panel ${dragOver ? "is-dragover" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              void handleUploadFromChat(e.dataTransfer.files);
            }}
          >
            <div className="bm-chat-panel-head">
              <div className="bm-chat-guide-id">
                <span className="bm-chat-avatar">
                  <MessageCircleHeart size={18} />
                </span>
                <div>
                  <div className="bm-chat-title-row">
                    <h2>Story Guide</h2>
                  </div>
                  <p>
                    Share names, memories, and photos — we&apos;ll turn them into
                    a book.
                  </p>
                </div>
              </div>
              <div className="bm-chat-progress-meta">
                <span>{interview.progressPercent}% ready</span>
                <div className="bm-chat-progress-track">
                  <div
                    className="bm-chat-progress-fill"
                    style={{ width: `${Math.max(10, interview.progressPercent)}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Messages Thread */}
            <div className="bm-chat-messages" aria-live="polite">
              {interview.messages.map((msg, idx) => (
                <div
                  key={msg.id}
                  className={`bm-chat-msg-row ${
                    msg.role === "user" ? "is-user" : "is-assistant"
                  }`}
                >
                  <div className={`bm-chat-bubble is-${msg.role}`}>
                    <p>{msg.content}</p>
                    {msg.attachedAssetIds && msg.attachedAssetIds.length > 0 && (
                      <div className="bm-chat-msg-photos">
                        {msg.attachedAssetIds.map((aid) =>
                          previewUrls[aid] ? (
                            <img
                              key={aid}
                              src={previewUrls[aid]}
                              alt="Uploaded family memory"
                            />
                          ) : null
                        )}
                      </div>
                    )}
                  </div>

                  {msg.role === "assistant" &&
                    idx === lastAssistantIdx &&
                    msg.quickReplies &&
                    msg.quickReplies.length > 0 &&
                    !isSending && (
                      <div className="bm-chat-quick-replies">
                        {msg.quickReplies.map((qr) => (
                          <button
                            key={qr}
                            type="button"
                            className="ks-chip"
                            onClick={() => void handleSendMessage(qr)}
                          >
                            {qr}
                          </button>
                        ))}
                      </div>
                    )}
                </div>
              ))}

              {isSending && (
                <div className="bm-chat-msg-row is-assistant">
                  <div className="bm-chat-bubble is-assistant is-typing">
                    <Loader2 size={15} className="ks-spin" />
                    <span>Thinking...</span>
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>

            {chatError && (
              <div className="ks-inline-alert" style={{ margin: "0 16px 10px" }}>
                <AlertTriangle size={14} /> <span>{chatError}</span>
              </div>
            )}

            {arcError && (
              <div className="ks-inline-alert" style={{ margin: "0 16px 10px" }}>
                <AlertTriangle size={14} /> <span>{arcError}</span>
              </div>
            )}

            {/* Inline Ready Action Bar */}
            {interview.readyToBuildArc && canBuildArc && (
              <div className="bm-chat-ready-bar">
                <span>
                  <Check size={14} /> Your story details are ready!
                </span>
                <button
                  id="chat-inline-create-story-btn"
                  type="button"
                  className="ks-btn ks-btn-primary ks-btn-xs"
                  disabled={isBuildingArc}
                  onClick={() => void handleBuildOrReviseStoryArc()}
                >
                  {isBuildingArc ? (
                    <>
                      <Loader2 size={13} className="ks-spin" /> Writing your
                      story...
                    </>
                  ) : (
                    <>
                      {interview.storyArc ? "Update My Story" : "Create My Story"}{" "}
                      <ArrowRight size={13} />
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Pending Photo Attachments Preview */}
            {pendingAssetIds.length > 0 && (
              <div className="bm-chat-pending-strip">
                <span>Attached to next message:</span>
                <div className="bm-chat-pending-thumbs">
                  {pendingAssetIds.map((aid) => (
                    <div key={aid} className="bm-chat-pending-thumb">
                      {previewUrls[aid] && (
                        <img src={previewUrls[aid]} alt="Attached preview" />
                      )}
                      <button
                        type="button"
                        aria-label="Detach photo from message"
                        onClick={() =>
                          setPendingAssetIds((prev) =>
                            prev.filter((id) => id !== aid)
                          )
                        }
                      >
                        <X size={11} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Composer */}
            <form
              className="bm-chat-composer"
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendMessage();
              }}
            >
              <button
                type="button"
                className="ks-btn ks-btn-ghost ks-btn-icon bm-composer-photo-btn"
                title="Upload family photos"
                aria-label="Upload family photos"
                disabled={Boolean(uploadProgress?.active)}
                onClick={() => fileInputRef.current?.click()}
              >
                {uploadProgress?.active ? (
                  <Loader2 size={17} className="ks-spin" />
                ) : (
                  <ImagePlus size={17} />
                )}
                {memoryPhotos.length > 0 && (
                  <span className="bm-composer-photo-count">
                    {memoryPhotos.length}
                  </span>
                )}
              </button>

              <textarea
                id="story-chat-input"
                rows={1}
                value={inputText}
                placeholder="Type a reply or upload photos..."
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void handleSendMessage();
                  }
                }}
              />

              <button
                id="story-chat-send-btn"
                type="submit"
                className="ks-btn ks-btn-primary bm-composer-send-btn"
                disabled={
                  isSending ||
                  (!inputText.trim() && pendingAssetIds.length === 0)
                }
              >
                <Send size={15} /> <span className="bm-send-label">Send</span>
              </button>
            </form>
          </section>

          {/* Right: Calm, Uncluttered Book Summary Sidebar */}
          <aside className="bm-chat-brief" aria-label="Your Book">
            <div className="bm-brief-head">
              <div>
                <span className="bm-step-eyebrow">Your Book</span>
                <h3>{project.cast.bookTitle || occasionSpec.title}</h3>
              </div>
              <span className="ks-count-badge">{occasionSpec.badge}</span>
            </div>

            <div className="bm-brief-facts">
              <div className="bm-brief-fact">
                <span>Starring</span>
                <strong>{starringNames || "Share names in chat"}</strong>
              </div>
              {(project.cast.tripDestination ||
                interview.extractedProfile.tripDestination) && (
                <div className="bm-brief-fact">
                  <span>Setting</span>
                  <strong>
                    {project.cast.tripDestination ||
                      interview.extractedProfile.tripDestination}
                  </strong>
                </div>
              )}
            </div>

            {/* Photos */}
            <div className="bm-brief-block">
              <div className="bm-brief-row-head">
                <span className="bm-mini-label" style={{ marginBottom: 0 }}>
                  Photos ({memoryPhotos.length})
                </span>
                <button
                  type="button"
                  className="ks-btn ks-btn-ghost ks-btn-xs"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <ImagePlus size={13} /> Add Photos
                </button>
              </div>
              {memoryPhotos.length > 0 ? (
                <div className="bm-brief-photo-grid">
                  {memoryPhotos.slice(0, 8).map((item) => (
                    <div key={item.id} className="bm-brief-photo-item">
                      {previewUrls[item.assetId] && (
                        <img
                          src={previewUrls[item.assetId]}
                          alt="Uploaded memory"
                        />
                      )}
                      <button
                        type="button"
                        aria-label="Remove uploaded photo"
                        onClick={() => onRemoveMemoryPhoto(item.id)}
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="bm-brief-empty">
                  Optional — add photos now or anytime later.
                </p>
              )}
            </div>

            {/* Active Visual Notes (only visible if user added any) */}
            {combinedDirectives.length > 0 && (
              <div className="bm-brief-block">
                <span className="bm-mini-label" style={{ marginBottom: 0 }}>
                  Visual Notes ({combinedDirectives.length})
                </span>
                <div className="bm-directive-list">
                  {combinedDirectives.map((dir) => (
                    <span key={dir} className="bm-directive-chip">
                      <span>{dir}</span>
                      <button
                        type="button"
                        aria-label={`Remove visual note ${dir}`}
                        onClick={() => handleRemoveVisualDirective(dir)}
                      >
                        <X size={11} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Collapsible Customize Style & Details Accordion */}
            <div className="bm-brief-accordion">
              <button
                type="button"
                className="bm-brief-accordion-trigger"
                aria-expanded={showBriefExtras}
                onClick={() => setShowBriefExtras((s) => !s)}
              >
                <span>
                  <strong>Customize style &amp; details</strong>
                  <small>
                    {activeArtTheme.name} &middot;{" "}
                    {formatVoiceLabel(project.cast.voiceStyle)}
                  </small>
                </span>
                {showBriefExtras ? (
                  <ChevronUp size={16} />
                ) : (
                  <ChevronDown size={16} />
                )}
              </button>

              {showBriefExtras && (
                <div className="bm-brief-accordion-body">
                  {/* Art Style */}
                  <div className="bm-brief-block">
                    <span className="bm-mini-label">Illustration Style</span>
                    <div className="bm-brief-style-row">
                      {ILLUSTRATION_THEMES.slice(0, 6).map((art) => {
                        const active = activeArtTheme.id === art.id;
                        return (
                          <button
                            key={art.id}
                            type="button"
                            className={`bm-brief-style-pill ${
                              active ? "is-active" : ""
                            }`}
                            onClick={() =>
                              onUpdateCast({
                                illustrationThemeId: art.id as IllustrationThemeId,
                              })
                            }
                          >
                            <span
                              className="bm-inline-dot"
                              style={{ background: art.swatchColors[0] }}
                            />
                            {art.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Story Tone */}
                  <div className="bm-brief-block">
                    <span className="bm-mini-label">Story Tone</span>
                    <div className="ks-chip-row">
                      {(
                        [
                          { id: "gentle_rhyme", label: "Bedtime Rhyme" },
                          { id: "warm_literary", label: "Warm & Heartfelt" },
                          { id: "conversational", label: "Playful" },
                        ] as { id: VoiceStyle; label: string }[]
                      ).map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          className={`ks-chip ${
                            project.cast.voiceStyle === v.id ? "is-active" : ""
                          }`}
                          onClick={() => onUpdateCast({ voiceStyle: v.id })}
                        >
                          {v.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Captured Memories */}
                  <div className="bm-brief-block">
                    <span className="bm-mini-label">
                      Captured Memories (
                      {interview.extractedProfile.keyMemories?.length || 0})
                    </span>
                    {interview.extractedProfile.keyMemories &&
                    interview.extractedProfile.keyMemories.length > 0 ? (
                      <ul className="bm-brief-memories">
                        {interview.extractedProfile.keyMemories.map(
                          (mem, idx) => (
                            <li key={`${mem}-${idx}`}>{mem}</li>
                          )
                        )}
                      </ul>
                    ) : (
                      <p className="bm-brief-empty">
                        Memories you share in chat collect here automatically.
                      </p>
                    )}
                  </div>

                  {/* Add Visual Note */}
                  <div className="bm-brief-block">
                    <span className="bm-mini-label">Add Visual Note</span>
                    <form
                      className="bm-directive-add-row"
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleAddVisualDirective(newDirectiveText);
                      }}
                    >
                      <input
                        id="add-visual-directive-input"
                        type="text"
                        value={newDirectiveText}
                        placeholder="e.g. Remove my glasses"
                        onChange={(e) => setNewDirectiveText(e.target.value)}
                      />
                      <button
                        type="submit"
                        className="ks-btn ks-btn-ghost ks-btn-xs"
                        disabled={!newDirectiveText.trim()}
                      >
                        <Plus size={13} /> Add
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </div>

            {/* Primary CTA */}
            <div className="bm-brief-cta">
              <button
                id="build-story-arc-btn"
                type="button"
                className={`ks-btn ks-btn-primary ks-btn-lg ${
                  interview.readyToBuildArc ? "is-ready-pulse" : ""
                }`}
                disabled={!canBuildArc || isBuildingArc}
                onClick={() => void handleBuildOrReviseStoryArc()}
              >
                {isBuildingArc ? (
                  <>
                    <Loader2 size={16} className="ks-spin" /> Writing your
                    story...
                  </>
                ) : (
                  <>
                    <Sparkles size={16} />{" "}
                    {interview.storyArc ? "Update My Story" : "Create My Story"}
                  </>
                )}
              </button>
              {!canBuildArc && (
                <span className="bm-brief-hint">
                  Send one quick reply in chat to create your story.
                </span>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: CLEAN EDITORIAL STORY OUTLINE & CLICK-TO-EDIT CHAPTERS       */}
      {/* =================================================================== */}
      {activeTab === "arc" && interview.storyArc && (
        <div className="bm-arc-shell">
          <div className="bm-arc-banner">
            <div className="bm-arc-banner-meta">
              <span className="bm-step-eyebrow" style={{ marginBottom: 0 }}>
                Your 5-Chapter Story
              </span>
              {interview.storyArc.emotionalTheme && (
                <span className="bm-arc-theme-pill">
                  {interview.storyArc.emotionalTheme}
                </span>
              )}
            </div>

            <div className="bm-arc-title-grid">
              <label className="ks-field">
                <span>Book Title</span>
                <input
                  id="arc-book-title-input"
                  type="text"
                  value={interview.storyArc.bookTitle}
                  onChange={(e) => {
                    handlePatchStoryArc({ bookTitle: e.target.value });
                    onUpdateCast({ bookTitle: e.target.value });
                  }}
                />
              </label>
              <label className="ks-field">
                <span>Subtitle</span>
                <input
                  id="arc-book-subtitle-input"
                  type="text"
                  value={interview.storyArc.subtitle}
                  onChange={(e) => {
                    handlePatchStoryArc({ subtitle: e.target.value });
                    onUpdateCast({ subtitle: e.target.value });
                  }}
                />
              </label>
            </div>

            {interview.storyArc.arcSummary && (
              <p className="bm-arc-summary">{interview.storyArc.arcSummary}</p>
            )}

            {combinedDirectives.length > 0 && (
              <div className="bm-arc-inline-directives">
                <span className="bm-mini-label" style={{ marginBottom: 0 }}>
                  Visual notes:
                </span>
                <div className="bm-directive-list">
                  {combinedDirectives.map((dir) => (
                    <span key={dir} className="bm-directive-chip is-compact">
                      <span>{dir}</span>
                      <button
                        type="button"
                        aria-label={`Remove visual note ${dir}`}
                        onClick={() => handleRemoveVisualDirective(dir)}
                      >
                        <X size={11} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              className="bm-arc-extras-toggle"
              aria-expanded={showArcExtras}
              onClick={() => setShowArcExtras((s) => !s)}
            >
              <span>Dedication &amp; visual notes</span>
              {showArcExtras ? (
                <ChevronUp size={15} />
              ) : (
                <ChevronDown size={15} />
              )}
            </button>

            {showArcExtras && (
              <div className="bm-arc-directives-box">
                <label className="ks-field">
                  <span>Dedication Note (Page 3)</span>
                  <textarea
                    rows={2}
                    value={interview.storyArc.dedicationNote}
                    onChange={(e) => {
                      handlePatchStoryArc({ dedicationNote: e.target.value });
                      onUpdateCast({ dedicationNote: e.target.value });
                    }}
                  />
                </label>

                <div style={{ marginTop: 10 }}>
                  <span className="bm-mini-label">Add Visual Note</span>
                  <form
                    className="bm-directive-add-row"
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAddVisualDirective(newDirectiveText);
                    }}
                  >
                    <input
                      type="text"
                      value={newDirectiveText}
                      placeholder="e.g. Remove my glasses"
                      onChange={(e) => setNewDirectiveText(e.target.value)}
                    />
                    <button
                      type="submit"
                      className="ks-btn ks-btn-ghost ks-btn-xs"
                      disabled={!newDirectiveText.trim()}
                    >
                      <Plus size={13} /> Add
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>

          {/* Ask for a Change Bar */}
          <div className="bm-arc-edit-bar">
            <div className="bm-arc-edit-head">
              <strong>
                <Wand2 size={15} /> Want to tweak anything?
              </strong>
            </div>

            <form
              className="bm-arc-edit-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (arcRevisionInput.trim()) {
                  void handleBuildOrReviseStoryArc(arcRevisionInput);
                }
              }}
            >
              <input
                id="arc-suggest-edit-input"
                type="text"
                value={arcRevisionInput}
                placeholder="e.g. Remove my glasses, make Chapter 3 funnier, switch to rhyme..."
                onChange={(e) => setArcRevisionInput(e.target.value)}
              />
              <button
                id="arc-apply-edit-btn"
                type="submit"
                className="ks-btn ks-btn-secondary"
                disabled={isBuildingArc || !arcRevisionInput.trim()}
              >
                {isBuildingArc ? (
                  <>
                    <Loader2 size={14} className="ks-spin" /> Updating...
                  </>
                ) : (
                  <>
                    <Sparkles size={14} /> Apply
                  </>
                )}
              </button>
            </form>

            <div className="ks-chip-row" style={{ marginTop: 10 }}>
              {ARC_EDIT_SUGGESTIONS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  className="ks-chip"
                  disabled={isBuildingArc}
                  onClick={() => void handleBuildOrReviseStoryArc(chip)}
                >
                  {chip}
                </button>
              ))}
            </div>

            {arcError && (
              <div className="ks-inline-alert" style={{ marginTop: 10 }}>
                <AlertTriangle size={14} /> <span>{arcError}</span>
              </div>
            )}
          </div>

          {/* 5 Readable Chapter Cards with Click-to-Edit */}
          <div className="bm-arc-acts-grid">
            {interview.storyArc.acts.map((act) => {
              const isEditing = Boolean(expandedEditActs[act.actNumber]);
              const showScenes = Boolean(expandedSceneActs[act.actNumber]);
              return (
                <article
                  key={act.actNumber}
                  className={`bm-arc-card ${isEditing ? "is-editing" : ""}`}
                >
                  <div className="bm-arc-card-head">
                    <span className="bm-arc-act-badge">
                      Chapter {act.actNumber} &middot; {act.arcRole}
                    </span>
                    <button
                      type="button"
                      className="ks-btn ks-btn-ghost ks-btn-xs"
                      onClick={() =>
                        setExpandedEditActs((prev) => ({
                          ...prev,
                          [act.actNumber]: !prev[act.actNumber],
                        }))
                      }
                    >
                      {isEditing ? (
                        <>
                          <Check size={13} /> Done
                        </>
                      ) : (
                        <>
                          <Edit3 size={13} /> Edit
                        </>
                      )}
                    </button>
                  </div>

                  {!isEditing ? (
                    <div className="bm-arc-read-body">
                      <h4>{act.chapterTitle}</h4>
                      <p>{act.polishedBeat1}</p>
                      <p>{act.polishedBeat2}</p>
                      {act.pullQuote && <blockquote>{act.pullQuote}</blockquote>}
                    </div>
                  ) : (
                    <div className="bm-arc-edit-fields">
                      <label className="ks-field">
                        <span>Chapter Title</span>
                        <input
                          type="text"
                          value={act.chapterTitle}
                          onChange={(e) =>
                            handlePatchArcAct(act.actNumber, {
                              chapterTitle: e.target.value,
                            })
                          }
                        />
                      </label>

                      <div className="bm-arc-beats-row">
                        <label className="ks-field">
                          <span>Opening Page</span>
                          <textarea
                            rows={4}
                            value={act.polishedBeat1}
                            onChange={(e) =>
                              handlePatchArcAct(act.actNumber, {
                                polishedBeat1: e.target.value,
                              })
                            }
                          />
                        </label>
                        <label className="ks-field">
                          <span>Closing Page</span>
                          <textarea
                            rows={4}
                            value={act.polishedBeat2}
                            onChange={(e) =>
                              handlePatchArcAct(act.actNumber, {
                                polishedBeat2: e.target.value,
                              })
                            }
                          />
                        </label>
                      </div>

                      <label className="ks-field">
                        <span>Pull Quote</span>
                        <input
                          type="text"
                          value={act.pullQuote}
                          onChange={(e) =>
                            handlePatchArcAct(act.actNumber, {
                              pullQuote: e.target.value,
                            })
                          }
                        />
                      </label>

                      <div>
                        <button
                          type="button"
                          className="ks-btn ks-btn-ghost ks-btn-xs"
                          onClick={() =>
                            setExpandedSceneActs((prev) => ({
                              ...prev,
                              [act.actNumber]: !prev[act.actNumber],
                            }))
                          }
                        >
                          {showScenes ? (
                            <>
                              Hide Artwork Direction <ChevronUp size={13} />
                            </>
                          ) : (
                            <>
                              Artwork Direction <ChevronDown size={13} />
                            </>
                          )}
                        </button>
                      </div>

                      {showScenes && (
                        <div className="bm-arc-scene-prompts">
                          <label className="ks-field">
                            <span>Main Scene Direction</span>
                            <textarea
                              rows={2}
                              value={act.heroScenePrompt}
                              onChange={(e) =>
                                handlePatchArcAct(act.actNumber, {
                                  heroScenePrompt: e.target.value,
                                })
                              }
                            />
                          </label>
                          <label className="ks-field">
                            <span>Companion Scene Direction</span>
                            <textarea
                              rows={2}
                              value={act.companionScenePrompt}
                              onChange={(e) =>
                                handlePatchArcAct(act.actNumber, {
                                  companionScenePrompt: e.target.value,
                                })
                              }
                            />
                          </label>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {/* Compact Photo Strip before Illustrating */}
          <div className="bm-arc-photo-strip">
            <div>
              <strong>Inspiration Photos ({memoryPhotos.length})</strong>
              <p>
                Used to inspire your {activeArtTheme.name} illustrations.
              </p>
            </div>
            <div className="bm-arc-photo-actions">
              {memoryPhotos.slice(0, 6).map((m) =>
                previewUrls[m.assetId] ? (
                  <img
                    key={m.id}
                    src={previewUrls[m.assetId]}
                    alt="Inspiration photo"
                    className="bm-arc-mini-thumb"
                  />
                ) : null
              )}
              <button
                type="button"
                className="ks-btn ks-btn-secondary ks-btn-xs"
                onClick={() => fileInputRef.current?.click()}
              >
                <ImagePlus size={14} /> Add Photos
              </button>
            </div>
          </div>

          {/* Footer */}
          <div className="bm-arc-footer">
            <button
              type="button"
              className="ks-btn ks-btn-ghost"
              onClick={() => setActiveTab("chat")}
            >
              <ArrowLeft size={15} /> Back to Chat
            </button>

            <button
              id="approve-arc-illustrate-btn"
              type="button"
              className="ks-btn ks-btn-primary ks-btn-lg"
              disabled={isBuildingArc}
              onClick={() =>
                onApproveStoryArcAndIllustrate(interview.storyArc!)
              }
            >
              <BookOpen size={16} /> Illustrate My Book{" "}
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
