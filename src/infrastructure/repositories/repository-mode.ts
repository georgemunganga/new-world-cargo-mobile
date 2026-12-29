import type { ApiMode } from "@/src/infrastructure/config/env";

export type RepositoryMode = ApiMode;

export function getRepositoryMode(): RepositoryMode {
  return "laravel";
}
