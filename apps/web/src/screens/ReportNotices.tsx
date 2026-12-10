import { Banner } from "@astryxdesign/core/Banner";
import { REPORT_COPY } from "../reports/reportCopy.ts";

const copy = REPORT_COPY;

/**
 * What every reporter must read before writing (REQ-079, REQ-040). `emergency` is the
 * number to call where one is known, else empty.
 */
export function ReportNotices({ emergency }: { emergency: string }) {
  return (
    <>
      <Banner
        status="warning"
        title={copy.emergency.title}
        description={
          emergency === ""
            ? copy.emergency.generic
            : copy.emergency.withNumber(emergency)
        }
      />
      <Banner
        status="info"
        title={copy.sensitive.title}
        description={copy.sensitive.description}
      />
    </>
  );
}
