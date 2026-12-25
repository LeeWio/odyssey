"use client";

import dangerTriangleLinearIcon from "@iconify-icons/solar/danger-triangle-linear";
import { AlertDialog, Button, Modal, Spinner, TextArea, toast } from "@heroui/react";
import { useMediaQuery } from "@mantine/hooks";
import { Icon } from "@iconify/react";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import type { Editor, JSONContent } from "@tiptap/react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDebouncedCallback } from "use-debounce";

import {
  cleanEntryContext,
  entryContextChanged,
} from "@/lib/features/entry-context/entry-context-contract";
import { getApiErrorMessage } from "@/lib/api/errors";
import { getArticlePublicationProblems } from "./utils/publication-validation";
import { EditorMessages } from "./editor-messages";
import { RichText } from "@/components/rich-text/rich-text";
import { useWritingPosition } from "./extensions/writing/hooks/use-writing-position";
import { extractDocumentText } from "./utils/text-diff";
import { selectCurrentUser } from "@/lib/features/auth";
import { bindPersonalNotes } from "./extensions/writing/personal-notes";
import { ArticlePreview } from "./article-preview";
import { PublicationChecks } from "./publication-checks";
import { RevisionBlockChanges, RevisionInlineDiff } from "./revision-history-dialog";
import { useDraftRecovery } from "./use-draft-recovery";
import { useEditorViewport } from "./use-editor-viewport";
import { ArticleSettingsPanel } from "@/components/rich-text/article-settings-panel";
import { closeRichText, selectRichTextState } from "@/lib/features";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import {
  clearRichTextDraft,
  readRichTextDraft,
  sanitizePostData,
  type DraftPostData,
} from "./utils/editor-draft";
import {
  blocksArticleSave,
  EMPTY_DOC,
  getNodeMediaIssues,
  type MediaValidationIssue,
  getMediaValidationIssues,
  hasPendingMediaUploads,
  normalizeRichTextDocument,
  parseJSONContent,
  removeTemporaryMediaAttributes,
} from "./utils/document-normalizer";
import {
  useDiscardEditorDraftMutation,
  useSaveEditorDraftMutation,
  useCreatePostMutation,
  useGetEditorDraftQuery,
  useGetAdminPostByIdQuery,
  useUpdatePostMutation,
  type PostResponse,
  type PostEditorDraft,
  type PostRequest,
} from "@/lib/features/post";

const EMPTY_POST_DATA: Partial<PostRequest> = {
  status: "DRAFT",
  tagIds: [],
};

function toPostData(post: PostResponse): Partial<PostRequest> {
  return {
    title: post.title,
    slug: post.slug,
    content: post.content || "",
    summary: post.summary || "",
    status: post.status,
    coverImage: post.coverImage || "",
    shaderPreset: post.shaderPreset,
    entryContext: post.entryContext ?? undefined,
    music: post.music ?? null,
    isFeatured: post.isFeatured,
    categoryId: post.category?.id,
    seriesId: post.series?.id,
    seriesOrder: post.seriesOrder ?? 0,
    tagIds: post.tags?.map((tag) => tag.id) || [],
  };
}

function serializePostData(data: Partial<PostRequest>): string {
  return JSON.stringify({
    content: data.content || "",
    title: data.title?.trim() || "",
    slug: data.slug?.trim() || "",
    summary: data.summary || "",
    status: data.status || "DRAFT",
    coverImage: data.coverImage || "",
    shaderPreset: data.shaderPreset || null,
    entryContext: cleanEntryContext(data.entryContext ?? {}),
    music: data.music ?? null,
    isFeatured: Boolean(data.isFeatured),
    categoryId: data.categoryId ?? null,
    seriesId: data.seriesId ?? null,
    seriesOrder: data.seriesOrder ?? 0,
    tagIds: [...(data.tagIds || [])].sort((a, b) => a - b),
  });
}

function areMediaIssuesEqual(
  currentIssues: ReturnType<typeof getMediaValidationIssues>,
  nextIssues: ReturnType<typeof getMediaValidationIssues>
) {
  return (
    currentIssues.length === nextIssues.length &&
    currentIssues.every(
      (issue, index) =>
        issue.code === nextIssues[index]?.code && issue.nodeType === nextIssues[index]?.nodeType
    )
  );
}

export function RichTextModal() {
  const { isOpen, activeId, initialValue, isReadOnly } = useAppSelector(selectRichTextState);
  const account = useAppSelector(selectCurrentUser);
  return isOpen && activeId ? (
    <EditorMessages>
      <ArticleEditorSession
        key={JSON.stringify([account, activeId])}
        activeId={activeId}
        initialValue={initialValue}
        isReadOnly={isReadOnly}
      />
    </EditorMessages>
  ) : null;
}

function ArticleEditorSession({
  activeId,
  initialValue,
  isReadOnly,
}: {
  activeId: string;
  initialValue: JSONContent | null;
  isReadOnly: boolean;
}) {
  const dispatch = useAppDispatch();
  const t = useTranslations("EditorDraft");

  const compact = useMediaQuery("(width < 40rem)");
  const titleInput = useRef<HTMLInputElement>(null);
  const slugInput = useRef<HTMLInputElement>(null);
  const [slugMissing, setSlugMissing] = useState(false);
  const [titleMissing, setTitleMissing] = useState(false);
  const [musicPending, setMusicPending] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const editorRef = useRef<Editor | null>(null);
  const previewSelection = useRef<Editor["state"]["selection"] | null>(null);
  const editorScrollTop = useRef(0);
  const initialEditorDocumentRef = useRef<ProseMirrorNode | null>(null);
  const initialMusicRef = useRef<PostRequest["music"]>(undefined);
  const initialContextRef = useRef<Partial<PostRequest>["entryContext"]>(undefined);
  const initialPostDataRef = useRef(serializePostData(EMPTY_POST_DATA));
  const [isContentDirty, setIsContentDirty] = useState(false);
  const [isMetadataDirty, setIsMetadataDirty] = useState(false);
  const [isDiscardDialogOpen, setIsDiscardDialogOpen] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [legacyDraft, setLegacyDraft] = useState<{
    content: JSONContent;
    postData: DraftPostData;
  } | null>(null);
  const [draftReady, setDraftReady] = useState(false);
  const [draftState, setDraftState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [isFinalizing, setIsFinalizing] = useState(false);
  const draftRevisionRef = useRef<string | null>(null);
  const draftConflictRef = useRef(false);
  const [draftConflict, setDraftConflict] = useState(false);
  const [conflictReviewOpen, setConflictReviewOpen] = useState(false);
  const [reviewedDraft, setReviewedDraft] = useState<{ snapshot: PostEditorDraft | null } | null>(
    null
  );
  const [conflictLoading, setConflictLoading] = useState(false);
  const [conflictError, setConflictError] = useState(false);
  const savedDraftRef = useRef("");
  const draftRequestRef = useRef<Promise<boolean> | null>(null);
  const latestPostDataRef = useRef<DraftPostData>(EMPTY_POST_DATA);
  const [readyEditor, setReadyEditor] = useState<Editor | null>(null);
  useEditorViewport(readyEditor, compact);
  const [editorInstanceVersion, setEditorInstanceVersion] = useState(0);
  const [isPostDataReady, setIsPostDataReady] = useState(false);
  const [mediaIssues, setMediaIssues] = useState(() => getMediaValidationIssues(EMPTY_DOC));
  const [contentSchemaError, setContentSchemaError] = useState<{
    activeId: string;
    message: string;
  } | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const lastSaveStatusRef = useRef<PostRequest["status"]>("DRAFT");

  // Form State
  const [postData, setPostData] = useState<Partial<PostRequest>>(EMPTY_POST_DATA);

  // API Mutations
  const [createPost, { isLoading: isCreating }] = useCreatePostMutation();
  const [updatePost, { isLoading: isUpdating }] = useUpdatePostMutation();
  const [saveEditorDraft] = useSaveEditorDraftMutation();
  const [discardEditorDraft] = useDiscardEditorDraftMutation();
  const isExistingPost = /^[1-9]\d*$/.test(activeId);
  const supportsDraft = isExistingPost || activeId === "new";
  const isPending = isCreating || isUpdating || isFinalizing || musicPending;
  const hasContentSchemaError = contentSchemaError?.activeId === activeId;
  const recovery = useDraftRecovery(
    activeId,
    supportsDraft && !isReadOnly,
    readyEditor,
    latestPostDataRef,
    draftRevisionRef
  );
  const localCopy = draftReady && !hasContentSchemaError ? recovery.records?.[0] : undefined;
  const username = useAppSelector(selectCurrentUser);
  const noteBinding = useRef<ReturnType<typeof bindPersonalNotes> | null>(null);
  const notesId = JSON.stringify(["odyssey:notes:1", username, activeId]);
  useEffect(() => {
    if (
      !username ||
      !draftReady ||
      isReadOnly ||
      !readyEditor?.isEditable ||
      hasContentSchemaError ||
      localCopy
    )
      return;
    const binding = bindPersonalNotes(readyEditor, notesId);
    noteBinding.current = binding;
    return () => {
      binding.stop();
      noteBinding.current = null;
    };
  }, [notesId, username, draftReady, isReadOnly, readyEditor, hasContentSchemaError, localCopy]);
  useWritingPosition(readyEditor, activeId, draftReady && !hasContentSchemaError && !isReadOnly);

  // Fetch existing post data if activeId is a numeric string (existing ID)
  const {
    data: existingPost,
    isLoading: isFetching,
    refetch: refetchExistingPost,
  } = useGetAdminPostByIdQuery(Number(activeId), {
    skip: !isExistingPost,
  });
  const serverDraft = useGetEditorDraftQuery(activeId, {
    skip: !supportsDraft,
    refetchOnMountOrArgChange: true,
  });
  const existingContent = existingPost?.contentType === "JSON" ? existingPost.content : null;
  const existingDocument = useMemo(() => parseJSONContent(existingContent), [existingContent]);
  const existingContentIsEditable = !existingPost || existingDocument !== null;
  const editorContent = useMemo(() => {
    const source = postData.content || existingContent;
    if (!source) return initialValue ?? EMPTY_DOC;
    const parsed = source === existingContent ? existingDocument : parseJSONContent(source);
    return parsed?.content?.length ? parsed : EMPTY_DOC;
  }, [postData.content, existingContent, existingDocument, initialValue]);

  const markDraftConflict = (error: unknown) => {
    if (!error || typeof error !== "object" || !("status" in error) || error.status !== 409) {
      return false;
    }
    draftConflictRef.current = true;
    setDraftConflict(true);
    setReviewedDraft(null);
    return true;
  };

  const snapshotEditor = useCallback((editor: Editor, content: JSONContent = editor.getJSON()) => {
    const normalized = normalizeRichTextDocument(removeTemporaryMediaAttributes(content));
    return {
      content: normalized,
      postData: { ...latestPostDataRef.current, content: JSON.stringify(normalized) },
    };
  }, []);

  async function syncDraft(reviewed?: { snapshot: PostEditorDraft | null }) {
    if (!supportsDraft || !draftReady || hasContentSchemaError || !existingContentIsEditable)
      return false;
    while (draftRequestRef.current) await draftRequestRef.current;
    if (draftConflictRef.current && !reviewed) return false;

    const editor = editorRef.current;
    if (!editor || editor.isDestroyed) return false;
    const document = editor.state.doc;
    const content = editor.getJSON();
    if (hasPendingMediaUploads(content)) {
      setDraftState("error");
      return false;
    }

    const currentData = latestPostDataRef.current;
    const snapshot = snapshotEditor(editor, content);
    const postData = sanitizePostData(snapshot.postData) ?? {};
    const fingerprint = serializePostData(postData);
    if (!reviewed && fingerprint === savedDraftRef.current) {
      recovery.clear();
      setDraftState(draftRevisionRef.current ? "saved" : "idle");
      return true;
    }

    if (!entryContextChanged(postData.entryContext, initialContextRef.current)) {
      delete postData.entryContext;
    }
    setDraftState("saving");
    const request = saveEditorDraft({
      identifier: activeId,
      content: snapshot.content,
      postData,
      revision: reviewed ? (reviewed.snapshot?.revision ?? null) : draftRevisionRef.current,
    })
      .unwrap()
      .then(
        (draft) => {
          draftRevisionRef.current = draft.revision;
          savedDraftRef.current = fingerprint;
          draftConflictRef.current = false;
          setDraftConflict(false);
          clearRichTextDraft(activeId);
          if (
            !editor.isDestroyed &&
            editor.state.doc === document &&
            latestPostDataRef.current === currentData
          ) {
            recovery.clear();
            setDraftState("saved");
          }
          return true;
        },
        (error) => {
          markDraftConflict(error);
          setDraftState("error");
          return false;
        }
      );
    draftRequestRef.current = request;
    const result = await request;
    draftRequestRef.current = null;
    return result;
  }

  const scheduleDraft = useDebouncedCallback(() => void syncDraft(), 900);
  const scheduleAutosave = () => {
    if (!supportsDraft || !draftReady || isFinalizing || hasContentSchemaError || isReadOnly)
      return;
    recovery.changed();
    if (draftConflictRef.current) return;
    setDraftState("saving");
    scheduleDraft();
  };

  const updateMediaIssues = useDebouncedCallback((editor: Editor) => {
    if (editor.isDestroyed) return;

    const nextMediaIssues = getMediaValidationIssues(editor.getJSON());
    queueMicrotask(() => {
      if (editor.isDestroyed) return;
      setMediaIssues((currentIssues) =>
        areMediaIssuesEqual(currentIssues, nextMediaIssues) ? currentIssues : nextMediaIssues
      );
    });
  }, 200);

  const applyDraft = useCallback(
    (content: JSONContent, data: Partial<PostRequest>) => {
      const editor = editorRef.current;
      if (!editor) return false;
      try {
        editor
          .chain()
          .setMeta("addToHistory", false)
          .setContent(normalizeRichTextDocument(content), {
            emitUpdate: false,
            errorOnInvalidContent: true,
          })
          .run();
      } catch {
        setContentSchemaError({ activeId, message: t("unreadable") });
        return false;
      }
      const restoredData = {
        music: initialMusicRef.current,
        entryContext: initialContextRef.current,
        ...data,
      };
      latestPostDataRef.current = restoredData;
      setPostData(restoredData);
      setIsContentDirty(!initialEditorDocumentRef.current?.eq(editor.state.doc));
      setIsMetadataDirty(serializePostData(restoredData) !== initialPostDataRef.current);
      setMediaIssues(getMediaValidationIssues(editor.getJSON()));
      return true;
    },
    [activeId, t]
  );

  useEffect(() => {
    if (!readyEditor || !isPostDataReady || draftReady || legacyDraft || recovery.loading) return;
    if (supportsDraft && (serverDraft.isFetching || !serverDraft.isSuccess)) return;
    const editor = readyEditor;
    if (editor.isDestroyed) return;

    const current = serverDraft.currentData;
    const storedContent = current
      ? (parseJSONContent(current.postData.content) ?? parseJSONContent(current.content))
      : null;
    const initial = latestPostDataRef.current;
    const data = current?.revision
      ? { ...EMPTY_POST_DATA, ...sanitizePostData(current.postData) }
      : initial;
    const local = current?.revision ? null : readRichTextDraft(activeId);
    const baselineSnapshot = snapshotEditor(editor);
    const baseline = serializePostData(baselineSnapshot.postData);

    const timer = window.setTimeout(() => {
      if (editor.isDestroyed) return;
      savedDraftRef.current = baseline;
      if (current?.revision) {
        draftRevisionRef.current = current.revision;
        if (!storedContent || !applyDraft(storedContent, data)) {
          setContentSchemaError({ activeId, message: t("unreadable") });
          setDraftState("error");
          setDraftReady(true);
          return;
        }
        savedDraftRef.current = serializePostData(snapshotEditor(editor).postData);
        clearRichTextDraft(activeId);
        setDraftState("saved");
      } else if (supportsDraft && (local || storedContent)) {
        setLegacyDraft(
          local ?? (storedContent ? { content: storedContent, postData: data } : null)
        );
        return;
      }
      setDraftReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [
    activeId,
    applyDraft,
    draftReady,
    readyEditor,
    isPostDataReady,
    legacyDraft,
    recovery.loading,
    serverDraft.currentData,
    serverDraft.isFetching,
    serverDraft.isSuccess,
    snapshotEditor,
    supportsDraft,
    t,
  ]);

  // Initialize form with existing post data
  useEffect(() => {
    const nextPostData = existingPost
      ? toPostData(existingPost)
      : !isExistingPost
        ? EMPTY_POST_DATA
        : null;
    if (!nextPostData) return;

    initialMusicRef.current = nextPostData.music;
    initialContextRef.current = nextPostData.entryContext;
    initialPostDataRef.current = serializePostData(nextPostData);
    const timer = window.setTimeout(() => {
      latestPostDataRef.current = nextPostData;
      setPostData(nextPostData);
      setIsMetadataDirty(false);
      setIsPostDataReady(true);
    }, 0);

    return () => window.clearTimeout(timer);
  }, [existingPost, isExistingPost]);

  const isDirty = isContentDirty || isMetadataDirty;

  const handlePostDataChange = (nextPostData: Partial<PostRequest>) => {
    if (nextPostData.title?.trim()) setTitleMissing(false);
    if (nextPostData.slug?.trim()) setSlugMissing(false);
    latestPostDataRef.current = nextPostData;
    setPostData(nextPostData);
    setSaveError(null);
    setIsMetadataDirty(serializePostData(nextPostData) !== initialPostDataRef.current);
    scheduleAutosave();
  };

  useEffect(() => {
    return () => {
      scheduleDraft.cancel();
      updateMediaIssues.cancel();
    };
  }, [scheduleDraft, updateMediaIssues]);

  useEffect(() => {
    if (draftState !== "saving" && draftState !== "error" && !draftConflict) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    const online = () => scheduleDraft();
    window.addEventListener("beforeunload", beforeUnload);
    window.addEventListener("online", online);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      window.removeEventListener("online", online);
    };
  }, [draftConflict, draftState, scheduleDraft]);

  const closeEditor = () => {
    scheduleDraft.cancel();
    dispatch(closeRichText());
    setSettingsOpen(false);
    setIsDiscardDialogOpen(false);
    setConfirmClose(false);
    setSaveError(null);
  };

  const requestClose = async () => {
    if (isPending) return;
    if (!supportsDraft && isDirty) {
      setIsDiscardDialogOpen(true);
      return;
    }
    if (!draftReady || !supportsDraft || draftState === "idle" || draftState === "saved") {
      closeEditor();
      return;
    }
    setIsFinalizing(true);
    scheduleDraft.cancel();
    try {
      if (await syncDraft()) closeEditor();
      else setConfirmClose(true);
    } finally {
      setIsFinalizing(false);
    }
  };

  const discardChanges = async () => {
    if (isPending || draftConflictRef.current) return;
    setIsFinalizing(true);
    scheduleDraft.cancel();
    try {
      await draftRequestRef.current;
      if (supportsDraft) {
        await discardEditorDraft({
          identifier: activeId,
          revision: draftRevisionRef.current,
        }).unwrap();
      }
      if (activeId === "new") noteBinding.current?.finalize();
      recovery.clear();
      clearRichTextDraft(activeId);
      closeEditor();
    } catch {
      toast.danger(t("discardFailed"));
    } finally {
      setIsFinalizing(false);
    }
  };

  const resumeLegacyDraft = () => {
    if (!legacyDraft || !applyDraft(legacyDraft.content, legacyDraft.postData)) return;
    setLegacyDraft(null);
    setDraftReady(true);
    recovery.changed();
    if (draftConflictRef.current) return;
    setDraftState("saving");
    scheduleDraft();
  };

  const recoverCopy = () => {
    const editor = editorRef.current;
    if (!localCopy || !editor || editor.isDestroyed) return;
    try {
      editor.schema.nodeFromJSON(localCopy.content).check();
    } catch {
      toast.danger(t("badLocal"));
      return;
    }
    if (!applyDraft(localCopy.content, localCopy.postData)) return;
    recovery.take(localCopy);
    if (localCopy.revision !== draftRevisionRef.current) {
      // Until explicit review, subsequent backups must keep their original base.
      draftRevisionRef.current = localCopy.revision;
      markDraftConflict({ status: 409 });
      setDraftState("error");
    }
    scheduleAutosave();
  };

  const reviewServerDraft = async () => {
    setConflictReviewOpen(true);
    setReviewedDraft(null);
    setConflictError(false);
    setConflictLoading(true);
    try {
      const snapshot = await serverDraft.refetch().unwrap();
      setReviewedDraft({ snapshot });
    } catch {
      setConflictError(true);
    } finally {
      setConflictLoading(false);
    }
  };

  const copyLocalDraft = async () => {
    const editor = editorRef.current;
    if (!editor || editor.isDestroyed) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(snapshotEditor(editor), null, 2));
      toast.success(t("localDraftCopied"));
    } catch {
      toast.danger(t("copyDraftFailed"));
    }
  };

  const saveReviewedDraft = async () => {
    if (!reviewedDraft || isPending) return;
    setIsFinalizing(true);
    try {
      if (await syncDraft(reviewedDraft)) setConflictReviewOpen(false);
      else setConflictError(true);
    } finally {
      setIsFinalizing(false);
    }
  };

  const togglePreview = () => {
    const editor = editorRef.current;
    if (!editor || editor.isDestroyed) return;
    const scroller = editor.view.dom.closest<HTMLElement>('[data-slot="rich-text-editor-content"]');
    if (!preview) {
      editorScrollTop.current = scroller?.scrollTop ?? 0;
      previewSelection.current = editor.state.selection;
      setPreview(JSON.stringify(editor.getJSON()));
    } else {
      setPreview(null);
      requestAnimationFrame(() => {
        if (editor.isDestroyed) return;
        const saved = previewSelection.current;
        previewSelection.current = null;
        if (saved && saved.$from.doc === editor.state.doc && !saved.eq(editor.state.selection)) {
          editor.view.dispatch(editor.state.tr.setSelection(saved).setMeta("addToHistory", false));
        }
        if (editor.isEditable) editor.view.focus();
        if (scroller) scroller.scrollTop = editorScrollTop.current;
      });
    }
  };
  const toggleSettings = () => {
    const editor = editorRef.current;
    const scroller =
      editor && !editor.isDestroyed
        ? editor.view.dom.closest<HTMLElement>('[data-slot="rich-text-editor-content"]')
        : null;
    if (!settingsOpen) editorScrollTop.current = scroller?.scrollTop ?? 0;
    setSettingsOpen(!settingsOpen);
    if (settingsOpen && editor) {
      requestAnimationFrame(() => {
        if (editor.isDestroyed || !editor.isEditable || !editor.view.dom.checkVisibility()) return;
        editor.view.focus();
        if (scroller) scroller.scrollTop = editorScrollTop.current;
      });
    }
  };

  const locateMedia = (issue: MediaValidationIssue) => {
    setSettingsOpen(false);
    requestAnimationFrame(() => {
      const editor = editorRef.current;
      if (!editor || editor.isDestroyed) return;
      let target: number | undefined;
      editor.state.doc.descendants((node, pos) => {
        if (target !== undefined) return false;
        if (
          getNodeMediaIssues({ type: node.type.name, attrs: node.attrs }).some(
            (candidate) => candidate.code === issue.code && candidate.nodeType === issue.nodeType
          )
        ) {
          target = pos;
          return false;
        }
      });
      if (target !== undefined)
        editor.chain().setNodeSelection(target).focus().scrollIntoView().run();
      else editor.commands.focus();
    });
  };

  const reviewedDocument = useMemo(
    () =>
      conflictReviewOpen
        ? (parseJSONContent(reviewedDraft?.snapshot?.postData.content) ??
          parseJSONContent(reviewedDraft?.snapshot?.content))
        : null,
    [conflictReviewOpen, reviewedDraft]
  );
  const localDocument = useMemo(
    () =>
      reviewedDocument && readyEditor && !readyEditor.isDestroyed ? readyEditor.getJSON() : null,
    [reviewedDocument, readyEditor]
  );
  const reviewedText = reviewedDocument ? extractDocumentText(reviewedDocument) : null;
  const publicationError = (content: string | undefined) =>
    getArticlePublicationProblems(content).length ? t("publicationProblems") : null;

  const validatePublication = () => {
    const editor = editorRef.current;
    return publicationError(
      editor && !editor.isDestroyed
        ? snapshotEditor(editor).postData.content
        : latestPostDataRef.current.content
    );
  };

  const handleSave = async (statusOverride?: PostRequest["status"]) => {
    if (musicPending) return;
    if (draftConflictRef.current) {
      void reviewServerDraft();
      return;
    }
    const requestedStatus = statusOverride || postData.status || "DRAFT";
    lastSaveStatusRef.current = requestedStatus;
    setSaveError(null);
    if (hasContentSchemaError) {
      toast.danger(
        "This document is incompatible with the current editor schema and cannot be saved."
      );
      return;
    }

    if (!existingContentIsEditable) {
      toast.danger(
        "This article is not stored as a valid Tiptap JSON document and cannot be saved here."
      );
      return;
    }

    const editor = editorRef.current;
    if (!editor || editor.isDestroyed) {
      toast.warning("The editor is still loading. Try saving again in a moment.");
      return;
    }

    const content = editor.getJSON();
    const nextMediaIssues = getMediaValidationIssues(content);
    const blockingIssue =
      nextMediaIssues.find(blocksArticleSave) ??
      (requestedStatus === "PUBLISHED" ? nextMediaIssues[0] : undefined);
    if (blockingIssue) {
      setMediaIssues(nextMediaIssues);
      return;
    }

    const title = postData.title?.trim();
    const slug = postData.slug?.trim();
    if (!title) {
      setTitleMissing(true);
      titleInput.current?.focus();
      return;
    }
    if (!slug) {
      setSlugMissing(true);
      slugInput.current?.focus();
      return;
    }

    const { postData: draftData } = snapshotEditor(editor, content);
    delete draftData.translations;
    const payload: PostRequest = {
      ...draftData,
      entryContext: entryContextChanged(draftData.entryContext, initialContextRef.current)
        ? cleanEntryContext(draftData.entryContext)
        : undefined,
      title,
      slug,
      contentType: "JSON",
      status: requestedStatus,
    };

    if (requestedStatus === "PUBLISHED") {
      const error = publicationError(payload.content);
      if (error) {
        toast.warning(error);
        return;
      }
    }

    setIsFinalizing(true);
    scheduleDraft.cancel();
    try {
      await draftRequestRef.current;
      if (draftConflictRef.current) return;
      const draftRevision = draftRevisionRef.current ?? "none";
      if (isExistingPost) {
        await updatePost({ id: Number(activeId), body: payload, draftRevision }).unwrap();
      } else {
        const created = await createPost({ body: payload, draftRevision }).unwrap();
        if (activeId === "new" && created?.id)
          noteBinding.current?.finalize(
            JSON.stringify(["odyssey:notes:1", username, String(created.id)])
          );
      }
      recovery.clear();
      clearRichTextDraft(activeId);
      closeEditor();
    } catch (error) {
      if (!markDraftConflict(error)) {
        setSaveError(getApiErrorMessage(error, t("saveFailureDetail")));
        scheduleAutosave();
      } else {
        setDraftState("error");
      }
    } finally {
      setIsFinalizing(false);
    }
  };

  const handleRevisionRestored = async () => {
    clearRichTextDraft(activeId);
    scheduleDraft.cancel();
    setIsContentDirty(false);
    setIsMetadataDirty(false);
    setSaveError(null);
    setReadyEditor(null);
    setEditorInstanceVersion((version) => version + 1);
    await refetchExistingPost();
  };

  return (
    <>
      <Modal>
        <Modal.Backdrop
          className="max-sm:top-(--editor-viewport-top,0px)"
          isDismissable={false}
          isKeyboardDismissDisabled={isPending}
          isOpen
          onOpenChange={(nextIsOpen) => {
            if (!nextIsOpen) {
              if (preview) togglePreview();
              else void requestClose();
            }
          }}
        >
          <Modal.Container
            size={compact ? "full" : "cover"}
            data-writing-inactive={settingsOpen || preview ? "" : undefined}
          >
            <Modal.Dialog
              aria-label={t(isExistingPost ? "editArticle" : "createArticle")}
              className="max-w-7xl"
            >
              <Modal.Header className="flex-row flex-wrap items-center justify-between">
                <Modal.Heading className="min-w-0 truncate">
                  {settingsOpen
                    ? t("articleSettings")
                    : t(isExistingPost ? "editArticle" : "createArticle")}
                </Modal.Heading>
                <div className="flex shrink-0 items-center gap-1">
                  {!settingsOpen && (
                    <Button
                      size="sm"
                      variant="tertiary"
                      isDisabled={!draftReady || isPending || hasContentSchemaError}
                      onPress={togglePreview}
                    >
                      {t(preview ? "backToEditor" : "preview")}
                    </Button>
                  )}
                  {!preview && (
                    <Button
                      size="sm"
                      variant="secondary"
                      isDisabled={isPending}
                      aria-expanded={settingsOpen}
                      onPress={toggleSettings}
                    >
                      {t(settingsOpen ? "backToEditor" : "openSettings")}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    isDisabled={isPending}
                    aria-label={t("close")}
                    onPress={() => void requestClose()}
                  >
                    {t("closeShort")}
                  </Button>
                </div>
              </Modal.Header>

              <Modal.Body className="relative overflow-hidden">
                {serverDraft.isError && !draftReady ? (
                  <div className="flex h-full flex-col items-center justify-center gap-3">
                    <p role="alert">{t("loadFailed")}</p>
                    <Button onPress={() => void serverDraft.refetch()} size="sm">
                      {t("retry")}
                    </Button>
                  </div>
                ) : isFetching || (supportsDraft && !draftReady && serverDraft.isFetching) ? (
                  <div className="flex h-full w-full items-center justify-center">
                    <Spinner size="lg" />
                  </div>
                ) : !existingContentIsEditable ? (
                  <div className="text-muted flex h-full w-full items-center justify-center p-8 text-center">
                    This article does not contain a valid Tiptap JSON document. It cannot be edited
                    with this editor.
                  </div>
                ) : (
                  <div className="flex h-full w-full overflow-hidden">
                    <div
                      className={
                        settingsOpen || preview
                          ? "hidden"
                          : "relative flex h-full w-full min-w-0 flex-col"
                      }
                    >
                      <div className="relative min-h-0 flex-1">
                        <RichText
                          key={`${activeId}-${existingPost?.updatedAt || "new"}-${editorInstanceVersion}`}
                          content={editorContent}
                          isReadOnly={isReadOnly}
                          isDisabled={
                            hasContentSchemaError || (supportsDraft && !draftReady) || isPending
                          }
                          showTableOfContents
                          onReady={(editor) => {
                            editorRef.current = editor;
                            initialEditorDocumentRef.current = editor.state.doc;
                            const content = editor.getJSON();
                            queueMicrotask(() => {
                              if (editor.isDestroyed) return;
                              setIsContentDirty(false);
                              setMediaIssues(getMediaValidationIssues(content));
                              setReadyEditor(editor);
                            });
                          }}
                          onContentError={(error) => {
                            setContentSchemaError({
                              activeId: activeId || "unknown",
                              message: error.message,
                            });
                          }}
                          onUpdate={(editor) => {
                            setSaveError(null);
                            scheduleAutosave();
                            updateMediaIssues(editor);

                            queueMicrotask(() => {
                              if (editor.isDestroyed) return;
                              setIsContentDirty(
                                initialEditorDocumentRef.current
                                  ? !initialEditorDocumentRef.current.eq(editor.state.doc)
                                  : true
                              );
                            });
                          }}
                        />
                      </div>
                      {hasContentSchemaError && (
                        <div className="bg-background/95 absolute inset-0 z-20 flex items-center justify-center p-8 text-center backdrop-blur-sm">
                          <div className="max-w-lg space-y-3">
                            <Icon
                              icon={dangerTriangleLinearIcon}
                              className="text-danger mx-auto size-8"
                            />
                            <h2 className="text-foreground text-base font-semibold">
                              This document cannot be safely edited
                            </h2>
                            <p className="text-muted text-sm">
                              Its JSON content is incompatible with the active editor schema. No
                              changes can be saved, so unsupported content is not overwritten.
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                    {preview && (
                      <div className="h-full min-w-0 flex-1">
                        <ArticlePreview
                          content={preview}
                          title={postData.title}
                          summary={postData.summary}
                        />
                      </div>
                    )}
                    <ArticleSettingsPanel
                      checks={
                        settingsOpen && readyEditor && !readyEditor.isDestroyed ? (
                          <PublicationChecks
                            editor={readyEditor}
                            back={() => setSettingsOpen(false)}
                          />
                        ) : null
                      }
                      data={postData}
                      musicPending={musicPending}
                      onMusicPending={setMusicPending}
                      onMusicChange={(music) =>
                        handlePostDataChange({ ...latestPostDataRef.current, music })
                      }
                      isDisabled={
                        isCreating ||
                        isUpdating ||
                        isFinalizing ||
                        hasContentSchemaError ||
                        (supportsDraft && !draftReady)
                      }
                      isWorkflowDisabled={
                        isPending ||
                        hasContentSchemaError ||
                        isDirty ||
                        draftState !== "idle" ||
                        draftConflict
                      }
                      isExistingPost={isExistingPost}
                      isOpen={settingsOpen}
                      isPending={isPending}
                      mediaIssue={mediaIssues.find(blocksArticleSave) ?? mediaIssues[0]}
                      onLocateMedia={locateMedia}
                      titleMissing={titleMissing}
                      titleInput={titleInput}
                      slugMissing={slugMissing}
                      slugInput={slugInput}
                      postId={isExistingPost ? Number(activeId) : undefined}
                      saveError={saveError}
                      scheduledAt={existingPost?.scheduledAt ?? undefined}
                      onChange={handlePostDataChange}
                      onRetrySave={() => void handleSave(lastSaveStatusRef.current)}
                      onSave={(status) => void handleSave(status)}
                      onWorkflowCompleted={handleRevisionRestored}
                      validatePublication={validatePublication}
                    />
                  </div>
                )}
              </Modal.Body>
              {supportsDraft && (draftConflict || (draftReady && draftState !== "idle")) ? (
                <Modal.Footer className="justify-between">
                  <p role="status" className="text-muted text-sm">
                    {draftConflict
                      ? t("conflict")
                      : draftReady && draftState !== "idle"
                        ? t(draftState)
                        : null}
                    {recovery.stored && draftState !== "saved" && (
                      <span className="block">{t("localOnly")}</span>
                    )}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {draftConflict ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onPress={() => void reviewServerDraft()}
                      >
                        {t("reviewServerDraft")}
                      </Button>
                    ) : draftState === "error" ? (
                      <Button
                        size="sm"
                        variant="tertiary"
                        isDisabled={isPending}
                        onPress={() => void syncDraft()}
                      >
                        {t("retry")}
                      </Button>
                    ) : null}
                    {draftReady && draftState !== "idle" && !draftConflict ? (
                      <Button
                        size="sm"
                        variant="tertiary"
                        isDisabled={isPending}
                        onPress={() => setIsDiscardDialogOpen(true)}
                      >
                        {t("discard")}
                      </Button>
                    ) : null}
                  </div>
                </Modal.Footer>
              ) : null}
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>
      <Modal>
        <Modal.Backdrop isOpen={conflictReviewOpen} onOpenChange={setConflictReviewOpen}>
          <Modal.Container size="lg">
            <Modal.Dialog aria-label={t("reviewServerDraft")}>
              <Modal.Header>
                <Modal.Heading>{t("reviewServerDraft")}</Modal.Heading>
              </Modal.Header>
              <Modal.Body className="flex flex-col gap-4">
                <p className="text-muted">{t("conflictDescription")}</p>
                {conflictLoading && <Spinner aria-label={t("reviewServerDraft")} />}
                {conflictError && (
                  <Button variant="tertiary" onPress={() => void reviewServerDraft()}>
                    {t("refreshServerDraft")}
                  </Button>
                )}
                {reviewedText !== null && localDocument && (
                  <section className="grid gap-2 text-sm wrap-anywhere">
                    <h3 className="font-medium">{t("reviewChanges")}</h3>
                    <RevisionBlockChanges original={reviewedDocument} revised={localDocument} />
                    <RevisionInlineDiff
                      original={reviewedText}
                      revised={extractDocumentText(localDocument)}
                    />
                  </section>
                )}
                {reviewedDraft && (
                  <TextArea
                    aria-label={t("serverDraftContents")}
                    rows={10}
                    fullWidth
                    readOnly
                    value={
                      reviewedDraft.snapshot
                        ? reviewedText === null
                          ? JSON.stringify(reviewedDraft.snapshot, null, 2)
                          : [
                              reviewedDraft.snapshot.postData.title,
                              reviewedDraft.snapshot.postData.summary,
                              reviewedText,
                            ]
                              .filter(Boolean)
                              .join("\n\n")
                        : t("noServerDraft")
                    }
                  />
                )}
              </Modal.Body>
              <Modal.Footer>
                <Button slot="close" variant="tertiary">
                  {t("keepEditing")}
                </Button>
                <Button variant="secondary" onPress={() => void copyLocalDraft()}>
                  {t("copyLocalDraft")}
                </Button>
                <Button
                  variant="primary"
                  isDisabled={!reviewedDraft || conflictError}
                  isPending={isFinalizing}
                  onPress={() => void saveReviewedDraft()}
                >
                  {t("saveLocalVersion")}
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>
      {localCopy && (
        <AlertDialog>
          <AlertDialog.Backdrop isOpen isDismissable={false} isKeyboardDismissDisabled>
            <AlertDialog.Container>
              <AlertDialog.Dialog>
                <AlertDialog.Header>
                  <AlertDialog.Heading>{t("recoveryTitle")}</AlertDialog.Heading>
                </AlertDialog.Header>
                <AlertDialog.Body>
                  <p>{t("recoveryHint", { time: new Date(localCopy.savedAt).toLocaleString() })}</p>
                  {hasPendingMediaUploads(localCopy.content) && <p>{t("reselectFiles")}</p>}
                  <p className="text-muted line-clamp-3 text-sm wrap-anywhere">
                    {localCopy.postData.title}{" "}
                    {extractDocumentText(localCopy.content).slice(0, 180)}
                  </p>
                </AlertDialog.Body>
                <AlertDialog.Footer className="flex-wrap">
                  <Button variant="tertiary" onPress={closeEditor}>
                    {t("leaveLocal")}
                  </Button>
                  <Button variant="danger-soft" onPress={() => recovery.dismiss(localCopy)}>
                    {t("forgetLocal")}
                  </Button>
                  <Button onPress={recoverCopy}>{t("recover")}</Button>
                </AlertDialog.Footer>
              </AlertDialog.Dialog>
            </AlertDialog.Container>
          </AlertDialog.Backdrop>
        </AlertDialog>
      )}
      <AlertDialog>
        <AlertDialog.Backdrop
          isOpen={isDiscardDialogOpen || confirmClose || Boolean(legacyDraft)}
          onOpenChange={(open) => {
            if (!open && !legacyDraft && !isFinalizing) {
              setIsDiscardDialogOpen(false);
              setConfirmClose(false);
            }
          }}
          variant="blur"
        >
          <AlertDialog.Container>
            <AlertDialog.Dialog>
              <AlertDialog.Header>
                <AlertDialog.Icon status="danger" />
                <AlertDialog.Heading>
                  {t(
                    confirmClose
                      ? "closeUnsavedHeading"
                      : legacyDraft
                        ? "resumeHeading"
                        : "discardHeading"
                  )}
                </AlertDialog.Heading>
              </AlertDialog.Header>
              <AlertDialog.Body>
                <p>
                  {t(
                    confirmClose
                      ? "closeUnsavedDescription"
                      : legacyDraft
                        ? "resumeDescription"
                        : "discardDescription"
                  )}
                </p>
              </AlertDialog.Body>
              <AlertDialog.Footer>
                {legacyDraft ? (
                  <Button
                    size="sm"
                    variant="primary"
                    isDisabled={isPending}
                    onPress={resumeLegacyDraft}
                  >
                    {t("resume")}
                  </Button>
                ) : (
                  <Button slot="close" size="sm" variant="tertiary" isDisabled={isPending}>
                    {t("keepEditing")}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="danger"
                  isPending={isFinalizing}
                  onPress={confirmClose ? closeEditor : () => void discardChanges()}
                >
                  {t(confirmClose ? "closeUnsaved" : "discard")}
                </Button>
              </AlertDialog.Footer>
            </AlertDialog.Dialog>
          </AlertDialog.Container>
        </AlertDialog.Backdrop>
      </AlertDialog>
    </>
  );
}
