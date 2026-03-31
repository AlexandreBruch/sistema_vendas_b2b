import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { z } from "zod";
import {
  getFiltrosDisponiveis,
  getKpisGlobais,
  getEvolucaoMensal,
  getKpisPorTipoReceita,
  getPerformanceVendedores,
  getEvolucaoVendedor,
  getClientesVendedor,
  getListaClientes,
  getHistoricoCliente,
  getMixCliente,
  getPerformanceProdutos,
  getEvolucaoProduto,
  getPerformanceSegmentos,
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
} from "./db";
import { invokeLLM } from "./_core/llm";
import { processarExcel } from "./excel-processor";

const filtrosSchema = z.object({
  mercado: z.string().optional(),
  vendedor: z.string().optional(),
  projeto: z.string().optional(),
  dataInicio: z.string().optional(),
  dataFim: z.string().optional(),
  codParc: z.number().optional(),
  grupoProduto: z.string().optional(),
  tipoReceita: z.string().optional(),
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
    kpisPorTipo: publicProcedure.input(filtrosSchema).query(({ input }) => getKpisPorTipoReceita(input)),
    totalVendas: publicProcedure.query(() => getTotalVendas()),
    drillDown: publicProcedure
      .input(z.object({ tipoReceita: z.string(), filtros: filtrosSchema.optional() }))
      .query(({ input }) => getDrillDownTipoReceita(input.tipoReceita, input.filtros ?? {})),
    segmentos: publicProcedure.input(filtrosSchema).query(({ input }) => getPerformanceSegmentos(input)),
  }),

  // ─── Vendedores ─────────────────────────────────────────────────────────────
  vendedores: router({
    lista: publicProcedure.input(filtrosSchema).query(({ input }) => getPerformanceVendedores(input)),
    performance: publicProcedure.input(filtrosSchema).query(({ input }) => getPerformanceVendedores(input)),
    evolucao: publicProcedure
      .input(z.object({ nomeVendedor: z.string(), filtros: filtrosSchema.optional() }))
      .query(({ input }) => getEvolucaoVendedor(input.nomeVendedor, input.filtros ?? {})),
    clientes: publicProcedure.input(z.object({ nomeVendedor: z.string() })).query(({ input }) => getClientesVendedor(input.nomeVendedor)),
  }),

  // ─── Clientes ───────────────────────────────────────────────────────────────
  clientes: router({
    lista: publicProcedure.input(filtrosSchema).query(({ input }) => getListaClientes(input)),
    historico: publicProcedure.input(z.object({ codParc: z.number() })).query(({ input }) => getHistoricoCliente(input.codParc)),
    mix: publicProcedure.input(z.object({ codParc: z.number() })).query(({ input }) => getMixCliente(input.codParc)),
  }),

  // ─── Produtos ───────────────────────────────────────────────────────────────
  produtos: router({
    performance: publicProcedure.input(filtrosSchema).query(({ input }) => getPerformanceProdutos(input)),
    evolucao: publicProcedure.input(z.object({ codProduto: z.number(), filtros: filtrosSchema.optional() })).query(({ input }) =>
      getEvolucaoProduto(input.codProduto, input.filtros ?? {})
    ),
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

  // ─── Uploads / Importação ────────────────────────────────────────────────────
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
