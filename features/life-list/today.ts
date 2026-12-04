import { getLocalTimeZone, today } from "@internationalized/date";

export function localToday() {
  return today(getLocalTimeZone()).toString();
}
