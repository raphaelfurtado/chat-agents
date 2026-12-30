/** Describes an image and transcribes the text visible in it. */
export abstract class ImageReader {
  abstract describe(path: string, signal: AbortSignal): Promise<string>;
}

export type TranscriptPart = { text: string; startSeconds: number | null };

/** Transcribes the speech of an audio or a video; for videos, it also describes the scenes. */
export abstract class MediaTranscriber {
  abstract transcribe(
    path: string,
    kind: "audio" | "video",
    signal: AbortSignal,
  ): Promise<TranscriptPart[]>;
}
