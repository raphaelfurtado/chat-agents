import { Injectable, NotFoundException, type PipeTransform } from "@nestjs/common";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** A malformed id gets the same 404 as an unknown one. */
@Injectable()
export class UuidParamPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!UUID.test(value)) {
      throw new NotFoundException();
    }

    return value.toLowerCase();
  }
}
