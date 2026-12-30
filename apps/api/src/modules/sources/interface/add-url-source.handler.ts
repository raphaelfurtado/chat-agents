import { Body, Controller, HttpCode, HttpStatus, Inject, Post, UseGuards } from "@nestjs/common";
import type { AuthenticatedSession } from "../../auth/domain/session.repository";
import { CurrentSession } from "../../auth/interface/current-session.decorator";
import { SessionGuard } from "../../auth/interface/session.guard";
import { ZodValidationPipe } from "../../shared/http/zod-validation.pipe";
import { AddUrlSourceUseCase } from "../application/add-url-source.use-case";
import type { AddedSource } from "../application/source-registrar";
import { type AddUrlSourceRequest, addUrlSourceRequestSchema } from "./add-url-source.request";
import { rejectSource } from "./source-rejection";

@Controller("sources")
export class AddUrlSourceHandler {
  constructor(@Inject(AddUrlSourceUseCase) private readonly addUrl: AddUrlSourceUseCase) {}

  @Post("urls")
  @HttpCode(HttpStatus.OK)
  @UseGuards(SessionGuard)
  async handle(
    @CurrentSession() { user }: AuthenticatedSession,
    @Body(new ZodValidationPipe(addUrlSourceRequestSchema)) body: AddUrlSourceRequest,
  ): Promise<AddedSource> {
    const result = await this.addUrl.execute({ userId: user.id, url: body.url });

    return result.status === "rejected"
      ? rejectSource(result.reason)
      : { source: result.source, reused: result.reused };
  }
}
