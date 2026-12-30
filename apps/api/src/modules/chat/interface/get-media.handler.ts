import {
  Controller,
  Get,
  Header,
  Inject,
  NotFoundException,
  Param,
  StreamableFile,
  UseGuards,
} from "@nestjs/common";
import type { AuthenticatedSession } from "../../auth/domain/session.repository";
import { CurrentSession } from "../../auth/interface/current-session.decorator";
import { SessionGuard } from "../../auth/interface/session.guard";
import { UuidParamPipe } from "../../shared/http/uuid-param.pipe";
import { GetMediaUseCase } from "../application/get-media.use-case";

@Controller("media")
export class GetMediaHandler {
  constructor(@Inject(GetMediaUseCase) private readonly getMedia: GetMediaUseCase) {}

  @Get(":id")
  @Header("Cache-Control", "private, no-cache")
  @Header("X-Content-Type-Options", "nosniff")
  @UseGuards(SessionGuard)
  async handle(
    @CurrentSession() { user }: AuthenticatedSession,
    @Param("id", UuidParamPipe) id: string,
  ): Promise<StreamableFile> {
    const media = await this.getMedia.execute(user.id, id);

    if (!media) {
      throw new NotFoundException();
    }

    return new StreamableFile(media.stream, { type: media.mimeType, length: media.size });
  }
}
