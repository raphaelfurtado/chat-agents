import { BadRequestException, type PipeTransform } from "@nestjs/common";
import { z } from "zod";

export type ValidationErrorBody = {
  statusCode: 400;
  message: "Validation failed";
  errors: Record<string, string[]>;
};

/** Parses the request body with a zod schema and answers 400 with en-US messages per field. */
export class ZodValidationPipe<TSchema extends z.ZodType> implements PipeTransform {
  constructor(private readonly schema: TSchema) {}

  transform(value: unknown): z.output<TSchema> {
    const result = this.schema.safeParse(value ?? {});

    if (!result.success) {
      const body: ValidationErrorBody = {
        statusCode: 400,
        message: "Validation failed",
        errors: z.flattenError(result.error).fieldErrors as Record<string, string[]>,
      };
      throw new BadRequestException(body);
    }

    return result.data;
  }
}
