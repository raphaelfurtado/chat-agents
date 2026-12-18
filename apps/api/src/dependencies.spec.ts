import { createClient } from "@supabase/supabase-js";
import bcrypt from "bcrypt";
import { describe, expect, it } from "vitest";

describe("dependências da API", () => {
  it("expõe bcrypt e o cliente Supabase", async () => {
    const hash = await bcrypt.hash("segredo", 4);

    expect(await bcrypt.compare("segredo", hash)).toBe(true);
    expect(createClient("http://127.0.0.1:54321", "chave-anon")).toBeDefined();
  });
});
