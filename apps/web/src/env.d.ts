interface ImportMetaEnv {
  // "1" builds the EXP-002 native shell self-check into the bundle.
  readonly VITE_SHELL_SELFCHECK?: string;
  // The Keep's base URL, for builds not served from the Keep's own origin.
  readonly VITE_KEEP_URL?: string;
  // The founding key of the Order this build is for (ADR-032); no build runs without.
  readonly VITE_ORDER_ROOT_KEY?: string;
}
