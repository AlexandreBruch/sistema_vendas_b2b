import { describe, it, expect } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

function createCtx(): TrpcContext {
  return {
    user: {
      id: 1,
      openId: "test-user",
      email: "test@example.com",
      name: "Test User",
      loginMethod: "manus",
      role: "admin",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => {} } as TrpcContext["res"],
  };
}

describe("Dashboard KPIs", () => {
  it("retorna KPIs sem erros", async () => {
    const caller = appRouter.createCaller(createCtx());
    const result = await caller.dashboard.kpis({});
    expect(result).toBeDefined();
    expect(typeof result.faturamentoTotal).toBe("number");
    expect(typeof result.volumeTotal).toBe("number");
    expect(typeof result.clientesAtivos).toBe("number");
    expect(typeof result.produtosVendidos).toBe("number");
  });

  it("retorna evolução mensal como array", async () => {
    const caller = appRouter.createCaller(createCtx());
    const result = await caller.dashboard.evolucaoMensal({});
    expect(Array.isArray(result)).toBe(true);
  });

  it("retorna KPIs por tipo de receita", async () => {
    const caller = appRouter.createCaller(createCtx());
    const result = await caller.dashboard.kpisPorTipo({});
    expect(Array.isArray(result)).toBe(true);
    // Deve conter pelo menos um tipo de receita
    if (result.length > 0) {
      expect(result[0]).toHaveProperty("tipoReceita");
      expect(result[0]).toHaveProperty("faturamento");
    }
  });
});

describe("Vendedores", () => {
  it("retorna lista de vendedores", async () => {
    const caller = appRouter.createCaller(createCtx());
    const result = await caller.vendedores.lista({});
    expect(Array.isArray(result)).toBe(true);
  });

  it("retorna evolução de vendedor se existir", async () => {
    const caller = appRouter.createCaller(createCtx());
    const lista = await caller.vendedores.lista({});
    if (lista.length > 0) {
      const vendedor = lista[0];
      const evolucao = await caller.vendedores.evolucao({
        nomeVendedor: vendedor.nomeVendedor ?? "",
        filtros: {},
      });
      expect(Array.isArray(evolucao)).toBe(true);
    }
  });
});

describe("Clientes", () => {
  it("retorna lista de clientes", async () => {
    const caller = appRouter.createCaller(createCtx());
    const result = await caller.clientes.lista({});
    expect(Array.isArray(result)).toBe(true);
  });

  it("retorna histórico de cliente se existir", async () => {
    const caller = appRouter.createCaller(createCtx());
    const lista = await caller.clientes.lista({});
    if (lista.length > 0) {
      const cliente = lista[0];
      const historico = await caller.clientes.historico({ codParc: cliente.codParc });
      expect(Array.isArray(historico)).toBe(true);
    }
  });
});

describe("Produtos", () => {
  it("retorna performance de produtos", async () => {
    const caller = appRouter.createCaller(createCtx());
    const result = await caller.produtos.performance({});
    expect(Array.isArray(result)).toBe(true);
  });
});

describe("Segmentos", () => {
  it("retorna performance de segmentos", async () => {
    const caller = appRouter.createCaller(createCtx());
    const result = await caller.segmentos.performance({});
    expect(Array.isArray(result)).toBe(true);
  });
});

describe("Pipeline", () => {
  it("retorna funil de conversão", async () => {
    const caller = appRouter.createCaller(createCtx());
    const result = await caller.pipeline.funil({});
    expect(Array.isArray(result)).toBe(true);
  });
});

describe("Uploads", () => {
  it("retorna lista de uploads", async () => {
    const caller = appRouter.createCaller(createCtx());
    const result = await caller.uploads.lista();
    expect(Array.isArray(result)).toBe(true);
  });
});

describe("Insights", () => {
  it("retorna lista de insights", async () => {
    const caller = appRouter.createCaller(createCtx());
    const result = await caller.insights.lista({});
    expect(Array.isArray(result)).toBe(true);
  });
});

describe("auth.logout", () => {
  it("limpa o cookie de sessão e retorna sucesso", async () => {
    const clearedCookies: Array<{ name: string; options: Record<string, unknown> }> = [];
    const ctx: TrpcContext = {
      ...createCtx(),
      res: {
        clearCookie: (name: string, options: Record<string, unknown>) => {
          clearedCookies.push({ name, options });
        },
      } as TrpcContext["res"],
    };
    const caller = appRouter.createCaller(ctx);
    const result = await caller.auth.logout();
    expect(result).toEqual({ success: true });
    expect(clearedCookies.length).toBe(1);
  });
});
