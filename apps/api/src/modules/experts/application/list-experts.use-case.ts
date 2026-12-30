import { Injectable } from "@nestjs/common";
import type { Expert } from "../domain/expert";
import { EXPERTS } from "../domain/experts";

export type ExpertProfile = Omit<Expert, "instructions">;

/** Lists the experts a person can talk to, without their internal instructions. */
@Injectable()
export class ListExpertsUseCase {
  execute(): ExpertProfile[] {
    return EXPERTS.map(({ id, name, description, color, suggestions }) => ({
      id,
      name,
      description,
      color,
      suggestions,
    }));
  }
}
