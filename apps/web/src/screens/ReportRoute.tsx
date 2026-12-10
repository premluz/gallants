import { codeFromHash } from "../reports/statusLink.ts";
import { ReportPage } from "./ReportPage.tsx";
import { ReportStatusPage } from "./ReportStatusPage.tsx";

/** The public form, or the status page when the fragment carries a code. */
export function ReportRoute({ hash }: { hash: string }) {
  const code = codeFromHash(hash);
  // A fresh page per code, so one Report's state never shows under another's link.
  return code === null ? (
    <ReportPage />
  ) : (
    <ReportStatusPage key={code} code={code} />
  );
}
