import {
  Details as TiptapDetails,
  DetailsContent as TiptapDetailsContent,
  DetailsSummary as TiptapDetailsSummary,
} from "@tiptap/extension-details";

export const DetailsSchema = TiptapDetails.configure({
  persist: true,
  openClassName: "is-open",
  HTMLAttributes: {
    class:
      "accordion accordion__item odyssey-details overflow-hidden rounded-2xl bg-surface-secondary/70 ring-1 ring-foreground/8",
    "data-hide-separator": "true",
  },
});

export const DetailsSummary = TiptapDetailsSummary.configure({
  HTMLAttributes: {
    class:
      "accordion__heading relative min-w-0 cursor-text items-center py-3.5 ps-12 pe-4 text-base font-medium outline-none",
    "data-slot": "accordion-trigger",
  },
});

export const DetailsContent = TiptapDetailsContent.configure({
  HTMLAttributes: {
    class:
      "accordion__body accordion__body-inner relative border-t border-separator/60 py-3 ps-12 pe-4 leading-6",
    "data-slot": "accordion-panel",
  },
});
