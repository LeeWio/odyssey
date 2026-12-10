import { selectCalloutPlugin } from "./plugins/select-callout";
import { CalloutSchema } from "./schema/callout-schema";

export const Callout = CalloutSchema.extend({
  addProseMirrorPlugins() {
    return [selectCalloutPlugin()];
  },
});
