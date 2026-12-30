import { Inject, Injectable } from "@nestjs/common";
import { SourceRepository } from "../../sources/domain/source.repository";

/** A question can only be sent when all of its attached sources belong to the person and are ready. */
@Injectable()
export class QuestionChecker {
  constructor(@Inject(SourceRepository) private readonly sources: SourceRepository) {}

  async sourcesAreReady(userId: string, sourceIds: string[]): Promise<boolean> {
    const found = await this.sources.findMany(userId, sourceIds);

    return (
      found.length === new Set(sourceIds).size && found.every(({ status }) => status === "ready")
    );
  }
}
