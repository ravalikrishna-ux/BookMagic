"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  Loader2,
  MessageCircleHeart,
  Send,
  Settings,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import {
  ActInput,
  BookEditorAction,
  BookPageSpec,
  CastMetadata,
  IllustrationThemeId,
  InterviewChatMessage,
  KeepsakeProject,
  LocalMediaAsset,
  getIllustrationTheme,
} from "@/lib/keepsakeTypes";
import { runLocalBookEditorFallback } from "@/lib/localInterviewFallback";
import {
  PRIMARY_CHAT_MODEL_LABEL,
  PRIMARY_IMAGE_MODEL_LABEL,
  PRIMARY_STORY_MODEL_LABEL,
} from "@/lib/models";
import type { BookEditorContext } from "@/lib/serverStoryChat";

interface BookEditAssistantProps {
  isOpen: boolean;
  onClose: () => void;
  project: KeepsakeProject;
  currentSpreadLabel: string;
  isCoverSpread: boolean;
  hasCoverImage: boolean;
  visiblePages: BookPageSpec[];
  mediaMeta: Record<string, LocalMediaAsset>;
  previewUrls: Record<string, string>;
  aiConnected: boolean;
  customApiKey?: string;
  onOpenSettings: () => void;
  onUpdateInterviewEditChat: (
    messages: InterviewChatMessage[],
    interactionId?: string | null
  ) => void;
  onEditCover: (options: {
    editInstruction?: string;
    customScenePrompt?: string;
    saveAsGlobalDirective?: boolean;
  }) => Promise<void>;
  onEditSlot: (
    pageNumber: number,
    slotId: string,
    options: {
      editInstruction?: string;
      customScenePrompt?: string;
      saveAsGlobalDirective?: boolean;
    }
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

function createEditMessageId(prefix: string): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${performance.now().toFixed(3).replace(".", "")}`;
}

const EDIT_QUICK_CHIPS = [
  "Remove my glasses",
  "Remove my glasses on all pages",
  "Warmer golden sunset lighting",
  "Make this page rhyme",
  "Make this page warmer",
];

export const BookEditAssistant: React.FC<BookEditAssistantProps> = ({
  isOpen,
  onClose,
  project,
  currentSpreadLabel,
  isCoverSpread,
  hasCoverImage,
  visiblePages,
  mediaMeta,
  previewUrls,
  aiConnected,
  customApiKey,
  onOpenSettings,
  onUpdateInterviewEditChat,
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
  const [pendingBulk, setPendingBulk] = useState<PendingBulkDirective | null>(
    null
  );
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const artTheme = getIllustrationTheme(project.cast.illustrationThemeId);
  const visualDirectives = project.cast.visualDirectives || [];

  const editMessages = useMemo<InterviewChatMessage[]>(() => {
    const saved = project.interview?.editMessages;
    if (saved && saved.length > 0) return saved;
    return [
      {
        id: "editor-welcome",
        role: "assistant",
        content: `Hi! Tell me any edit you'd like — from visual tweaks like "remove my glasses" (${PRIMARY_IMAGE_MODEL_LABEL}) to story rewrites (${PRIMARY_STORY_MODEL_LABEL}).`,
        createdAt: new Date().toISOString(),
        quickReplies: [
          "Remove my glasses",
          "Make this page warmer",
          "Remove my glasses on all pages",
        ],
      },
    ];
  }, [project.interview?.editMessages]);

  useEffect(() => {
    if (isOpen) {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [isOpen, editMessages.length, executingLabel]);

  if (!isOpen) return null;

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
    hasCoverImage,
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

  const executeAction = async (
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
      return `Saved rule across book: "${directive}"`;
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
        setExecutingLabel(
          `Editing Front Cover with ${PRIMARY_IMAGE_MODEL_LABEL}...`
        );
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
        setExecutingLabel(
          `Editing Page ${targetPage.pageNumber} with ${PRIMARY_IMAGE_MODEL_LABEL}...`
        );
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

      setExecutingLabel(
        `Rewriting Page ${targetPage.pageNumber} with ${PRIMARY_STORY_MODEL_LABEL}...`
      );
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
            kicker: targetPage.kicker,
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
      return `Page ${targetPage.pageNumber} rewritten by ${PRIMARY_STORY_MODEL_LABEL}`;
    }

    if (action.type === "edit_story_arc") {
      const actNum = action.targetActNumber || visiblePages[0]?.actNumber || 1;
      const targetAct = project.acts[actNum - 1];
      if (!targetAct || !action.storyEditInstruction) return null;

      setExecutingLabel(
        `Revising Act ${actNum} with ${PRIMARY_STORY_MODEL_LABEL}...`
      );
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
        throw new Error(data?.error || "Could not revise story act.");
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
      return `Act ${actNum} revised by ${PRIMARY_STORY_MODEL_LABEL}`;
    }

    if (action.type === "update_cast" && action.castPatch) {
      onUpdateCast(action.castPatch);
      return "Book details updated";
    }

    if (action.type === "switch_art_theme" && action.illustrationThemeId) {
      onReillustrateWithTheme(action.illustrationThemeId);
      return `Switching book art to ${getIllustrationTheme(action.illustrationThemeId).name}`;
    }

    return null;
  };

  const handleSend = async (overrideText?: string) => {
    const clean = (overrideText ?? inputText).trim();
    if (!clean || isSending) return;

    if (!overrideText) setInputText("");
    setErrorMsg(null);
    setPendingBulk(null);
    setIsSending(true);

    const userMsg: InterviewChatMessage = {
      id: createEditMessageId("ed-user"),
      role: "user",
      content: clean,
      createdAt: new Date().toISOString(),
    };

    const nextHistory = [...editMessages, userMsg];
    onUpdateInterviewEditChat(
      nextHistory,
      project.interview?.editInteractionId
    );

    try {
      const bookContext = buildBookContext();

      if (!aiConnected) {
        await new Promise((r) => setTimeout(r, 200));
        const local = runLocalBookEditorFallback(
          clean,
          bookContext,
          visiblePages
        );
        const assistantId = createEditMessageId("ed-ai");
        let actionLabel: string | undefined;

        if (local.action.type === "edit_all_illustrations") {
          const directive =
            local.action.visualDirectiveToSave ||
            local.action.visualEditInstruction ||
            clean;
          onApplyVisualDirectiveGlobally(directive, false);
          setPendingBulk({
            messageId: assistantId,
            directive,
            editInstruction: directive,
          });
          actionLabel = `Saved visual rule: "${directive}"`;
        } else if (local.action.type === "add_visual_directive") {
          const directive = local.action.visualDirectiveToSave || clean;
          onApplyVisualDirectiveGlobally(directive, false);
          actionLabel = `Saved visual rule: "${directive}"`;
        }

        const assistantMsg: InterviewChatMessage = {
          id: assistantId,
          role: "assistant",
          content: local.reply,
          createdAt: new Date().toISOString(),
          quickReplies: local.quickReplies,
          actionLabel,
          model: "preview-editor",
        };
        onUpdateInterviewEditChat(
          [...nextHistory, assistantMsg],
          project.interview?.editInteractionId
        );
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
          userMessage: clean,
          history: editMessages.slice(-16).map((m) => ({
            role: m.role,
            content: m.content,
          })),
          bookContext,
          previousInteractionId: project.interview?.editInteractionId || null,
          apiKey: customApiKey?.trim() || undefined,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data?.error || `Edit Assistant failed (HTTP ${res.status}).`
        );
      }

      const assistantId = createEditMessageId("ed-ai");
      const action: BookEditorAction = data.action || { type: "none" };

      const baseAssistantMsg: InterviewChatMessage = {
        id: assistantId,
        role: "assistant",
        content: data.reply || "Got it — applying your edit now.",
        createdAt: new Date().toISOString(),
        quickReplies: Array.isArray(data.quickReplies) ? data.quickReplies : [],
        model: data.model,
      };

      const withReply = [...nextHistory, baseAssistantMsg];
      onUpdateInterviewEditChat(
        withReply,
        data.interactionId || project.interview?.editInteractionId
      );

      const actionLabel = await executeAction(action, assistantId);
      if (actionLabel) {
        onUpdateInterviewEditChat(
          withReply.map((m) =>
            m.id === assistantId ? { ...m, actionLabel } : m
          ),
          data.interactionId || project.interview?.editInteractionId
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not complete that edit."
      );
    } finally {
      setExecutingLabel(null);
      setIsSending(false);
    }
  };

  const firstVisibleSlotPage = visiblePages.find(
    (p) => p.photoSlots.length > 0
  );

  return (
    <div
      className="bm-edit-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Chat to Edit Storybook"
      onClick={onClose}
    >
      <aside
        className="bm-edit-drawer"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bm-edit-drawer-header">
          <div className="bm-edit-drawer-title">
            <span className="bm-chat-avatar is-sm">
              <MessageCircleHeart size={15} />
            </span>
            <div>
              <div className="bm-chat-title-row">
                <h3>Chat to Edit Book</h3>
                <span className="bm-model-pill">{PRIMARY_CHAT_MODEL_LABEL}</span>
              </div>
              <span className="bm-edit-context-pill">
                Viewing: <strong>{currentSpreadLabel}</strong> &middot;{" "}
                {artTheme.name}
              </span>
            </div>
          </div>

          <button
            type="button"
            className="bm-icon-btn"
            aria-label="Close edit assistant"
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        {/* Active visual rules strip */}
        {visualDirectives.length > 0 && (
          <div className="bm-edit-rules-strip">
            <span className="bm-mini-label">Active Visual Rules:</span>
            <div className="bm-directive-list">
              {visualDirectives.map((rule) => (
                <span key={rule} className="bm-directive-chip is-compact">
                  {rule}
                </span>
              ))}
            </div>
          </div>
        )}

        {!aiConnected && (
          <div className="bm-edit-key-note">
            <span>Connect a Gemini API key for live AI image &amp; text edits.</span>
            <button
              type="button"
              className="ks-btn ks-btn-secondary ks-btn-xs"
              onClick={onOpenSettings}
            >
              <Settings size={12} /> Settings
            </button>
          </div>
        )}

        <div className="bm-edit-drawer-body">
          {editMessages.map((msg) => (
            <div
              key={msg.id}
              className={`bm-chat-msg-row ${
                msg.role === "user" ? "is-user" : "is-assistant"
              }`}
            >
              <div className={`bm-chat-bubble is-${msg.role}`}>
                <p>{msg.content}</p>
                {msg.actionLabel && (
                  <span className="bm-edit-done-chip">
                    <Check size={11} /> {msg.actionLabel}
                  </span>
                )}
              </div>

              {pendingBulk && pendingBulk.messageId === msg.id && (
                <div className="bm-edit-action-card">
                  <strong>
                    <Wand2 size={13} /> Re-illustrate all 12 spreads with:
                  </strong>
                  <span>&ldquo;{pendingBulk.directive}&rdquo;</span>
                  <div className="bm-edit-action-card-btns">
                    <button
                      type="button"
                      className="ks-btn ks-btn-primary ks-btn-xs"
                      onClick={() => {
                        const bulk = pendingBulk;
                        setPendingBulk(null);
                        onApplyVisualDirectiveGlobally(bulk.directive, true);
                      }}
                    >
                      <Sparkles size={12} /> Re-illustrate All 12 Pages Now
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
                msg.quickReplies &&
                msg.quickReplies.length > 0 &&
                !isSending && (
                  <div className="bm-chat-quick-replies">
                    {msg.quickReplies.map((qr) => (
                      <button
                        key={qr}
                        type="button"
                        className="ks-chip"
                        onClick={() => void handleSend(qr)}
                      >
                        {qr}
                      </button>
                    ))}
                  </div>
                )}
            </div>
          ))}

          {(isSending || executingLabel) && (
            <div className="bm-chat-msg-row is-assistant">
              <div className="bm-chat-bubble is-assistant is-typing">
                <Loader2 size={14} className="ks-spin" />
                <span>{executingLabel || "Thinking..."}</span>
              </div>
            </div>
          )}

          <div ref={chatEndRef} />
        </div>

        {errorMsg && (
          <div className="ks-inline-alert" style={{ margin: "0 14px 8px" }}>
            <AlertTriangle size={14} /> <span>{errorMsg}</span>
          </div>
        )}

        <div className="bm-edit-drawer-footer">
          <div className="bm-edit-quick-bar">
            {EDIT_QUICK_CHIPS.map((chip) => (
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

          <form
            className="bm-chat-composer is-compact"
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend();
            }}
          >
            <input
              id="book-edit-chat-input"
              type="text"
              value={inputText}
              placeholder="e.g. Remove my glasses, or make this page rhyme..."
              onChange={(e) => setInputText(e.target.value)}
            />
            <button
              id="book-edit-chat-send-btn"
              type="submit"
              className="ks-btn ks-btn-primary ks-btn-xs"
              disabled={isSending || !inputText.trim()}
            >
              <Send size={14} /> Apply
            </button>
          </form>
        </div>
      </aside>
    </div>
  );
};
