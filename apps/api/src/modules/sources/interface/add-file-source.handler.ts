import {
  BadRequestException,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { AuthenticatedSession } from "../../auth/domain/session.repository";
import { CurrentSession } from "../../auth/interface/current-session.decorator";
import { SessionGuard } from "../../auth/interface/session.guard";
import { AddFileSourceUseCase } from "../application/add-file-source.use-case";
import type { AddedSource } from "../application/source-registrar";
import { rejectSource } from "./source-rejection";

const MAX_NAME_LENGTH = 255;

/** Multipart names arrive as latin1, though browsers send UTF-8. */
function decodeName(name: string): string {
  const decoded = Buffer.from(name, "latin1").toString("utf8");
  return (decoded.includes("\uFFFD") ? name : decoded).slice(-MAX_NAME_LENGTH);
}

/** The guard runs before the interceptor, so nobody uploads a file without a session. */
@Controller("sources")
export class AddFileSourceHandler {
  constructor(@Inject(AddFileSourceUseCase) private readonly addFile: AddFileSourceUseCase) {}

  @Post("files")
  @HttpCode(HttpStatus.OK)
  @UseGuards(SessionGuard)
  @UseInterceptors(FileInterceptor("file"))
  async handle(
    @CurrentSession() { user }: AuthenticatedSession,
    @UploadedFile() file: { path: string; originalname: string } | undefined,
  ): Promise<AddedSource> {
    if (!file) {
      throw new BadRequestException({
        statusCode: HttpStatus.BAD_REQUEST,
        message: "Choose a file to add.",
      });
    }

    const result = await this.addFile.execute({
      userId: user.id,
      name: decodeName(file.originalname),
      temporaryPath: file.path,
    });

    return result.status === "rejected"
      ? rejectSource(result.reason)
      : { source: result.source, reused: result.reused };
  }
}
