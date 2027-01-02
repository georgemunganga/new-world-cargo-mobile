import type { RouteSuggestion } from "@/src/infrastructure/maps/route-autocomplete";
export type MapProps = {
  inset: number;
  place?: RouteSuggestion;
  office?: RouteSuggestion;
  focus: number;
};
export function OriginOfficeMap(_props: MapProps) {
  return null;
}
