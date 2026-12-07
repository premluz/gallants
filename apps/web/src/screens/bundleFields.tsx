import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import {
  type BundleInput,
  bundleInputProblems,
} from "../bundle/recoveryBundle.ts";
import { COPY } from "../copy.ts";
import { fieldError } from "./profileInputs.tsx";

export const EMPTY_BUNDLE_INPUT: BundleInput = {
  passphrase: "",
  recoveryName: "",
};

const PERCENT = 100;

/** Whether the Keep was out of reach: fetch rejects with a TypeError then. */
export function isUnreachable(error: unknown): boolean {
  return error instanceof TypeError;
}

interface BundleFieldsProps {
  value: BundleInput;
  onChange: (value: BundleInput) => void;
  showProblems: boolean;
  /** A new passphrase is checked for length; one being recalled is taken as typed. */
  isNew: boolean;
}

export function BundleFields(props: BundleFieldsProps) {
  const { value, onChange, showProblems, isNew } = props;
  const copy = COPY.bundle;
  const problems = bundleInputProblems(value);
  const name = {
    label: copy.name,
    description: copy.nameDescription,
    value: value.recoveryName,
    onChange: (recoveryName: string) => onChange({ ...value, recoveryName }),
    autoComplete: "username",
    hasSpellCheck: false,
    hasAutoCorrect: false,
    autoCapitalize: "none",
  } as const;
  // A password manager may keep it; spelling services and keyboards may not see it.
  const passphrase = {
    label: copy.passphrase,
    description: copy.passphraseDescription,
    type: "password",
    value: value.passphrase,
    onChange: (text: string) => onChange({ ...value, passphrase: text }),
    autoComplete: isNew ? "new-password" : "current-password",
    hasSpellCheck: false,
    hasAutoCorrect: false,
    autoCapitalize: "none",
  } as const;
  return (
    <VStack gap={3}>
      {showProblems && problems.isNameMissing ? (
        <TextInput {...name} status={fieldError(copy.nameMissing)} />
      ) : (
        <TextInput {...name} />
      )}
      {showProblems && isNew && problems.isPassphraseShort ? (
        <TextInput {...passphrase} status={fieldError(copy.passphraseShort)} />
      ) : (
        <TextInput {...passphrase} />
      )}
    </VStack>
  );
}

export function SealingProgress({
  label,
  share,
}: {
  label: string;
  share: number;
}) {
  return <ProgressBar label={label} value={share * PERCENT} hasValueLabel />;
}
