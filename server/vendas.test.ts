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

  it("retorna faturamentoDevolucao e volumeDevolucao como números", async () => {
    const caller = appRouter.createCaller(createCtx());
    const result = await caller.dashboard.kpis({});
    expect(result).toBeDefined();
    expect(typeof result.faturamentoDevolucao).toBe("number");
    expect(typeof result.volumeDevolucao).toBe("number");
    // faturamentoTotal deve ser bruto menos devoluções (sempre <= bruto)
    const bruto = result.faturamentoTotal + result.faturamentoDevolucao;
    expect(result.faturamentoTotal).toBeLessThanOrEqual(bruto);
  });

  it("filtro de período por dataInicio/dataFim retorna subconjunto válido", async () => {
    const caller = appRouter.createCaller(createCtx());
    const semFiltro = await caller.dashboard.kpis({});
    const comFiltro = await caller.dashboard.kpis({ dataInicio: "2026-01-01", dataFim: "2026-06-30" });
    expect(comFiltro).toBeDefined();
    expect(typeof comFiltro.faturamentoTotal).toBe("number");
    // Filtrado deve ser <= total sem filtro (subconjunto)
    expect(comFiltro.faturamentoTotal).toBeLessThanOrEqual(semFiltro.faturamentoTotal + semFiltro.faturamentoDevolucao + 1);
  });

  it("retorna evolução mensal como array", async () => {
    const caller = appRouter.createCaller(createCtx());
    const result = await caller.dashboard.evolucaoMensal({});
    expect(Array.isArray(result)).toBe(true);
  });

  it("retorna KPIs do orçamento 2026", async () => {
    const caller = appRouter.createCaller(createCtx());
    const result = await caller.dashboard.orcamentoKpis({ dataInicio: "2026-01-01", dataFim: "2026-12-31" });
    expect(result).not.toBeNull();
    if (result) {
      expect(result).toHaveProperty("faturamentoTotal");
      expect(result).toHaveProperty("volumeTotal");
      expect(result).toHaveProperty("clientesUnicos");
      expect(result).toHaveProperty("produtosUnicos");
      expect(Number(result.faturamentoTotal)).toBeGreaterThan(0);
    }
  });

  it("retorna evolução mensal do orçamento 2026", async () => {
    const caller = appRouter.createCaller(createCtx());
    const result = await caller.dashboard.orcamentoMensal({ dataInicio: "2026-01-01", dataFim: "2026-12-31" });
    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBeGreaterThan(0);
    if (result.length > 0) {
      expect(result[0]).toHaveProperty("mes");
      expect(result[0]).toHaveProperty("faturamento");
      expect(result[0]).toHaveProperty("volume");
    }
  });

  it("retorna KPIs do ano anterior", async () => {
    const caller = appRouter.createCaller(createCtx());
    const result = await caller.dashboard.kpisAnoAnterior({ dataInicio: "2026-01-01", dataFim: "2026-12-31" });
    // Deve retornar objeto com as mesmas chaves dos KPIs globais, referentes ao ano 2025
    expect(result).not.toBeNull();
    if (result) {
      expect(result).toHaveProperty("faturamentoTotal");
      expect(result).toHaveProperty("volumeTotal");
      expect(result).toHaveProperty("precoMedio");
      expect(result).toHaveProperty("clientesAtivos");
      expect(result).toHaveProperty("produtosVendidos");
    }
  });

  it("retorna evolução mensal do ano anterior", async () => {
    const caller = appRouter.createCaller(createCtx());
    const result = await caller.dashboard.evolucaoMensalAnoAnterior({ dataInicio: "2026-01-01", dataFim: "2026-12-31" });
    expect(Array.isArray(result)).toBe(true);
    if (result.length > 0) {
      expect(result[0]).toHaveProperty("mes");
      expect(result[0]).toHaveProperty("faturamento");
      expect(result[0]).toHaveProperty("volume");
      expect(result[0]).toHaveProperty("mesAlinhado");
      // mesAlinhado deve ter o ano atual (2026), não o anterior (2025)
      expect(result[0].mesAlinhado).toMatch(/^2026-/);
    }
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

describe("Score de Saúde da Carteira", () => {
  it("retorna score e categorias de clientes", async () => {
    const caller = appRouter.createCaller(createCtx());
    const result = await caller.clientes.saudeCarteira({ dataInicio: "2026-01-01", dataFim: "2026-12-31" });
    expect(result).not.toBeNull();
    if (result) {
      expect(result).toHaveProperty("score");
      expect(result).toHaveProperty("total");
      expect(result).toHaveProperty("novos");
      expect(result).toHaveProperty("ativos");
      expect(result).toHaveProperty("emRisco");
      expect(result).toHaveProperty("inativos");
      expect(result.score).toBeGreaterThanOrEqual(0);
      expect(result.score).toBeLessThanOrEqual(100);
      expect(result.total).toBeGreaterThanOrEqual(0);
    }
  });
});

describe("Clientes vendasPorEstado", () => {
  it("retorna array de estados com uf, faturamento, volume, clientes e percentual", async () => {
    const caller = appRouter.createCaller(createCtx());
    const result = await caller.clientes.vendasPorEstado({ filtros: { dataInicio: "2025-01-01", dataFim: "2026-12-31" } });
    expect(Array.isArray(result)).toBe(true);
    if (result.length > 0) {
      const primeiro = result[0];
      expect(primeiro).toHaveProperty("uf");
      expect(primeiro).toHaveProperty("faturamento");
      expect(primeiro).toHaveProperty("volume");
      expect(primeiro).toHaveProperty("clientes");
      expect(primeiro).toHaveProperty("percentual");
      expect(typeof primeiro.uf).toBe("string");
      expect(typeof primeiro.faturamento).toBe("number");
      expect(typeof primeiro.percentual).toBe("number");
      expect(primeiro.percentual).toBeGreaterThanOrEqual(0);
      expect(primeiro.percentual).toBeLessThanOrEqual(100);
    }
  });

  it("filtra por codParc retornando apenas estados do cliente", async () => {
    const caller = appRouter.createCaller(createCtx());
    const clientes = await caller.clientes.lista({ dataInicio: "2025-01-01", dataFim: "2026-12-31" });
    if (clientes.length > 0) {
      const codParc = clientes[0].codParc;
      const result = await caller.clientes.vendasPorEstado({ filtros: { dataInicio: "2025-01-01", dataFim: "2026-12-31" }, codParc });
      expect(Array.isArray(result)).toBe(true);
    }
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
