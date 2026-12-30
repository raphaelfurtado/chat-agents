import { Inject, Injectable } from "@nestjs/common";
import { type SourceView, toSourceView } from "../domain/source";
import { SourceRepository } from "../domain/source.repository";

@Injectable()
export class ListSourcesUseCase {
  constructor(@Inject(SourceRepository) private readonly sources: SourceRepository) {}

  async execute(userId: string): Promise<SourceView[]> {
    return (await this.sources.list(userId)).map(toSourceView);
  }
}
