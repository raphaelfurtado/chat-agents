import { Chart } from "@tanstack/react-charts";
import { QueryClient } from "@tanstack/react-query";
import { createTableHook, flexRender } from "@tanstack/react-table";
import { format } from "date-fns";
import { ArrowRight } from "lucide-react";
import { describe, expect, it } from "vitest";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

describe("dependências do app", () => {
  it("expõe as bibliotecas da arquitetura-alvo", () => {
    expect(new QueryClient()).toBeDefined();
    expect(Chart).toBeDefined();
    expect(typeof createTableHook).toBe("function");
    expect(typeof flexRender).toBe("function");
    expect(format(new Date(2026, 0, 1), "yyyy-MM-dd")).toBe("2026-01-01");
    expect(typeof Button).toBe("function");
    expect(cn("p-2", "p-4")).toBe("p-4");
    expect(ArrowRight).toBeDefined();
  });
});
