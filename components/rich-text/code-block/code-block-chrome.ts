export const CODE_BLOCK_CHROMES = ["segment", "windows", "none"] as const;
export type CodeBlockChrome = (typeof CODE_BLOCK_CHROMES)[number];

export function readCodeBlockChrome(value: unknown): CodeBlockChrome {
  return value === "windows" || value === "none" ? value : "segment";
}
