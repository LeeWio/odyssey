import { CalloutMenu } from "../extensions/callout/menu/callout-menu";
import { CodeBlockMenu } from "../extensions/code-block/menu/code-block-menu";
import { DetailsMenu } from "../extensions/details/menu/details-menu";
import { ImageMenu } from "../extensions/image/menu/image-menu";
import { LinkMenu } from "../extensions/link/menu/link-menu";
import { MathMenu } from "../extensions/mathematics/menu";
import { MediaFileMenu } from "../extensions/media/menu/media-file-menu";
import { YoutubeMenu } from "../extensions/media/menu/youtube-menu";
import { ColumnsMenu } from "../extensions/multi-column/menu/columns-menu";
import { TableMenu } from "../extensions/table/menu/table-menu";
import { EmptyLineMenu } from "../toolbar/empty-line-menu";
import { ContentItemMenu } from "./content-item-menu";
import { TextMenu } from "./text-menu/text-menu";

export function EditorMenus({ focused = false }: { focused?: boolean }) {
  return (
    <>
      {!focused && <EmptyLineMenu />}
      <TextMenu />
      <CalloutMenu />
      <DetailsMenu />
      <MediaFileMenu />
      <LinkMenu />
      <ImageMenu />
      <YoutubeMenu />
      <TableMenu />
      <MathMenu />
      <CodeBlockMenu />
      <ColumnsMenu />
      {!focused && <ContentItemMenu />}
    </>
  );
}
