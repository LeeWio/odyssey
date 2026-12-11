export function parseCommentAnchor(hash: string): number | null {
  const match = /^#comment-(\d+)$/.exec(hash);
  const id = Number(match?.[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export function momentCommentHref(momentId: number, commentId: number) {
  return `/moments/entry/${momentId}#comment-${commentId}`;
}

export function subscribeToCommentAnchor(listener: () => void) {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
}

export function currentCommentAnchor() {
  return parseCommentAnchor(window.location.hash);
}

export function noCommentAnchor() {
  return null;
}
