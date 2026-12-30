import { ConflictException, HttpStatus } from "@nestjs/common";

const MESSAGES = {
  busy: "The expert is still answering. Wait for the answer or stop it.",
  sources_not_ready: "Some attached sources aren't ready. Wait for them or remove them.",
  nothing_to_retry: "The last answer is complete, so there is nothing to try again.",
};

export function rejectTurn(code: keyof typeof MESSAGES): never {
  throw new ConflictException({
    statusCode: HttpStatus.CONFLICT,
    code,
    message: MESSAGES[code],
  });
}
