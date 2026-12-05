const PACKAGE_NAME = "@gallants/protocol";

// Exists only to prove that apps consume the shared core through the workspace
// (TASK-005). TASK-008 replaces it with the real protocol surface.
export function protocolPackageName(): string {
  return PACKAGE_NAME;
}
