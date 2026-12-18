import { Injectable } from "@nestjs/common";
import bcrypt from "bcrypt";
import { PasswordHasher } from "../domain/password-hasher";

const BCRYPT_COST = 12;

@Injectable()
export class BcryptPasswordHasher extends PasswordHasher {
  hash(password: string): Promise<string> {
    return bcrypt.hash(password, BCRYPT_COST);
  }
}
