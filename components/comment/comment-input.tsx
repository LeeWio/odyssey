"use client";

import xmarkIcon from "@iconify-icons/gravity-ui/xmark";
import { ArrowUp, Paperclip } from "@/components/icons/gravity";
import { Icon } from "@iconify/react";

import {
  Alert,
  Avatar,
  Button,
  Description,
  Form,
  Input,
  Label,
  Modal,
  Popover,
  TextArea,
  TextField,
  Typography,
} from "@heroui/react";
import {
  ChatAttachment,
  ChatAttachmentGroup,
  ChatAttachmentInput,
  PromptInput,
  PromptSuggestion,
} from "@heroui-pro/react";
import { useTranslations } from "next-intl";
import type React from "react";
import { useEffect, useId, useRef, useState } from "react";
import { UserAvatar } from "@/components/user-avatar";
import { selectUserEmail } from "@/lib/features/auth";
import { setLoginOpen } from "@/lib/features/ui";
import { useGetCurrentUserQuery } from "@/lib/features/user";
import { useAppDispatch, useAppSelector } from "@/lib/hooks";
import { commentDebug } from "@/lib/comment-debug";
import { CommentComposerEditor } from "./lazy-comment-composer-editor";
import { parseCommentDocument, serializeCommentDocument } from "./comment-document";
import { useCommentContext } from "./context/comment-context";
import { useCommentDraft } from "./hooks/use-comment-draft";
import { emailAvatarUrl, resolveStoredAvatar } from "@/lib/features/user/user-avatar";
import type { GuestCommentIdentity } from "./hooks/use-comment-mutations";
import { isCommentComposerSubmitTarget, resolveGuestCommentIdentity } from "./utils/guest-identity";

function SignatureAvatarImage({
  name,
  avatar,
  email,
}: {
  name: string;
  avatar?: string | null;
  email?: string | null;
}) {
  const stored = resolveStoredAvatar(avatar);
  const [emailSrc, setEmailSrc] = useState<string | null>(null);
  const src = stored ?? emailSrc;

  useEffect(() => {
    if (stored || !email) return;
    let cancelled = false;
    void emailAvatarUrl(email).then((url) => {
      if (!cancelled) setEmailSrc(url);
    });
    return () => {
      cancelled = true;
    };
  }, [stored, email]);

  if (!src) return null;
  return <Avatar.Image alt={name} referrerPolicy="no-referrer" src={src} />;
}

interface CommentInputProps {
  replyId?: number | null;
  replyTo?: string;
  isOpen?: boolean;
  hideTrigger?: boolean;
  /** Render the composer fields for a parent sheet. The sheet owns heading and footer. */
  embedded?: boolean;
  renderEmbedded?: (parts: {
    signature: React.ReactNode;
    editor: React.ReactNode;
    canSubmit: boolean;
    isSubmitting: boolean;
  }) => React.ReactNode;
  formId?: string;
  /** Closes the owning nested sheet after a successful embedded submit. */
  onSubmitted?: () => void;
  onOpenChange?: (isOpen: boolean) => void;
  onAuthenticationRequired?: () => void;
  onSubmit: (content: string, guest?: GuestCommentIdentity) => Promise<boolean>;
  placeholder?: string;
  submitButtonText?: string;
}

const COMMENT_SUGGESTION_KEYS = [
  "suggestionHighlight",
  "suggestionQuestion",
  "suggestionAngle",
  "suggestionNote",
] as const;

const GUEST_NAME_STORAGE_KEY = "odyssey:comment-guest-name";

type PendingAttachment = {
  id: string;
  mimeType?: string;
  name: string;
  src?: string;
};

function readStoredGuestName() {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(GUEST_NAME_STORAGE_KEY) ?? "";
}

function createAttachmentId(file: File) {
  return `${file.name}-${file.lastModified}-${
    globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)
  }`;
}

function revokeAttachmentUrl(attachment: PendingAttachment) {
  if (attachment.src?.startsWith("blob:")) URL.revokeObjectURL(attachment.src);
}

function CommentAttachmentPreviews({
  attachments,
  onRemove,
  removeLabel,
}: {
  attachments: PendingAttachment[];
  onRemove: (id: string) => void;
  removeLabel: string;
}) {
  if (!attachments.length) return null;

  return (
    <PromptInput.Attachments>
      <ChatAttachmentGroup>
        {attachments.map((file) => (
          <ChatAttachment key={file.id} mimeType={file.mimeType} name={file.name} src={file.src}>
            <ChatAttachment.Preview />
            <ChatAttachment.Remove aria-label={removeLabel} onPress={() => onRemove(file.id)} />
          </ChatAttachment>
        ))}
      </ChatAttachmentGroup>
    </PromptInput.Attachments>
  );
}

export function CommentInput({
  replyId = null,
  replyTo,
  isOpen,
  hideTrigger = false,
  embedded = false,
  renderEmbedded,
  formId: formIdProp,
  onSubmitted,
  onOpenChange,
  onAuthenticationRequired,
  onSubmit,
  placeholder,
  submitButtonText,
}: CommentInputProps) {
  const t = useTranslations("Comments");
  const resolvedPlaceholder = placeholder ?? t("shareThoughts");
  const resolvedSubmit = submitButtonText ?? t("postComment");
  const { postId, momentId, isGuestbook, isMoment, isAuthenticated, currentUser } =
    useCommentContext();
  const email = useAppSelector(selectUserEmail);
  const { data: currentUserProfile } = useGetCurrentUserQuery(undefined, {
    skip: !isAuthenticated,
  });
  const draftThreadKey = isGuestbook
    ? "guestbook"
    : isMoment
      ? `moment:${momentId}`
      : `post:${postId}`;
  const [content, setDraft, clearDraft, draftHydrated] = useCommentDraft(draftThreadKey, replyId);
  const [documentJson, setDocumentJson] = useState("");
  const [editorEmpty, setEditorEmpty] = useState<boolean | null>(null);
  const [submitFailed, setSubmitFailed] = useState(false);
  const documentJsonRef = useRef("");
  const editorEmptyRef = useRef<boolean | null>(null);
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const attachmentsRef = useRef<PendingAttachment[]>([]);
  const [preferGuest, setPreferGuest] = useState(false);
  const postAsGuest = !isAuthenticated || preferGuest;
  const [guestName, setGuestName] = useState(readStoredGuestName);
  const [guestEmail, setGuestEmail] = useState("");
  const [guestWebsite, setGuestWebsite] = useState("");
  const draftScope = `${draftThreadKey}:${replyId ?? "root"}`;
  const previousDraftScope = useRef(draftScope);
  const [internalOpen, setInternalOpen] = useState(false);
  const [pendingSubmission, setPendingSubmission] = useState<{ scope: string } | null>(null);
  const activeSubmission = useRef<{ scope: string } | null>(null);
  const isSubmitting = pendingSubmission?.scope === draftScope;
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const dispatch = useAppDispatch();
  const generatedFormId = useId();
  const formId = formIdProp ?? generatedFormId;
  const modalIsOpen = isOpen ?? internalOpen;
  const isReply = replyId !== null;
  const composerName = currentUser || t("anonymous");

  useEffect(() => {
    attachmentsRef.current = attachments;
  }, [attachments]);

  useEffect(() => {
    if (previousDraftScope.current !== draftScope) {
      previousDraftScope.current = draftScope;
      documentJsonRef.current = "";
      editorEmptyRef.current = null;
      setDocumentJson("");
      setEditorEmpty(null);
      setSubmitFailed(false);
    }
    return () => {
      // A previous thread's request may finish, but must not close this composer.
      activeSubmission.current = null;
      setAttachments((current) => {
        current.forEach(revokeAttachmentUrl);
        return [];
      });
    };
  }, [draftScope]);

  const clearAttachments = () => {
    setAttachments((current) => {
      current.forEach(revokeAttachmentUrl);
      return [];
    });
  };

  const handleFilesSelected = (files: File[]) => {
    setAttachments((current) => [
      ...current,
      ...files.map((file) => ({
        id: createAttachmentId(file),
        mimeType: file.type,
        name: file.name,
        src: file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined,
      })),
    ]);
  };

  const removeAttachment = (id: string) => {
    setAttachments((current) => {
      const removed = current.find((attachment) => attachment.id === id);
      if (removed) revokeAttachmentUrl(removed);
      return current.filter((attachment) => attachment.id !== id);
    });
  };

  const setModalOpen = (nextIsOpen: boolean) => {
    if (isOpen === undefined) setInternalOpen(nextIsOpen);
    onOpenChange?.(nextIsOpen);
  };

  const openComposer = () => {
    setModalOpen(true);
  };

  const handleChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    setDraft(event.target.value);
  };

  const submitComment = async (): Promise<boolean> => {
    const submittedDraft = embedded ? documentJsonRef.current || documentJson || content : content;
    const submissionContent = embedded ? submittedDraft : submittedDraft.trim();
    const empty = !submissionContent || (embedded && editorEmptyRef.current === true);
    commentDebug("input:submit-called", {
      replyId,
      isAuthenticated,
      postAsGuest,
      hasContent: !empty,
      isSubmitting,
    });

    const guest = resolveGuestCommentIdentity({
      isAuthenticated,
      postAsGuest,
      guestName,
      guestEmail,
      guestWebsite,
      anonymousLabel: t("anonymous"),
    });
    if (!isAuthenticated && !guest) {
      setModalOpen(false);
      onAuthenticationRequired?.();
      dispatch(setLoginOpen(true));
      return false;
    }

    if (empty || isSubmitting || activeSubmission.current?.scope === draftScope) return false;

    const submission = { scope: draftScope };
    activeSubmission.current = submission;
    setSubmitFailed(false);
    setPendingSubmission(submission);
    commentDebug("input:submit-start", { replyId, contentLength: submissionContent.length });
    try {
      const typedGuestName = guestName.trim();
      if (guest && typedGuestName) {
        window.localStorage.setItem(GUEST_NAME_STORAGE_KEY, typedGuestName);
      }
      const submitted = await onSubmit(submissionContent, guest);
      if (!submitted) {
        if (activeSubmission.current === submission) setSubmitFailed(true);
        commentDebug("input:submit-not-accepted", { replyId });
        return false;
      }
      commentDebug("input:submit-resolved", { replyId });
      if (clearDraft(submittedDraft) && activeSubmission.current === submission) {
        clearAttachments();
        setModalOpen(false);
        onSubmitted?.();
      }
      return true;
    } catch (error) {
      if (activeSubmission.current === submission) setSubmitFailed(true);
      commentDebug("input:submit-rejected", {
        replyId,
        error: error instanceof Error ? error.message : String(error),
      });
      console.error("Comment submission failed:", error);
      return false;
    } finally {
      if (activeSubmission.current === submission) activeSubmission.current = null;
      setPendingSubmission((current) => (current === submission ? null : current));
      commentDebug("input:submit-finally", { replyId });
    }
  };

  const handleFormSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    await submitComment();
  };

  const handleValueChange = (value: string) => {
    setDraft(value);
  };

  const applySuggestion = (suggestion: string) => {
    handleValueChange(suggestion);
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const heading = isReply && replyTo ? t("replyTo", { name: replyTo }) : t("writeComment");
  const description = isReply ? t("replyDescription") : t("writeDescription");
  const canSubmit = embedded
    ? editorEmpty === null
      ? Boolean(content.trim())
      : !editorEmpty
    : content.trim().length > 0;

  const signatureName = postAsGuest ? guestName.trim() || t("anonymous") : composerName;
  const signatureAvatar = postAsGuest ? undefined : currentUserProfile?.avatar;
  const signatureEmail = postAsGuest ? undefined : email;
  const signature = (
    <Popover>
      <Popover.Trigger aria-label={t("signComment")}>
        <span className="flex items-center gap-2">
          <Avatar size="sm" variant="soft">
            <SignatureAvatarImage
              name={signatureName}
              avatar={signatureAvatar}
              email={signatureEmail}
            />
            <Avatar.Fallback>{signatureName.trim().charAt(0).toUpperCase() || "U"}</Avatar.Fallback>
          </Avatar>
          <span className="flex min-w-0 flex-col items-start @max-[440px]/reading:hidden @min-[440px]/reading:max-w-24">
            <Typography
              className="@min-[440px]/reading:max-w-full @min-[440px]/reading:truncate"
              type="body-sm"
            >
              {signatureName}
            </Typography>
          </span>
        </span>
      </Popover.Trigger>
      <Popover.Content
        className="w-72"
        isNonModal
        offset={10}
        placement="bottom start"
        shouldCloseOnInteractOutside={(element) => !isCommentComposerSubmitTarget(element)}
      >
        <Popover.Dialog>
          <Popover.Heading>
            <div className="flex items-center gap-3">
              <Avatar variant="soft">
                <SignatureAvatarImage
                  name={signatureName}
                  avatar={signatureAvatar}
                  email={signatureEmail}
                />
                <Avatar.Fallback>
                  {signatureName.trim().charAt(0).toUpperCase() || "U"}
                </Avatar.Fallback>
              </Avatar>
              <span>{signatureName}</span>
            </div>
          </Popover.Heading>
          <div className="mt-3 flex flex-col gap-3">
            {isAuthenticated ? (
              <Button
                size="sm"
                variant={postAsGuest ? "secondary" : "primary"}
                onPress={() => setPreferGuest(false)}
              >
                {t("useAccount", { name: composerName })}
              </Button>
            ) : (
              <Button size="sm" variant="secondary" onPress={() => dispatch(setLoginOpen(true))}>
                {t("signInToPost")}
              </Button>
            )}
            <TextField
              name="guestName"
              value={guestName}
              onFocus={() => setPreferGuest(true)}
              onChange={(value) => {
                setGuestName(value);
                setPreferGuest(true);
              }}
            >
              <Label>{t("anonymous")}</Label>
              <Input maxLength={32} placeholder={t("guestNamePlaceholder")} variant="secondary" />
            </TextField>
            <TextField name="guestEmail" type="email" value={guestEmail} onChange={setGuestEmail}>
              <Label>{t("guestEmail")}</Label>
              <Input
                maxLength={120}
                placeholder={t("guestEmailPlaceholder")}
                type="email"
                variant="secondary"
              />
              <Description>{t("guestEmailHint")}</Description>
            </TextField>
            <TextField
              name="guestWebsite"
              type="url"
              value={guestWebsite}
              onChange={setGuestWebsite}
            >
              <Label>{t("guestWebsite")}</Label>
              <Input
                maxLength={100}
                placeholder={t("guestWebsitePlaceholder")}
                type="url"
                variant="secondary"
              />
              <Description>{t("guestWebsiteHint")}</Description>
            </TextField>
          </div>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );

  if (!isReply && !hideTrigger) {
    return (
      <div className="flex flex-col gap-3">
        <PromptInput
          layout="compact"
          lockInputOnRun={false}
          status={isSubmitting ? "submitted" : "ready"}
          value={content}
          onSubmit={() => {
            if (!canSubmit) return;
            void submitComment();
          }}
          onValueChange={handleValueChange}
        >
          <ChatAttachmentInput onFilesSelected={handleFilesSelected}>
            <ChatAttachmentInput.Dropzone
              render={(dropzoneProps) => (
                <PromptInput.Shell {...dropzoneProps}>
                  <PromptInput.Content>
                    <CommentAttachmentPreviews
                      attachments={attachments}
                      removeLabel={t("removeAttachment")}
                      onRemove={removeAttachment}
                    />
                    <PromptInput.TextArea
                      ref={textareaRef}
                      aria-label={t("addComment")}
                      className="[backdrop-filter:none] [-webkit-backdrop-filter:none]"
                      maxLength={1000}
                      placeholder={t("writePlaceholder")}
                    />
                  </PromptInput.Content>
                  <PromptInput.Toolbar>
                    <PromptInput.ToolbarStart>
                      {signature}
                      <ChatAttachmentInput.Trigger
                        render={(triggerProps) => (
                          <PromptInput.Action
                            {...triggerProps}
                            aria-label={t("attachFile")}
                            tooltip={t("attachFile")}
                          >
                            <Paperclip className="size-4" />
                          </PromptInput.Action>
                        )}
                      />
                    </PromptInput.ToolbarStart>
                    <PromptInput.ToolbarEnd>
                      <PromptInput.Send aria-label={t("sendComment")}>
                        <ArrowUp className="size-4" />
                      </PromptInput.Send>
                    </PromptInput.ToolbarEnd>
                  </PromptInput.Toolbar>
                </PromptInput.Shell>
              )}
            />
          </ChatAttachmentInput>
          {/* <PromptInput.Footer>
            {content.length > 0 ? t("characterCount", { count: content.length }) : t("sendHint")}
          </PromptInput.Footer> */}
        </PromptInput>
      </div>
    );
  }

  if (embedded) {
    const editor = (
      <Form id={formId} onSubmit={handleFormSubmit}>
        {submitFailed ? (
          <Alert status="danger">
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>{t("submitRetryHint")}</Alert.Title>
            </Alert.Content>
          </Alert>
        ) : null}
        {draftHydrated ? (
          <CommentComposerEditor
            key={draftScope}
            defaultValue={content ? parseCommentDocument(content) : undefined}
            placeholder={resolvedPlaceholder}
            resetKey={draftScope}
            onDocumentChange={(document, isEmpty) => {
              const serialized = serializeCommentDocument(document);
              documentJsonRef.current = serialized;
              editorEmptyRef.current = isEmpty;
              setDocumentJson(serialized);
              setEditorEmpty(isEmpty);
              setDraft(isEmpty ? "" : serialized);
              setSubmitFailed(false);
            }}
          />
        ) : null}
      </Form>
    );
    return renderEmbedded ? renderEmbedded({ signature, editor, canSubmit, isSubmitting }) : editor;
  }

  if (isReply && hideTrigger) {
    return (
      <div className="border-border/80 bg-surface/40 mt-3 rounded-xl border p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <Typography color="muted" type="body-xs">
            {t("replyingTo")} <span className="text-foreground font-medium">{replyTo}</span>
          </Typography>
          <Button
            isIconOnly
            size="sm"
            variant="ghost"
            aria-label={t("cancelReply")}
            onPress={() => onOpenChange?.(false)}
          >
            <Icon icon={xmarkIcon} aria-hidden="true" className="size-3.5" />
          </Button>
        </div>

        <Form id={formId} className="flex flex-col gap-2.5" onSubmit={handleFormSubmit}>
          <TextField isRequired fullWidth name="reply">
            <Label className="sr-only">{t("replyContent")}</Label>
            <TextArea
              autoFocus
              aria-label={heading}
              fullWidth
              maxLength={1000}
              placeholder={resolvedPlaceholder}
              rows={3}
              ref={textareaRef}
              value={content}
              variant="secondary"
              onChange={handleChange}
            />
          </TextField>
          <div className="flex items-center justify-between gap-2">
            {signature}
            <span className="text-muted text-[11px] tabular-nums">{content.length}/1000</span>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="ghost"
                isDisabled={isSubmitting}
                onPress={() => onOpenChange?.(false)}
              >
                {t("cancel")}
              </Button>
              <Button
                size="sm"
                variant="primary"
                type="submit"
                isDisabled={!canSubmit || isSubmitting}
                isPending={isSubmitting}
                data-comment-composer-submit=""
              >
                {resolvedSubmit}
              </Button>
            </div>
          </div>
        </Form>
      </div>
    );
  }

  return (
    <>
      {!hideTrigger && (
        <div className="flex items-center gap-3">
          <Button fullWidth variant="secondary" onPress={openComposer}>
            <UserAvatar
              size="sm"
              variant="soft"
              className="shrink-0"
              name={postAsGuest ? guestName || t("anonymous") : composerName}
              avatar={postAsGuest ? undefined : currentUserProfile?.avatar}
              email={postAsGuest ? undefined : email}
            />
            <Typography color="muted" type="body-sm" align="start" className="truncate">
              {t("writeCommentTrigger")}
            </Typography>
          </Button>
        </div>
      )}

      <Modal.Backdrop isOpen={modalIsOpen} onOpenChange={setModalOpen}>
        <Modal.Container placement="auto">
          <Modal.Dialog className="sm:max-w-lg">
            <Modal.CloseTrigger />
            <Modal.Header>
              <Modal.Heading>{heading}</Modal.Heading>
            </Modal.Header>

            <Modal.Body>
              <Form id={formId} className="flex flex-col gap-4" onSubmit={handleFormSubmit}>
                <TextField isRequired fullWidth name={isReply ? "reply" : "comment"}>
                  <Label> {description}</Label>
                  <TextArea
                    autoFocus
                    aria-label={heading}
                    fullWidth
                    maxLength={1000}
                    placeholder={resolvedPlaceholder}
                    rows={7}
                    ref={textareaRef}
                    value={content}
                    variant="secondary"
                    onChange={handleChange}
                  />
                  <Description>{content.length}/1000</Description>
                </TextField>
              </Form>
              {signature}

              <PromptSuggestion className="gap-3">
                <PromptSuggestion.Header>
                  <PromptSuggestion.Description>{t("suggestions")}</PromptSuggestion.Description>
                </PromptSuggestion.Header>
                <PromptSuggestion.Items className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {COMMENT_SUGGESTION_KEYS.map((key) => (
                    <PromptSuggestion.Item key={key} onPress={() => applySuggestion(t(key))}>
                      {t(key)}
                    </PromptSuggestion.Item>
                  ))}
                </PromptSuggestion.Items>
              </PromptSuggestion>
            </Modal.Body>
            <Modal.Footer>
              <Button
                variant="secondary"
                isDisabled={isSubmitting}
                onPress={() => setModalOpen(false)}
              >
                {t("cancel")}
              </Button>
              <Button
                form={formId}
                type="submit"
                variant="primary"
                isDisabled={!canSubmit || isSubmitting}
                isPending={isSubmitting}
                data-comment-composer-submit=""
              >
                {resolvedSubmit}
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </>
  );
}
