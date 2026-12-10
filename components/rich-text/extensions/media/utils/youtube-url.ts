import { getEmbedUrlFromYoutubeUrl } from "@tiptap/extension-youtube";

// Validate the URL the iframe will actually receive, including direct embed and playlist links.
export function canEmbedYoutubeUrl(value: string) {
  const embed = getEmbedUrlFromYoutubeUrl({ url: value.trim(), nocookie: true });
  if (!embed || !URL.canParse(embed)) return false;

  const player = new URL(embed);
  if (!/^(www\.)?youtube(?:-nocookie)?\.com$/.test(player.hostname)) return false;
  if (player.pathname === "/embed/videoseries") {
    return /^[\w-]+$/.test(player.searchParams.get("list") ?? "");
  }
  return /^\/embed\/[\w-]{11}$/.test(player.pathname);
}
