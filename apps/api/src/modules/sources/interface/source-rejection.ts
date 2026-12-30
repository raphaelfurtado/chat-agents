import { HttpStatus, UnprocessableEntityException } from "@nestjs/common";
import type { SourceRejection } from "../domain/source";

const MESSAGES: Record<SourceRejection, string> = {
  unsupported_type:
    "This file type isn't supported. Use PDF, TXT, Markdown, JPG, JPEG, PNG, MP3 or MP4.",
  content_mismatch: "The content of this file doesn't match its extension.",
  too_large:
    "This is too large. The limits are 20 MB for documents, 5 MB for images and web pages, and 100 MB for audio and video.",
  too_long: "This is too long. The limits are 30 minutes for audio and 10 minutes for video.",
  empty: "This file is empty.",
  invalid_url: "Enter a full web address, like https://example.com/page.",
  blocked_address: "This address isn't public, so it can't be used.",
  unreachable: "The page couldn't be opened. Check the address and that it's public.",
  not_html: "This address doesn't return a web page.",
  url_is_file: "This address is a file. Download it and add it as a file instead.",
};

export function rejectSource(reason: SourceRejection): never {
  throw new UnprocessableEntityException({
    statusCode: HttpStatus.UNPROCESSABLE_ENTITY,
    code: reason,
    message: MESSAGES[reason],
  });
}
