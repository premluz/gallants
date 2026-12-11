// Photos in the Chronicle (ADR-025, decision 9): chosen in the composer and re-encoded
// on this device when sent, so no location leaves it; shown under a post once this
// device or the Keep has them.
import { FileInput } from "@astryxdesign/core/FileInput";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { Thumbnail } from "@astryxdesign/core/Thumbnail";
import { type Hex, MAX_MEDIA } from "@gallants/protocol";
import { useEffect, useState } from "react";
import { chronicleService } from "../account/service.ts";
import { CHRONICLE_COPY } from "../chronicle/chronicleCopy.ts";
import { reencodeImage } from "../platform/imageEncode.ts";

const copy = CHRONICLE_COPY.images;
const ACCEPT = "image/*";
const JPEG_DATA = "data:image/jpeg;base64,";

/** Re-encodes and keeps each photo; the names are what the post cites. */
export async function keepPhotos(files: readonly File[]): Promise<Hex[]> {
  const names: Hex[] = [];
  for (const file of files) {
    const bytes = await reencodeImage(file);
    names.push(await chronicleService().keepImage(bytes));
  }
  return names;
}

const asList = (files: File | File[] | null): File[] =>
  files === null ? [] : Array.isArray(files) ? files : [files];

export function PhotoPicker({
  files,
  onChange,
}: {
  files: File[];
  onChange: (files: File[]) => void;
}) {
  return (
    <FileInput
      label={copy.pick}
      description={copy.hint}
      accept={ACCEPT}
      isMultiple
      isOptional
      maxFiles={MAX_MEDIA}
      value={files}
      onChange={(chosen) => onChange(asList(chosen))}
    />
  );
}

type Loaded =
  | { status: "loading" }
  | { status: "missing" }
  | { status: "failed" }
  | { status: "ready"; src: string };

function Photo({
  name,
  persona,
  label,
}: {
  name: Hex;
  persona: Hex;
  label: string;
}) {
  const [loaded, setLoaded] = useState<Loaded>({ status: "loading" });
  useEffect(() => {
    chronicleService()
      .image(name, persona)
      .then(
        (data) =>
          setLoaded(
            data === null
              ? { status: "missing" }
              : { status: "ready", src: JPEG_DATA + data },
          ),
        (error: unknown) => {
          console.error(`Chronicle: image ${name} could not be read`, error);
          setLoaded({ status: "failed" });
        },
      );
  }, [name, persona]);
  if (loaded.status === "missing")
    return <Text type="supporting">{copy.missing}</Text>;
  if (loaded.status === "failed")
    return <Text type="supporting">{copy.failed}</Text>;
  return loaded.status === "ready" ? (
    <Thumbnail src={loaded.src} alt={label} label={label} />
  ) : (
    <Thumbnail isLoading label={label} />
  );
}

/** `persona` is the one this device reads the post's scope as. */
export function PostPhotos({
  media,
  persona,
}: {
  media: readonly Hex[];
  persona: Hex;
}) {
  if (media.length === 0) return null;
  return (
    <HStack gap={2} wrap="wrap">
      {media.map((name, index) => (
        <Photo
          key={name}
          name={name}
          persona={persona}
          label={copy.label(index + 1, media.length)}
        />
      ))}
    </HStack>
  );
}
