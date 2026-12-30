import { describe, expect, it } from "vitest";
import { questionWithSources } from "./expert-prompt";

describe("questionWithSources", () => {
  it("repeats only the citation rule after the question", () => {
    const prompt = questionWithSources("When does the next hire start?", []);
    const [, afterQuestion] = prompt.split(
      "<question>\nWhen does the next hire start?\n</question>",
    );

    expect(afterQuestion).not.toContain("language");
    expect(afterQuestion).toContain("with its number, like [1]");
  });
});
