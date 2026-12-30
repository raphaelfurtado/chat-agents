import { resolve } from "node:path";

/** Root of the uploaded files and generated media. In Docker it is a volume. */
export function storageDir(): string {
  return resolve(process.env.STORAGE_DIR?.trim() || "storage");
}
