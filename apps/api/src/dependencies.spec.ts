import bcrypt from "bcrypt";
import { describe, expect, it } from "vitest";

describe("dependências da API", () => {
  it("expõe bcrypt", async () => {
    const hash = await bcrypt.hash("segredo", 4);

    expect(await bcrypt.compare("segredo", hash)).toBe(true);
  });
});
