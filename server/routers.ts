import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { z } from "zod";
import {
  getFiltrosDisponiveis,
  getKpisGlobais,
  getEvolucaoMensal,
  getEvolucaoMensalAnoAnterior,
  getKpisAnoAnterior,
  getOrcamentoKpis,
  getOrcamentoMensal,
  getKpisPorTipoReceita,
  getPerformanceVendedores,
  getEvolucaoVendedor,
  getClientesVendedor,
  getEvolucaoConsolidada,
  getClientesConsolidados,
  getListaClientes,
  getHistoricoCliente,
  getMixCliente,
  getPerformanceProdutos,
  getEvolucaoProduto,
  getEvolucaoProdutosConsolidada,
  getPerformanceSegmentos,
  getProjetoRepresentatividade,
  getClientesRepresentatividade,
  getEvolucaoSegmento,
  getPipelineComercial,
  getPipelineDetalhado,
  getInsights,
  updateInsightStatus,
  deleteInsights,
  upsertInsight,
  getUploads,
  createUpload,
  updateUpload,
  importarVendas,
  upsertCliente,
  upsertProduto,
  upsertVendedor,
  getTotalVendas,
  getDrillDownTipoReceita,
  listTasks,
  createTask,
  updateTask,
  deleteTask,
  getChatHistory,
  saveChatMessage,
  clearChatHistory,
  getSaudeCarteira,
  getVendasPorEstado,
} from "./db";
import { invokeLLM } from "./_core/llm";
import { processarExcel } from "./excel-processor";

const filtrosSchema = z.object({
  // Multi-select arrays (preferred)
  mercados: z.array(z.string()).optional(),
  vendedores: z.array(z.string()).optional(),
  projetos: z.array(z.string()).optional(),
  gruposProduto: z.array(z.string()).optional(),
  tiposReceita: z.array(z.string()).optional(),
  // Single-select legacy (fallback)
  mercado: z.string().optional(),
  vendedor: z.string().optional(),
  projeto: z.string().optional(),
  grupoProduto: z.string().optional(),
  tipoReceita: z.string().optional(),
  // Date range
  dataInicio: z.string().optional(),
  dataFim: z.string().optional(),
  codParc: z.number().optional(),
});

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  // ─── Filtros ────────────────────────────────────────────────────────────────
  filtros: router({
    disponiveis: publicProcedure.query(() => getFiltrosDisponiveis()),
  }),

  // ─── Dashboard ──────────────────────────────────────────────────────────────
  dashboard: router({
    kpis: publicProcedure.input(filtrosSchema).query(({ input }) => getKpisGlobais(input)),
    evolucaoMensal: publicProcedure.input(filtrosSchema).query(({ input }) => getEvolucaoMensal(input)),
    evolucaoMensalAnoAnterior: publicProcedure.input(filtrosSchema).query(({ input }) => getEvolucaoMensalAnoAnterior(input)),
    kpisAnoAnterior: publicProcedure.input(filtrosSchema).query(({ input }) => getKpisAnoAnterior(input)),
    orcamentoKpis: publicProcedure.input(filtrosSchema).query(({ input }) => getOrcamentoKpis(input)),
    orcamentoMensal: publicProcedure.input(filtrosSchema).query(({ input }) => getOrcamentoMensal(input)),
    kpisPorTipo: publicProcedure.input(filtrosSchema).query(({ input }) => getKpisPorTipoReceita(input)),
    totalVendas: publicProcedure.query(() => getTotalVendas()),
    drillDown: publicProcedure
      .input(z.object({ tipoReceita: z.string(), filtros: filtrosSchema.optional() }))
      .query(({ input }) => getDrillDownTipoReceita(input.tipoReceita, input.filtros ?? {})),
    segmentos: publicProcedure.input(filtrosSchema).query(({ input }) => getPerformanceSegmentos(input)),
    vendedores: publicProcedure.input(filtrosSchema).query(({ input }) => getPerformanceVendedores(input)),
    projetos: publicProcedure.input(filtrosSchema).query(({ input }) => getProjetoRepresentatividade(input)),
    clientesTop: publicProcedure.input(filtrosSchema).query(({ input }) => getClientesRepresentatividade(input)),
  }),

  // ─── Vendedores ─────────────────────────────────────────────────────────────
  vendedores: router({
    lista: publicProcedure.input(filtrosSchema).query(({ input }) => getPerformanceVendedores(input)),
    performance: publicProcedure.input(filtrosSchema).query(({ input }) => getPerformanceVendedores(input)),
    evolucao: publicProcedure
      .input(z.object({ nomeVendedor: z.string(), filtros: filtrosSchema.optional() }))
      .query(({ input }) => getEvolucaoVendedor(input.nomeVendedor, input.filtros ?? {})),
    clientes: publicProcedure.input(z.object({ nomeVendedor: z.string(), filtros: filtrosSchema.optional() })).query(({ input }) => getClientesVendedor(input.nomeVendedor, input.filtros)),
    evolucaoConsolidada: publicProcedure.input(filtrosSchema).query(({ input }) => getEvolucaoConsolidada(input)),
    clientesConsolidados: publicProcedure.input(filtrosSchema).query(({ input }) => getClientesConsolidados(input)),
    projetos: publicProcedure
      .input(z.object({ filtros: filtrosSchema, nomeVendedor: z.string().optional() }))
      .query(({ input }) => getProjetoRepresentatividade(input.filtros, input.nomeVendedor)),
  }),

  // ─── Clientes ───────────────────────────────────────────────────────────────
  clientes: router({
    lista: publicProcedure.input(filtrosSchema).query(({ input }) => getListaClientes(input)),
    historico: publicProcedure.input(z.object({ codParc: z.number() })).query(({ input }) => getHistoricoCliente(input.codParc)),
    mix: publicProcedure.input(z.object({ codParc: z.number() })).query(({ input }) => getMixCliente(input.codParc)),
    saudeCarteira: publicProcedure.input(filtrosSchema).query(({ input }) => getSaudeCarteira(input)),
    vendasPorEstado: publicProcedure
      .input(z.object({ filtros: filtrosSchema.optional(), codParc: z.number().optional() }))
      .query(({ input }) => getVendasPorEstado(input.filtros ?? {}, input.codParc)),
  }),

  // ─── Produtos ───────────────────────────────────────────────────────────────
  produtos: router({
    performance: publicProcedure.input(filtrosSchema).query(({ input }) => getPerformanceProdutos(input)),
    evolucao: publicProcedure.input(z.object({ codProduto: z.number(), filtros: filtrosSchema.optional() })).query(({ input }) =>
      getEvolucaoProduto(input.codProduto, input.filtros ?? {})
    ),
    evolucaoConsolidada: publicProcedure.input(filtrosSchema).query(({ input }) => getEvolucaoProdutosConsolidada(input)),
  }),

  // ─── Segmentos ──────────────────────────────────────────────────────────────
  segmentos: router({
    performance: publicProcedure.input(filtrosSchema).query(({ input }) => getPerformanceSegmentos(input)),
    evolucao: publicProcedure.input(z.object({ segmento: z.string() })).query(({ input }) => getEvolucaoSegmento(input.segmento)),
  }),

  // ─── Pipeline ───────────────────────────────────────────────────────────────
  pipeline: router({
    funil: publicProcedure.input(filtrosSchema).query(({ input }) => getPipelineComercial(input)),
    detalhado: publicProcedure.input(filtrosSchema).query(({ input }) => getPipelineDetalhado(input)),
  }),

  // ─── Insights de IA ─────────────────────────────────────────────────────────
  insights: router({
    lista: publicProcedure
      .input(z.object({ tipo: z.string().optional(), prioridade: z.string().optional(), status: z.string().optional() }).optional())
      .query(({ input }) => getInsights(input ?? {})),

    atualizarStatus: protectedProcedure
      .input(z.object({ id: z.number(), status: z.enum(["ABERTO", "EM_ANDAMENTO", "CONCLUIDO", "DESCARTADO"]) }))
      .mutation(({ input }) => updateInsightStatus(input.id, input.status)),

    gerar: protectedProcedure.mutation(async () => {
      // Buscar dados para análise
      const [clientes, produtos, segmentos, pipeline] = await Promise.all([
        getListaClientes({}),
        getPerformanceProdutos({}),
        getPerformanceSegmentos({}),
        getPipelineComercial({}),
      ]);

      if (clientes.length === 0) {
        return { gerados: 0, mensagem: "Nenhum dado disponível para análise." };
      }

      // Calcular status dos clientes
      const hoje = new Date();
      const clientesComStatus = clientes.map((c) => {
        const ultima = c.ultimaCompra ? new Date(c.ultimaCompra) : null;
        const diasSemCompra = ultima ? Math.floor((hoje.getTime() - ultima.getTime()) / (1000 * 60 * 60 * 24)) : 999;
        const status = diasSemCompra <= 180 ? "ATIVO" : diasSemCompra <= 365 ? "EM_RISCO" : "INATIVO";
        return { ...c, diasSemCompra, status };
      });

      const totalFaturamento = clientes.reduce((s, c) => s + Number(c.faturamento), 0);
      const mediaFaturamento = totalFaturamento / clientes.length;

      // Preparar contexto para IA
      const contexto = {
        totalClientes: clientes.length,
        clientesAtivos: clientesComStatus.filter((c) => c.status === "ATIVO").length,
        clientesEmRisco: clientesComStatus.filter((c) => c.status === "EM_RISCO").length,
        clientesInativos: clientesComStatus.filter((c) => c.status === "INATIVO").length,
        mediaFaturamentoCliente: mediaFaturamento,
        topClientes: clientesComStatus.slice(0, 10).map((c) => ({
          nome: c.razaoSocial,
          faturamento: Number(c.faturamento),
          produtos: Number(c.produtos),
          status: c.status,
          diasSemCompra: c.diasSemCompra,
        })),
        topProdutos: produtos.slice(0, 10).map((p) => ({
          nome: p.nomeProduto,
          faturamento: Number(p.faturamento),
          clientes: Number(p.clientes),
        })),
        segmentos: segmentos.map((s) => ({
          nome: s.segmento,
          faturamento: Number(s.faturamento),
          clientes: Number(s.clientes),
        })),
        pipeline: pipeline.map((p) => ({
          tipo: p.tipoReceita,
          faturamento: Number(p.faturamento),
          clientes: Number(p.clientes),
        })),
      };

      const prompt = `Você é um analista de vendas B2B especializado em ingredientes alimentícios. Analise os dados abaixo e gere insights acionáveis em JSON.

DADOS:
${JSON.stringify(contexto, null, 2)}

Gere exatamente 8 insights no formato JSON array. Cada insight deve ter:
- tipo: um de [POTENCIAL_NAO_EXPLORADO, RISCO_QUEDA, PRODUTO_CRESCIMENTO, OPORTUNIDADE_VOLUME, EXPANSAO_MIX, SEGMENTO_EXPANSAO, SEGMENTO_RETRACAO, CLIENTE_INATIVO]
- nomeCliente: nome do cliente (se aplicável, senão null)
- nomeProduto: nome do produto (se aplicável, senão null)
- segmento: nome do segmento (se aplicável, senão null)
- nomeVendedor: vendedor responsável (se aplicável, senão null)
- descricao: descrição detalhada e acionável do insight (2-3 frases)
- impactoEstimadoR: impacto estimado em R$ (número)
- impactoEstimadoKg: impacto estimado em KG (número)
- prioridade: ALTA, MEDIA ou BAIXA

Responda APENAS com o JSON array, sem markdown ou explicações.`;

      const response = await invokeLLM({
        messages: [
          { role: "system", content: "Você é um analista de vendas B2B. Responda sempre em JSON válido." },
          { role: "user", content: prompt },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "insights_vendas",
            strict: true,
            schema: {
              type: "object",
              properties: {
                insights: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      tipo: { type: "string" },
                      nomeCliente: { type: ["string", "null"] },
                      nomeProduto: { type: ["string", "null"] },
                      segmento: { type: ["string", "null"] },
                      nomeVendedor: { type: ["string", "null"] },
                      descricao: { type: "string" },
                      impactoEstimadoR: { type: "number" },
                      impactoEstimadoKg: { type: "number" },
                      prioridade: { type: "string" },
                    },
                    required: ["tipo", "nomeCliente", "nomeProduto", "segmento", "nomeVendedor", "descricao", "impactoEstimadoR", "impactoEstimadoKg", "prioridade"],
                    additionalProperties: false,
                  },
                },
              },
              required: ["insights"],
              additionalProperties: false,
            },
          },
        },
      });

      const rawContent = response.choices[0]?.message?.content;
      const content = typeof rawContent === "string" ? rawContent : null;
      if (!content) return { gerados: 0, mensagem: "Sem resposta da IA." };

      const parsed = JSON.parse(content);
      const insightsList = parsed.insights ?? parsed;

      // Limpar insights antigos e inserir novos
      await deleteInsights();
      for (const ins of insightsList) {
        await upsertInsight({
          tipoInsight: ins.tipo,
          nomeCliente: ins.nomeCliente,
          nomeProduto: ins.nomeProduto,
          segmento: ins.segmento,
          nomeVendedor: ins.nomeVendedor,
          descricao: ins.descricao,
          impactoEstimadoR: ins.impactoEstimadoR?.toString(),
          impactoEstimadoKg: ins.impactoEstimadoKg?.toString(),
          prioridade: ins.prioridade,
        });
      }

      return { gerados: insightsList.length, mensagem: `${insightsList.length} insights gerados com sucesso.` };
    }),
  }),

  // ─── Tarefas ──────────────────────────────────────────────────────────────────────
  tasks: router({
    list: publicProcedure
      .input(z.object({ status: z.string().optional(), prioridade: z.string().optional() }).optional())
      .query(({ input }) => listTasks(input ?? {})),

    create: protectedProcedure
      .input(z.object({
        titulo: z.string().min(1),
        descricao: z.string().optional(),
        status: z.enum(["A_FAZER", "EM_ANDAMENTO", "CONCLUIDA", "CANCELADA"]).optional(),
        prioridade: z.enum(["BAIXA", "MEDIA", "ALTA", "URGENTE"]).optional(),
        responsavel: z.string().optional(),
        prazo: z.string().optional(),
      }))
      .mutation(({ input, ctx }) => createTask({
        titulo: input.titulo,
        descricao: input.descricao,
        status: input.status ?? "A_FAZER",
        prioridade: input.prioridade ?? "MEDIA",
        responsavel: input.responsavel,
        prazo: input.prazo ? new Date(input.prazo) : undefined,
        criadoPor: ctx.user.name ?? ctx.user.email ?? "Usuário",
        criadoPorId: ctx.user.id,
      })),

    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        titulo: z.string().min(1).optional(),
        descricao: z.string().optional(),
        status: z.enum(["A_FAZER", "EM_ANDAMENTO", "CONCLUIDA", "CANCELADA"]).optional(),
        prioridade: z.enum(["BAIXA", "MEDIA", "ALTA", "URGENTE"]).optional(),
        responsavel: z.string().optional(),
        prazo: z.string().optional().nullable(),
      }))
      .mutation(({ input }) => {
        const { id, prazo, ...rest } = input;
        return updateTask(id, {
          ...rest,
          prazo: prazo ? new Date(prazo) : undefined,
        });
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(({ input }) => deleteTask(input.id)),
  }),

  // ─── Chatbot ──────────────────────────────────────────────────────────────────────
  chatbot: router({
    history: protectedProcedure
      .input(z.object({ sessionId: z.string() }))
      .query(({ input }) => getChatHistory(input.sessionId)),

    send: protectedProcedure
      .input(z.object({
        sessionId: z.string(),
        message: z.string().min(1),
      }))
      .mutation(async ({ input, ctx }) => {
        // Salvar mensagem do usuário
        await saveChatMessage({
          sessionId: input.sessionId,
          userId: ctx.user.id,
          role: "user",
          content: input.message,
        });

        // Buscar histórico recente para contexto
        const history = await getChatHistory(input.sessionId, 20);

        // Buscar contexto comercial resumido
        const [kpis, vendedores, segmentos] = await Promise.all([
          getKpisGlobais({}),
          getPerformanceVendedores({}),
          getPerformanceSegmentos({}),
        ]);

        const contextoComercial = `
Dados comerciais atuais:
- Faturamento Líquido: R$ ${Number(kpis?.faturamentoTotal ?? 0).toLocaleString("pt-BR")}
- Volume Líquido: ${Number(kpis?.volumeTotal ?? 0).toLocaleString("pt-BR")} kg
- Preço Médio: R$ ${Number(kpis?.precoMedio ?? 0).toLocaleString("pt-BR")}/kg
- Clientes Ativos: ${kpis?.clientesAtivos ?? 0}
- Produtos Vendidos: ${kpis?.produtosVendidos ?? 0}
- Top Vendedores: ${vendedores.slice(0, 5).map((v) => `${v.nomeVendedor} (R$ ${Number(v.faturamento).toLocaleString("pt-BR")})`).join(", ")}
- Top Segmentos: ${segmentos.slice(0, 5).map((s) => `${s.segmento} (R$ ${Number(s.faturamento).toLocaleString("pt-BR")})`).join(", ")}
`;

        // Montar mensagens para a IA
        const messages: { role: "system" | "user" | "assistant"; content: string }[] = [
          {
            role: "system",
            content: `Você é um assistente de análise comercial B2B especializado em ingredientes alimentícios. Responda sempre em português brasileiro de forma clara, objetiva e acionável. Use os dados comerciais abaixo como contexto quando relevante.\n\n${contextoComercial}`,
          },
          ...history.slice(-18).map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
        ];

        const response = await invokeLLM({ messages });
        const assistantContent = response.choices[0]?.message?.content ?? "Desculpe, não consegui processar sua mensagem.";
        const content = typeof assistantContent === "string" ? assistantContent : JSON.stringify(assistantContent);

        // Salvar resposta da IA
        await saveChatMessage({
          sessionId: input.sessionId,
          userId: ctx.user.id,
          role: "assistant",
          content,
        });

        return { content };
      }),

    clear: protectedProcedure
      .input(z.object({ sessionId: z.string() }))
      .mutation(({ input }) => clearChatHistory(input.sessionId)),
  }),

  // ─── Uploads / Importação ──────────────────────────────────────────────────────────────────────
  uploads: router({
    lista: publicProcedure.query(() => getUploads()),

    processar: protectedProcedure
      .input(z.object({ base64: z.string(), nomeArquivo: z.string() }))
      .mutation(async ({ input, ctx }) => {
        const uploadId = await createUpload(input.nomeArquivo, ctx.user.id);

        try {
          const buffer = Buffer.from(input.base64, "base64");
          const resultado = await processarExcel(buffer, uploadId);

          await updateUpload(uploadId, {
            status: "concluido",
            totalRegistros: resultado.total,
            registrosImportados: resultado.importados,
            registrosErro: resultado.erros,
          });

          return { uploadId, ...resultado };
        } catch (err: any) {
          await updateUpload(uploadId, {
            status: "erro",
            erroMensagem: err?.message ?? "Erro desconhecido",
          });
          throw err;
        }
      }),
  }),
});

export type AppRouter = typeof appRouter;
