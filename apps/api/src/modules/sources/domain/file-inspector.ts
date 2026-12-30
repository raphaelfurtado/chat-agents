import type { FileKind } from "./source";

export type InspectedFile = {
  kind: FileKind;
  /** With the dot, in lower case. */
  extension: string;
  sha256: string;
};

/** Checks an uploaded file by its content, without loading it whole into memory. */
export abstract class FileInspector {
  /** @throws SourceRejectedError */
  abstract inspect(path: string, name: string): Promise<InspectedFile>;
}
