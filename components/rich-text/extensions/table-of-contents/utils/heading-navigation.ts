export type OutlineScrollMode = "editor" | "window";

export function getScrollRoot(editorElement: HTMLElement, scrollMode: OutlineScrollMode) {
  if (scrollMode === "window") return window;

  return editorElement.closest<HTMLElement>('[data-slot="rich-text-editor-content"]');
}

export function getHeadingElement(editorElement: HTMLElement, id: string) {
  return editorElement.querySelector<HTMLElement>(`[data-toc-id="${CSS.escape(id)}"]`);
}

export function isHeadingVisible(
  element: HTMLElement,
  scrollRoot: HTMLElement | Window,
  topOffset: number
) {
  const elementRect = element.getBoundingClientRect();
  const rootTop = scrollRoot instanceof Window ? 0 : scrollRoot.getBoundingClientRect().top;
  const rootBottom =
    scrollRoot instanceof Window ? window.innerHeight : scrollRoot.getBoundingClientRect().bottom;

  return elementRect.top >= rootTop + topOffset && elementRect.bottom <= rootBottom;
}

export function scrollToHeading(
  element: HTMLElement,
  scrollRoot: HTMLElement | Window,
  topOffset: number
) {
  if (scrollRoot instanceof Window) {
    scrollRoot.scrollTo({
      behavior: "auto",
      top: element.getBoundingClientRect().top + scrollRoot.scrollY - topOffset,
    });
    return;
  }

  const rootTop = scrollRoot.getBoundingClientRect().top;

  scrollRoot.scrollTo({
    behavior: "auto",
    top: scrollRoot.scrollTop + element.getBoundingClientRect().top - rootTop - topOffset,
  });
}
