import { Injectable } from "@nestjs/common";
import bcrypt from "bcrypt";
import { PasswordHasher } from "../domain/password-hasher";

const BCRYPT_COST = 12;

@Injectable()
export class BcryptPasswordHasher extends PasswordHasher {
  /** Hash compared when the account does not exist, created once with the production cost. */
  private dummyHash: Promise<string> | undefined;

  hash(password: string): Promise<string> {
    return bcrypt.hash(password, BCRYPT_COST);
  }

  async verify(password: string, hash: string | null): Promise<boolean> {
    if (hash === null) {
      this.dummyHash ??= bcrypt.hash("dummy-password-for-unknown-accounts", BCRYPT_COST);
      await bcrypt.compare(password, await this.dummyHash);
      return false;
    }

    return bcrypt.compare(password, hash);
  }
}
