import { describe, expect, it } from "vitest";
import { AppController } from "./app.controller";

describe("AppController", () => {
  it("retorna a mensagem Hello World", () => {
    const controller = new AppController();

    expect(controller.getHello()).toEqual({ message: "Hello World" });
  });
});
