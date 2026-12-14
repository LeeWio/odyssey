import { ReadingDetails } from "./details/details";
import { createHostExtensions } from "./host-schema";
import { MotionKit } from "./motion-kit";
import { TableSchemaKit } from "./table/schema/table-schema";

export function createReaderExtensionKit() {
  return [
    ...createHostExtensions([
      ReadingDetails,
      TableSchemaKit.configure({
        table: { HTMLAttributes: { class: "w-full max-w-full border-collapse" } },
      }),
    ]),
    MotionKit.configure({}),
  ];
}
