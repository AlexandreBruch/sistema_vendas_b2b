import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, dimCliente, dimProduto, dimVendedor, fatoVendas, insights, uploads, users, tasks, chatMessages, InsertTask, orcamento2026 } from "../drizzle/schema";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

// ─── Auth ─────────────────────────────────────────────────────────────────────
export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) return;

  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};
  const textFields = ["name", "email", "loginMethod"] as const;

  for (const field of textFields) {
    const value = user[field];
    if (value === undefined) continue;
    const normalized = value ?? null;
    values[field] = normalized;
    updateSet[field] = normalized;
  }

  if (user.lastSignedIn !== undefined) {
    values.lastSignedIn = user.lastSignedIn;
    updateSet.lastSignedIn = user.lastSignedIn;
  }
  if (user.role !== undefined) {
    values.role = user.role;
    updateSet.role = user.role;
  } else if (user.openId === ENV.ownerOpenId) {
    values.role = "admin";
    updateSet.role = "admin";
  }

  if (!values.lastSignedIn) values.lastSignedIn = new Date();
  if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();

  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

// ─── // ─── Filtros helpers ────────────────────────────────────────────
export interface FiltrosGlobais {
  // Multi-select (preferred)
  mercados?: string[];
  vendedores?: string[];
  projetos?: string[];
  gruposProduto?: string[];
  tiposReceita?: string[];
  // Single-select legacy (fallback)
  mercado?: string;
  vendedor?: string;
  projeto?: string;
  grupoProduto?: string;
  tipoReceita?: string;
  // Date range
  dataInicio?: string;
  dataFim?: string;
  codParc?: number;
}
function buildWhere(f: FiltrosGlobais) {
  const conds = [];
  // Multi-select takes precedence over single-select
  const mercados = f.mercados?.length ? f.mercados : (f.mercado ? [f.mercado] : []);
  const vendedores = f.vendedores?.length ? f.vendedores : (f.vendedor ? [f.vendedor] : []);
  const projetos = f.projetos?.length ? f.projetos : (f.projeto ? [f.projeto] : []);
  const grupos = f.gruposProduto?.length ? f.gruposProduto : (f.grupoProduto ? [f.grupoProduto] : []);
  const tipos = f.tiposReceita?.length ? f.tiposReceita : (f.tipoReceita ? [f.tipoReceita] : []);
  if (mercados.length === 1) conds.push(eq(fatoVendas.mercadoVendas, mercados[0]));
  else if (mercados.length > 1) conds.push(inArray(fatoVendas.mercadoVendas, mercados));
  if (vendedores.length === 1) conds.push(eq(fatoVendas.nomeVendedor, vendedores[0]));
  else if (vendedores.length > 1) conds.push(inArray(fatoVendas.nomeVendedor, vendedores));
  if (projetos.length === 1) conds.push(eq(fatoVendas.projeto, projetos[0]));
  else if (projetos.length > 1) conds.push(inArray(fatoVendas.projeto, projetos));
  if (grupos.length === 1) conds.push(eq(fatoVendas.grupoProduto, grupos[0]));
  else if (grupos.length > 1) conds.push(inArray(fatoVendas.grupoProduto, grupos));
  if (tipos.length === 1) conds.push(eq(fatoVendas.tipoReceita, tipos[0] as any));
  else if (tipos.length > 1) conds.push(inArray(fatoVendas.tipoReceita, tipos as any[]));
  if (f.dataInicio) conds.push(sql`${fatoVendas.dtPrevEntregaEmbarque} >= ${f.dataInicio}`);
  if (f.dataFim) conds.push(sql`${fatoVendas.dtPrevEntregaEmbarque} <= ${f.dataFim}`);
  if (f.codParc) conds.push(eq(fatoVendas.codParc, f.codParc));
  return conds.length > 0 ? and(...conds) : undefined;
}

// ─── Dashboard KPIs ──────────────────────────────────────────────────────────
export async function getKpisGlobais(f: FiltrosGlobais) {
  const db = await getDb();
  if (!db) return null;
  const where = buildWhere(f);

  const [result] = await db
    .select({
      faturamentoBruto: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.tipoReceita} != 'DEVOLUCAO' THEN ${fatoVendas.valorPendente} ELSE 0 END), 0)`,
      volumeBruto: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.tipoReceita} != 'DEVOLUCAO' THEN ${fatoVendas.qtdPendenteKg} ELSE 0 END), 0)`,
      faturamentoDevolucao: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.tipoReceita} = 'DEVOLUCAO' THEN ${fatoVendas.valorPendente} ELSE 0 END), 0)`,
      volumeDevolucao: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.tipoReceita} = 'DEVOLUCAO' THEN ${fatoVendas.qtdPendenteKg} ELSE 0 END), 0)`,
      totalRegistros: sql<number>`COUNT(*)`,
      clientesUnicos: sql<number>`COUNT(DISTINCT ${fatoVendas.codParc})`,
      produtosUnicos: sql<number>`COUNT(DISTINCT ${fatoVendas.codProduto})`,
    })
    .from(fatoVendas)
    .where(where);

  const faturamentoBruto = Number(result.faturamentoBruto);
  const faturamentoDevolucao = Number(result.faturamentoDevolucao);
  const volumeBruto = Number(result.volumeBruto);
  const volumeDevolucao = Number(result.volumeDevolucao);
  const faturamentoLiquido = faturamentoBruto - faturamentoDevolucao;
  const volumeLiquido = volumeBruto - volumeDevolucao;
  const precoMedio = volumeLiquido > 0 ? faturamentoLiquido / volumeLiquido : 0;

  return {
    faturamentoTotal: faturamentoLiquido,
    volumeTotal: volumeLiquido,
    precoMedio,
    faturamentoDevolucao,
    volumeDevolucao,
    clientesAtivos: Number(result.clientesUnicos),
    produtosVendidos: Number(result.produtosUnicos),
    totalRegistros: Number(result.totalRegistros),
  };
}

// ─── Orçamento 2026 ──────────────────────────────────────────────────────────

/**
 * Mapeamento de normalização: valores de projeto em fato_vendas → equivalentes em orcamento_2026.
 * fato_vendas: 'Novo Projeto', 'Recorrente', 'Teste Industrial'
 * orcamento_2026: 'NOVOS PROJETOS', 'RECORRENTES'
 */
const PROJETO_ORC_MAP: Record<string, string> = {
  'Novo Projeto':    'NOVOS PROJETOS',
  'novo projeto':    'NOVOS PROJETOS',
  'NOVO PROJETO':    'NOVOS PROJETOS',
  'Recorrente':      'RECORRENTES',
  'recorrente':      'RECORRENTES',
  'RECORRENTE':      'RECORRENTES',
  // já no formato do orçamento (passagem direta)
  'NOVOS PROJETOS':  'NOVOS PROJETOS',
  'RECORRENTES':     'RECORRENTES',
};

/** Constrói condições WHERE para a tabela orcamento_2026 a partir dos filtros globais. */
function buildOrcamentoWhere(f: FiltrosGlobais) {
  const conds: any[] = [];
  const projetosRaw = f.projetos?.length ? f.projetos : (f.projeto ? [f.projeto] : []);
  // Normaliza os valores de projeto para o formato usado em orcamento_2026
  const projetos = Array.from(new Set(projetosRaw.map((p) => PROJETO_ORC_MAP[p] ?? p)));
  const grupos   = f.gruposProduto?.length ? f.gruposProduto : (f.grupoProduto ? [f.grupoProduto] : []);
  const mercados = f.mercados?.length ? f.mercados : (f.mercado ? [f.mercado] : []);
  if (projetos.length === 1) conds.push(eq(orcamento2026.projeto, projetos[0]));
  else if (projetos.length > 1) conds.push(inArray(orcamento2026.projeto, projetos));
  if (grupos.length === 1) conds.push(eq(orcamento2026.grupoProduto, grupos[0]));
  else if (grupos.length > 1) conds.push(inArray(orcamento2026.grupoProduto, grupos));
  if (mercados.length === 1) conds.push(eq(orcamento2026.mercadoVendas, mercados[0]));
  else if (mercados.length > 1) conds.push(inArray(orcamento2026.mercadoVendas, mercados));
  if (f.dataInicio) conds.push(sql`${orcamento2026.dtPrevEntregaEmbarque} >= ${f.dataInicio}`);
  if (f.dataFim)    conds.push(sql`${orcamento2026.dtPrevEntregaEmbarque} <= ${f.dataFim}`);
  if (f.codParc)    conds.push(eq(orcamento2026.codParc, f.codParc));
  return conds.length > 0 ? and(...conds) : undefined;
}

/** Retorna KPIs totais do orçamento 2026, respeitando os filtros globais. */
export async function getOrcamentoKpis(f?: FiltrosGlobais) {
  const db = await getDb();
  if (!db) return null;
  const where = f ? buildOrcamentoWhere(f) : undefined;

  const [result] = await db
    .select({
      faturamentoTotal: sql<number>`COALESCE(SUM(${orcamento2026.valorPendente}), 0)`,
      volumeTotal: sql<number>`COALESCE(SUM(${orcamento2026.qtdPendenteKg}), 0)`,
      totalRegistros: sql<number>`COUNT(*)`,
      clientesUnicos: sql<number>`COUNT(DISTINCT ${orcamento2026.codParc})`,
      produtosUnicos: sql<number>`COUNT(DISTINCT ${orcamento2026.codProduto})`,
    })
    .from(orcamento2026)
    .where(where);

  return {
    faturamentoTotal: Number(result.faturamentoTotal),
    volumeTotal: Number(result.volumeTotal),
    totalRegistros: Number(result.totalRegistros),
    clientesUnicos: Number(result.clientesUnicos),
    produtosUnicos: Number(result.produtosUnicos),
  };
}

/** Retorna a evolução mensal do orçamento 2026, respeitando os filtros globais. */
export async function getOrcamentoMensal(f?: FiltrosGlobais) {
  const db = await getDb();
  if (!db) return [];
  const where = f ? buildOrcamentoWhere(f) : undefined;

  const rows = await db
    .select({
      mes: sql<string>`DATE_FORMAT(${orcamento2026.dtPrevEntregaEmbarque}, '%Y-%m')`,
      faturamento: sql<number>`COALESCE(SUM(${orcamento2026.valorPendente}), 0)`,
      volume: sql<number>`COALESCE(SUM(${orcamento2026.qtdPendenteKg}), 0)`,
    })
    .from(orcamento2026)
    .where(where)
    .groupBy(sql`DATE_FORMAT(dt_prev_entrega_embarque, '%Y-%m')`)
    .orderBy(sql`DATE_FORMAT(dt_prev_entrega_embarque, '%Y-%m')`);

  return rows.map((r) => ({
    mes: r.mes,
    faturamento: Number(r.faturamento),
    volume: Number(r.volume),
  }));
}

/** Retorna os KPIs do ANO ANTERIOR ao período dos filtros, deslocando as datas 1 ano para trás. */
export async function getKpisAnoAnterior(f: FiltrosGlobais) {
  const shiftYear = (iso?: string, delta = -1) => {
    if (!iso) return undefined;
    const d = new Date(iso + "T00:00:00Z");
    d.setUTCFullYear(d.getUTCFullYear() + delta);
    return d.toISOString().split("T")[0];
  };
  return getKpisGlobais({
    ...f,
    dataInicio: shiftYear(f.dataInicio),
    dataFim: shiftYear(f.dataFim),
  });
}

export async function getEvolucaoMensal(f: FiltrosGlobais) {
  const db = await getDb();
  if (!db) return [];
  const where = buildWhere(f);

  return db
    .select({
      mes: sql<string>`DATE_FORMAT(${fatoVendas.dtPrevEntregaEmbarque}, '%Y-%m')`,
      faturamento: sql<number>`COALESCE(SUM(${fatoVendas.valorPendente}), 0)`,
      volume: sql<number>`COALESCE(SUM(${fatoVendas.qtdPendenteKg}), 0)`,
      vendaFirme: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.tipoReceita} = 'VENDA_FIRME' THEN ${fatoVendas.valorPendente} ELSE 0 END), 0)`,
      forecast: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.tipoReceita} = 'FORECAST' THEN ${fatoVendas.valorPendente} ELSE 0 END), 0)`,
      novoProjeto: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.tipoReceita} = 'NOVO_PROJETO' THEN ${fatoVendas.valorPendente} ELSE 0 END), 0)`,
    })
    .from(fatoVendas)
    .where(where)
    .groupBy(sql`DATE_FORMAT(dt_prev_entrega_embarque, '%Y-%m')`)
    .orderBy(sql`DATE_FORMAT(dt_prev_entrega_embarque, '%Y-%m')`);
}

/** Retorna a evolução mensal do ANO ANTERIOR ao período dos filtros.
 * Desloca dataInicio e dataFim 1 ano para trás, mantendo os demais filtros. */
export async function getEvolucaoMensalAnoAnterior(f: FiltrosGlobais) {
  const db = await getDb();
  if (!db) return [];

  // Calcular datas do ano anterior
  const shiftYear = (iso?: string, delta = -1) => {
    if (!iso) return undefined;
    const d = new Date(iso + "T00:00:00Z");
    d.setUTCFullYear(d.getUTCFullYear() + delta);
    return d.toISOString().split("T")[0];
  };

  const fAnt: FiltrosGlobais = {
    ...f,
    dataInicio: shiftYear(f.dataInicio),
    dataFim: shiftYear(f.dataFim),
  };
  const where = buildWhere(fAnt);

  const rows = await db
    .select({
      mes: sql<string>`DATE_FORMAT(${fatoVendas.dtPrevEntregaEmbarque}, '%Y-%m')`,
      faturamento: sql<number>`COALESCE(SUM(${fatoVendas.valorPendente}), 0)`,
      volume: sql<number>`COALESCE(SUM(${fatoVendas.qtdPendenteKg}), 0)`,
    })
    .from(fatoVendas)
    .where(where)
    .groupBy(sql`DATE_FORMAT(dt_prev_entrega_embarque, '%Y-%m')`)
    .orderBy(sql`DATE_FORMAT(dt_prev_entrega_embarque, '%Y-%m')`);

  // Normalizar: trocar o ano de volta para o ano do período atual, para alinhar no eixo X
  const anoAtual = f.dataInicio ? new Date(f.dataInicio + "T00:00:00Z").getUTCFullYear() : null;
  return rows.map((r) => ({
    ...r,
    // mes original é YYYY-MM do ano anterior; substituímos o ano pelo atual para alinhar no gráfico
    mesAlinhado: anoAtual && r.mes ? `${anoAtual}-${r.mes.split("-")[1]}` : r.mes,
    mesOriginal: r.mes,
  }));
}

export async function getKpisPorTipoReceita(f: FiltrosGlobais) {
  const db = await getDb();
  if (!db) return [];
  const where = buildWhere(f);

  return db
    .select({
      tipoReceita: fatoVendas.tipoReceita,
      faturamento: sql<number>`COALESCE(SUM(${fatoVendas.valorPendente}), 0)`,
      volume: sql<number>`COALESCE(SUM(${fatoVendas.qtdPendenteKg}), 0)`,
      clientes: sql<number>`COUNT(DISTINCT ${fatoVendas.codParc})`,
      registros: sql<number>`COUNT(*)`,
    })
    .from(fatoVendas)
    .where(where)
    .groupBy(fatoVendas.tipoReceita);
}

// ─── Vendedores ───────────────────────────────────────────────────────────────
export async function getPerformanceVendedores(f: FiltrosGlobais) {
  const db = await getDb();
  if (!db) return [];
  const where = buildWhere(f);
  return db
    .select({
      nomeVendedor: fatoVendas.nomeVendedor,
      faturamento: sql<number>`COALESCE(SUM(${fatoVendas.valorPendente}), 0)`,
      volume: sql<number>`COALESCE(SUM(${fatoVendas.qtdPendenteKg}), 0)`,
      clientes: sql<number>`COUNT(DISTINCT ${fatoVendas.codParc})`,
      produtos: sql<number>`COUNT(DISTINCT ${fatoVendas.codProduto})`,
      vendaFirme: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.tipoReceita} = 'VENDA_FIRME' THEN ${fatoVendas.valorPendente} ELSE 0 END), 0)`,
      forecast: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.tipoReceita} = 'FORECAST' THEN ${fatoVendas.valorPendente} ELSE 0 END), 0)`,
      novoProjeto: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.tipoReceita} = 'NOVO_PROJETO' THEN ${fatoVendas.valorPendente} ELSE 0 END), 0)`,
      fatNovoProjeto: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.projeto} = 'Novo Projeto' THEN ${fatoVendas.valorPendente} ELSE 0 END), 0)`,
      fatRecorrente: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.projeto} = 'Recorrente' THEN ${fatoVendas.valorPendente} ELSE 0 END), 0)`,
    })
    .from(fatoVendas)
    .where(where)
    .groupBy(fatoVendas.nomeVendedor)
    .orderBy(sql`SUM(${fatoVendas.valorPendente}) DESC`);
}

export async function getEvolucaoVendedor(vendedor: string, f: FiltrosGlobais) {
  const db = await getDb();
  if (!db) return [];
  const conds = [eq(fatoVendas.nomeVendedor, vendedor)];
  if (f.dataInicio) conds.push(sql`${fatoVendas.dtPrevEntregaEmbarque} >= ${f.dataInicio}`);
  if (f.dataFim) conds.push(sql`${fatoVendas.dtPrevEntregaEmbarque} <= ${f.dataFim}`);


  return db
    .select({
      mes: sql<string>`DATE_FORMAT(${fatoVendas.dtPrevEntregaEmbarque}, '%Y-%m')`,
      faturamento: sql<number>`COALESCE(SUM(${fatoVendas.valorPendente}), 0)`,
      volume: sql<number>`COALESCE(SUM(${fatoVendas.qtdPendenteKg}), 0)`,
      clientes: sql<number>`COUNT(DISTINCT ${fatoVendas.codParc})`,
    })
    .from(fatoVendas)
    .where(and(...conds))
    .groupBy(sql`DATE_FORMAT(dt_prev_entrega_embarque, '%Y-%m')`)
    .orderBy(sql`DATE_FORMAT(dt_prev_entrega_embarque, '%Y-%m')`);
}

export async function getClientesVendedor(vendedor: string, extraFiltros?: FiltrosGlobais) {
  const db = await getDb();
  if (!db) return [];
  const extraConds = extraFiltros ? buildWhere(extraFiltros) : undefined;
  const baseCond = eq(fatoVendas.nomeVendedor, vendedor);
  const whereCond = extraConds ? and(baseCond, extraConds) : baseCond;
  return db
    .select({
      codParc: fatoVendas.codParc,
      razaoSocial: dimCliente.razaoSocial,
      perfilParceiro: fatoVendas.perfilParceiro,
      uf: fatoVendas.uf,
      faturamento: sql<number>`COALESCE(SUM(${fatoVendas.valorPendente}), 0)`,
      volume: sql<number>`COALESCE(SUM(${fatoVendas.qtdPendenteKg}), 0)`,
      ultimaCompra: sql<string>`MAX(${fatoVendas.dtPrevEntregaEmbarque})`,
    })
    .from(fatoVendas)
    .leftJoin(dimCliente, eq(fatoVendas.codParc, dimCliente.codParc))
    .where(whereCond)
    .groupBy(fatoVendas.codParc, dimCliente.razaoSocial, fatoVendas.perfilParceiro, fatoVendas.uf)
    .orderBy(sql`SUM(${fatoVendas.valorPendente}) DESC`);
}
export async function getEvolucaoConsolidada(f: FiltrosGlobais) {
  const db = await getDb();
  if (!db) return [];
  const where = buildWhere(f);
  return db
    .select({
      mes: sql<string>`DATE_FORMAT(${fatoVendas.dtPrevEntregaEmbarque}, '%Y-%m')`,
      faturamento: sql<number>`COALESCE(SUM(${fatoVendas.valorPendente}), 0)`,
      volume: sql<number>`COALESCE(SUM(${fatoVendas.qtdPendenteKg}), 0)`,
      clientes: sql<number>`COUNT(DISTINCT ${fatoVendas.codParc})`,
    })
    .from(fatoVendas)
    .where(where)
    .groupBy(sql`DATE_FORMAT(dt_prev_entrega_embarque, '%Y-%m')`)
    .orderBy(sql`DATE_FORMAT(dt_prev_entrega_embarque, '%Y-%m')`);
}

// Top clientes consolidados (todos os vendedores, respeitando filtros globais)
export async function getClientesConsolidados(f: FiltrosGlobais) {
  const db = await getDb();
  if (!db) return [];
  const where = buildWhere(f);
  return db
    .select({
      codParc: fatoVendas.codParc,
      razaoSocial: dimCliente.razaoSocial,
      perfilParceiro: fatoVendas.perfilParceiro,
      nomeVendedor: fatoVendas.nomeVendedor,
      uf: fatoVendas.uf,
      faturamento: sql<number>`COALESCE(SUM(${fatoVendas.valorPendente}), 0)`,
      volume: sql<number>`COALESCE(SUM(${fatoVendas.qtdPendenteKg}), 0)`,
      ultimaCompra: sql<string>`MAX(${fatoVendas.dtPrevEntregaEmbarque})`,
    })
    .from(fatoVendas)
    .leftJoin(dimCliente, eq(fatoVendas.codParc, dimCliente.codParc))
    .where(where)
    .groupBy(fatoVendas.codParc, dimCliente.razaoSocial, fatoVendas.perfilParceiro, fatoVendas.nomeVendedor, fatoVendas.uf)
    .orderBy(sql`SUM(${fatoVendas.valorPendente}) DESC`)
    .limit(20);
}

// ─── Clientes ─────────────────────────────────────────────────────────────────────────────────
export async function getListaClientes(f: FiltrosGlobais) {
  const db = await getDb();
  if (!db) return [];
  const where = buildWhere(f);

  return db
    .select({
      codParc: fatoVendas.codParc,
      razaoSocial: dimCliente.razaoSocial,
      perfilParceiro: fatoVendas.perfilParceiro,
      nomeVendedor: fatoVendas.nomeVendedor,
      uf: fatoVendas.uf,
      faturamento: sql<number>`COALESCE(SUM(${fatoVendas.valorPendente}), 0)`,
      volume: sql<number>`COALESCE(SUM(${fatoVendas.qtdPendenteKg}), 0)`,
      produtos: sql<number>`COUNT(DISTINCT ${fatoVendas.codProduto})`,
      pedidos: sql<number>`COUNT(DISTINCT ${fatoVendas.nroUnico})`,
      ultimaCompra: sql<string>`MAX(${fatoVendas.dtPrevEntregaEmbarque})`,
      primeiraCompra: sql<string>`MIN(${fatoVendas.dtPrevEntregaEmbarque})`,
    })
    .from(fatoVendas)
    .leftJoin(dimCliente, eq(fatoVendas.codParc, dimCliente.codParc))
    .where(where)
    .groupBy(fatoVendas.codParc, dimCliente.razaoSocial, fatoVendas.perfilParceiro, fatoVendas.nomeVendedor, fatoVendas.uf)
    .orderBy(sql`SUM(${fatoVendas.valorPendente}) DESC`);
}

export async function getHistoricoCliente(codParc: number) {
  const db = await getDb();
  if (!db) return [];

  return db
    .select({
      mes: sql<string>`DATE_FORMAT(${fatoVendas.dtPrevEntregaEmbarque}, '%Y-%m')`,
      faturamento: sql<number>`COALESCE(SUM(${fatoVendas.valorPendente}), 0)`,
      volume: sql<number>`COALESCE(SUM(${fatoVendas.qtdPendenteKg}), 0)`,
      produtos: sql<number>`COUNT(DISTINCT ${fatoVendas.codProduto})`,
      tipoReceita: fatoVendas.tipoReceita,
    })
    .from(fatoVendas)
    .where(eq(fatoVendas.codParc, codParc))
    .groupBy(sql`DATE_FORMAT(dt_prev_entrega_embarque, '%Y-%m')`, fatoVendas.tipoReceita)
    .orderBy(sql`DATE_FORMAT(dt_prev_entrega_embarque, '%Y-%m')`);
}

export async function getMixCliente(codParc: number) {
  const db = await getDb();
  if (!db) return [];

  return db
    .select({
      codProduto: fatoVendas.codProduto,
      nomeProduto: dimProduto.nomeProduto,
      grupoProduto: fatoVendas.grupoProduto,
      faturamento: sql<number>`COALESCE(SUM(${fatoVendas.valorPendente}), 0)`,
      volume: sql<number>`COALESCE(SUM(${fatoVendas.qtdPendenteKg}), 0)`,
      pedidos: sql<number>`COUNT(DISTINCT ${fatoVendas.nroUnico})`,
      ultimaCompra: sql<string>`MAX(${fatoVendas.dtPrevEntregaEmbarque})`,
    })
    .from(fatoVendas)
    .leftJoin(dimProduto, eq(fatoVendas.codProduto, dimProduto.codProduto))
    .where(and(eq(fatoVendas.codParc, codParc), eq(fatoVendas.flagDevolucao, false)))
    .groupBy(fatoVendas.codProduto, dimProduto.nomeProduto, fatoVendas.grupoProduto)
    .orderBy(sql`SUM(${fatoVendas.valorPendente}) DESC`);
}

// ─── Produtos ─────────────────────────────────────────────────────────────────
export async function getPerformanceProdutos(f: FiltrosGlobais) {
  const db = await getDb();
  if (!db) return [];
  const where = buildWhere(f);

  return db
    .select({
      codProduto: fatoVendas.codProduto,
      nomeProduto: dimProduto.nomeProduto,
      grupoProduto: fatoVendas.grupoProduto,
      faturamento: sql<number>`COALESCE(SUM(${fatoVendas.valorPendente}), 0)`,
      volume: sql<number>`COALESCE(SUM(${fatoVendas.qtdPendenteKg}), 0)`,
      clientes: sql<number>`COUNT(DISTINCT ${fatoVendas.codParc})`,
      pedidos: sql<number>`COUNT(DISTINCT ${fatoVendas.nroUnico})`,
    })
    .from(fatoVendas)
    .leftJoin(dimProduto, eq(fatoVendas.codProduto, dimProduto.codProduto))
    .where(where)
    .groupBy(fatoVendas.codProduto, dimProduto.nomeProduto, fatoVendas.grupoProduto)
    .orderBy(sql`SUM(${fatoVendas.valorPendente}) DESC`);
}

export async function getEvolucaoProduto(codProduto: number, f: FiltrosGlobais) {
  const db = await getDb();
  if (!db) return [];

  return db
    .select({
      mes: sql<string>`DATE_FORMAT(${fatoVendas.dtPrevEntregaEmbarque}, '%Y-%m')`,
      faturamento: sql<number>`COALESCE(SUM(${fatoVendas.valorPendente}), 0)`,
      volume: sql<number>`COALESCE(SUM(${fatoVendas.qtdPendenteKg}), 0)`,
      clientes: sql<number>`COUNT(DISTINCT ${fatoVendas.codParc})`,
    })
    .from(fatoVendas)
    .where(and(eq(fatoVendas.codProduto, codProduto), eq(fatoVendas.flagDevolucao, false)))
    .groupBy(sql`DATE_FORMAT(dt_prev_entrega_embarque, '%Y-%m')`)
    .orderBy(sql`DATE_FORMAT(dt_prev_entrega_embarque, '%Y-%m')`);
}

// ─── Segmentos ────────────────────────────────────────────────────────────────

// ─── Evolução Consolidada de Produtos ────────────────────────────────────────
export async function getEvolucaoProdutosConsolidada(f: FiltrosGlobais) {
  const db = await getDb();
  if (!db) return [];
  const where = buildWhere(f);
  return db
    .select({
      mes: sql<string>`DATE_FORMAT(${fatoVendas.dtPrevEntregaEmbarque}, '%Y-%m')`,
      faturamento: sql<number>`COALESCE(SUM(${fatoVendas.valorPendente}), 0)`,
      volume: sql<number>`COALESCE(SUM(${fatoVendas.qtdPendenteKg}), 0)`,
      clientes: sql<number>`COUNT(DISTINCT ${fatoVendas.codParc})`,
    })
    .from(fatoVendas)
    .where(where)
    .groupBy(sql`DATE_FORMAT(dt_prev_entrega_embarque, '%Y-%m')`)
    .orderBy(sql`DATE_FORMAT(dt_prev_entrega_embarque, '%Y-%m')`);
}
export async function getPerformanceSegmentos(f: FiltrosGlobais) {
  const db = await getDb();
  if (!db) return [];
  const where = buildWhere(f);

  return db
    .select({
      segmento: fatoVendas.perfilParceiro,
      faturamento: sql<number>`COALESCE(SUM(${fatoVendas.valorPendente}), 0)`,
      volume: sql<number>`COALESCE(SUM(${fatoVendas.qtdPendenteKg}), 0)`,
      clientes: sql<number>`COUNT(DISTINCT ${fatoVendas.codParc})`,
      produtos: sql<number>`COUNT(DISTINCT ${fatoVendas.codProduto})`,
    })
    .from(fatoVendas)
    .where(where)
    .groupBy(fatoVendas.perfilParceiro)
    .orderBy(sql`SUM(${fatoVendas.valorPendente}) DESC`);
}

export async function getClientesRepresentatividade(f: FiltrosGlobais) {
  const db = await getDb();
  if (!db) return [];
  const where = buildWhere(f);
  return db
    .select({
      codParc: fatoVendas.codParc,
      razaoSocial: dimCliente.razaoSocial,
      faturamento: sql<number>`COALESCE(SUM(${fatoVendas.valorPendente}), 0)`,
      volume: sql<number>`COALESCE(SUM(${fatoVendas.qtdPendenteKg}), 0)`,
      produtos: sql<number>`COUNT(DISTINCT ${fatoVendas.codProduto})`,
    })
    .from(fatoVendas)
    .leftJoin(dimCliente, eq(fatoVendas.codParc, dimCliente.codParc))
    .where(where)
    .groupBy(fatoVendas.codParc, dimCliente.razaoSocial)
    .orderBy(sql`SUM(${fatoVendas.valorPendente}) DESC`)
    .limit(15);
}

export async function getProjetoRepresentatividade(f: FiltrosGlobais, nomeVendedor?: string) {
  const db = await getDb();
  if (!db) return [];
  const baseConds = buildWhere(f);
  const whereCond = nomeVendedor
    ? and(baseConds, eq(fatoVendas.nomeVendedor, nomeVendedor))
    : baseConds;
  return db
    .select({
      projeto: fatoVendas.projeto,
      faturamento: sql<number>`COALESCE(SUM(${fatoVendas.valorPendente}), 0)`,
      volume: sql<number>`COALESCE(SUM(${fatoVendas.qtdPendenteKg}), 0)`,
      clientes: sql<number>`COUNT(DISTINCT ${fatoVendas.codParc})`,
    })
    .from(fatoVendas)
    .where(whereCond)
    .groupBy(fatoVendas.projeto)
    .orderBy(sql`SUM(${fatoVendas.valorPendente}) DESC`);
}
export async function getEvolucaoSegmento(segmento: string) {
  const db = await getDb();
  if (!db) return [];

  return db
    .select({
      mes: sql<string>`DATE_FORMAT(${fatoVendas.dtPrevEntregaEmbarque}, '%Y-%m')`,
      faturamento: sql<number>`COALESCE(SUM(${fatoVendas.valorPendente}), 0)`,
      volume: sql<number>`COALESCE(SUM(${fatoVendas.qtdPendenteKg}), 0)`,
    })
    .from(fatoVendas)
    .where(and(eq(fatoVendas.perfilParceiro, segmento), eq(fatoVendas.flagDevolucao, false)))
    .groupBy(sql`DATE_FORMAT(dt_prev_entrega_embarque, '%Y-%m')`)
    .orderBy(sql`DATE_FORMAT(dt_prev_entrega_embarque, '%Y-%m')`);
}

// ─── Pipeline ─────────────────────────────────────────────────────────────────
export async function getPipelineComercial(f: FiltrosGlobais) {
  const db = await getDb();
  if (!db) return [];
  const where = buildWhere(f);

  return db
    .select({
      tipoReceita: fatoVendas.tipoReceita,
      faturamento: sql<number>`COALESCE(SUM(${fatoVendas.valorPendente}), 0)`,
      volume: sql<number>`COALESCE(SUM(${fatoVendas.qtdPendenteKg}), 0)`,
      clientes: sql<number>`COUNT(DISTINCT ${fatoVendas.codParc})`,
      registros: sql<number>`COUNT(*)`,
    })
    .from(fatoVendas)
    .where(where)
    .groupBy(fatoVendas.tipoReceita);
}

export async function getPipelineDetalhado(f: FiltrosGlobais) {
  const db = await getDb();
  if (!db) return [];
  const where = buildWhere(f);

  return db
    .select({
      tipoReceita: fatoVendas.tipoReceita,
      projeto: fatoVendas.projeto,
      codParc: fatoVendas.codParc,
      razaoSocial: dimCliente.razaoSocial,
      nomeVendedor: fatoVendas.nomeVendedor,
      faturamento: sql<number>`COALESCE(SUM(${fatoVendas.valorPendente}), 0)`,
      volume: sql<number>`COALESCE(SUM(${fatoVendas.qtdPendenteKg}), 0)`,
      dtPrevista: sql<string>`MAX(${fatoVendas.dtEntregaCliente})`,
    })
    .from(fatoVendas)
    .leftJoin(dimCliente, eq(fatoVendas.codParc, dimCliente.codParc))
    .where(where)
    .groupBy(fatoVendas.tipoReceita, fatoVendas.projeto, fatoVendas.codParc, dimCliente.razaoSocial, fatoVendas.nomeVendedor)
    .orderBy(fatoVendas.tipoReceita, sql`SUM(${fatoVendas.valorPendente}) DESC`);
}

// ─── Filtros disponíveis ──────────────────────────────────────────────────────
export async function getFiltrosDisponiveis() {
  const db = await getDb();
  if (!db) return { mercados: [], vendedores: [], projetos: [], grupos: [], clientes: [] };

  const [mercados, vendedores, projetos, grupos, clientes] = await Promise.all([
    db.selectDistinct({ value: fatoVendas.mercadoVendas }).from(fatoVendas).where(sql`${fatoVendas.mercadoVendas} IS NOT NULL`),
    db.selectDistinct({ value: fatoVendas.nomeVendedor }).from(fatoVendas).where(sql`${fatoVendas.nomeVendedor} IS NOT NULL`),
    db.selectDistinct({ value: fatoVendas.projeto }).from(fatoVendas).where(sql`${fatoVendas.projeto} IS NOT NULL`),
    db.selectDistinct({ value: fatoVendas.grupoProduto }).from(fatoVendas).where(sql`${fatoVendas.grupoProduto} IS NOT NULL`),
    db.select({ codParc: dimCliente.codParc, razaoSocial: dimCliente.razaoSocial }).from(dimCliente).orderBy(dimCliente.razaoSocial),
  ]);

  return {
    mercados: mercados.map((r) => r.value).filter(Boolean),
    vendedores: vendedores.map((r) => r.value).filter(Boolean),
    projetos: projetos.map((r) => r.value).filter(Boolean),
    grupos: grupos.map((r) => r.value).filter(Boolean),
    clientes,
  };
}

// ─── Insights ─────────────────────────────────────────────────────────────────
export async function getInsights(filtro?: { tipo?: string; prioridade?: string; status?: string }) {
  const db = await getDb();
  if (!db) return [];
  const conds = [];
  if (filtro?.tipo) conds.push(eq(insights.tipoInsight, filtro.tipo as any));
  if (filtro?.prioridade) conds.push(eq(insights.prioridade, filtro.prioridade as any));
  if (filtro?.status) conds.push(eq(insights.status, filtro.status as any));

  return db
    .select()
    .from(insights)
    .where(conds.length > 0 ? and(...conds) : undefined)
    .orderBy(
      sql`CASE ${insights.prioridade} WHEN 'ALTA' THEN 1 WHEN 'MEDIA' THEN 2 ELSE 3 END`,
      desc(insights.geradoEm)
    )
    .limit(100);
}

export async function upsertInsight(data: typeof insights.$inferInsert) {
  const db = await getDb();
  if (!db) return;
  await db.insert(insights).values(data);
}

export async function updateInsightStatus(id: number, status: "ABERTO" | "EM_ANDAMENTO" | "CONCLUIDO" | "DESCARTADO") {
  const db = await getDb();
  if (!db) return;
  await db.update(insights).set({ status }).where(eq(insights.id, id));
}

export async function deleteInsights() {
  const db = await getDb();
  if (!db) return;
  await db.delete(insights);
}

// ─── Uploads ──────────────────────────────────────────────────────────────────
export async function getUploads() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(uploads).orderBy(desc(uploads.createdAt)).limit(20);
}

export async function createUpload(nomeArquivo: string, uploadedBy?: number) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  const [result] = await db.insert(uploads).values({ nomeArquivo, uploadedBy }).$returningId();
  return result.id;
}

export async function updateUpload(id: number, data: Partial<typeof uploads.$inferInsert>) {
  const db = await getDb();
  if (!db) return;
  await db.update(uploads).set(data).where(eq(uploads.id, id));
}

// ─── Importação de dados ──────────────────────────────────────────────────────
export async function importarVendas(registros: typeof fatoVendas.$inferInsert[], uploadId: number) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");

  // Inserir em lotes de 100
  const BATCH = 100;
  let importados = 0;
  for (let i = 0; i < registros.length; i += BATCH) {
    const lote = registros.slice(i, i + BATCH);
    await db.insert(fatoVendas).values(lote);
    importados += lote.length;
  }
  return importados;
}

export async function upsertCliente(data: typeof dimCliente.$inferInsert) {
  const db = await getDb();
  if (!db) return;
  await db
    .insert(dimCliente)
    .values(data)
    .onDuplicateKeyUpdate({ set: { razaoSocial: data.razaoSocial, perfilParceiro: data.perfilParceiro, cidade: data.cidade, uf: data.uf } });
}

export async function upsertProduto(data: typeof dimProduto.$inferInsert) {
  const db = await getDb();
  if (!db) return;
  await db
    .insert(dimProduto)
    .values(data)
    .onDuplicateKeyUpdate({ set: { nomeProduto: data.nomeProduto, grupoProduto: data.grupoProduto } });
}

export async function upsertVendedor(nomeVendedor: string) {
  const db = await getDb();
  if (!db) return;
  await db.insert(dimVendedor).values({ nomeVendedor }).onDuplicateKeyUpdate({ set: { nomeVendedor } });
}

export async function getTotalVendas() {
  const db = await getDb();
  if (!db) return 0;
  const [r] = await db.select({ count: sql<number>`COUNT(*)` }).from(fatoVendas);
  return Number(r.count);
}

// ─── Drill-down por Tipo de Receita ──────────────────────────────────────────
export async function getDrillDownTipoReceita(tipoReceita: string, f: FiltrosGlobais) {
  const db = await getDb();
  if (!db) return [];

  const baseConds = buildWhere({ ...f, tipoReceita });

  // Agrupado por cliente + produto
  return db
    .select({
      codParc: fatoVendas.codParc,
      razaoSocial: dimCliente.razaoSocial,
      codProduto: fatoVendas.codProduto,
      nomeProduto: dimProduto.nomeProduto,
      grupoProduto: fatoVendas.grupoProduto,
      nomeVendedor: fatoVendas.nomeVendedor,
      faturamento: sql<number>`COALESCE(SUM(${fatoVendas.valorPendente}), 0)`,
      volume: sql<number>`COALESCE(SUM(${fatoVendas.qtdPendenteKg}), 0)`,
      registros: sql<number>`COUNT(*)`,
      dtPrevEntrega: sql<string>`MAX(${fatoVendas.dtPrevEntregaEmbarque})`,
    })
    .from(fatoVendas)
    .leftJoin(dimCliente, eq(fatoVendas.codParc, dimCliente.codParc))
    .leftJoin(dimProduto, eq(fatoVendas.codProduto, dimProduto.codProduto))
    .where(baseConds)
    .groupBy(
      fatoVendas.codParc,
      dimCliente.razaoSocial,
      fatoVendas.codProduto,
      dimProduto.nomeProduto,
      fatoVendas.grupoProduto,
      fatoVendas.nomeVendedor
    )
    .orderBy(sql`SUM(${fatoVendas.valorPendente}) DESC`);
}

// ─── Tarefas ──────────────────────────────────────────────────────────────────
export async function listTasks(filters?: { status?: string; prioridade?: string }) {
  const db = await getDb();
  if (!db) return [];
  const conds: any[] = [];
  if (filters?.status) conds.push(eq(tasks.status, filters.status as any));
  if (filters?.prioridade) conds.push(eq(tasks.prioridade, filters.prioridade as any));
  return db
    .select()
    .from(tasks)
    .where(conds.length > 0 ? and(...conds) : undefined)
    .orderBy(desc(tasks.createdAt));
}

export async function createTask(data: Omit<InsertTask, "id" | "createdAt" | "updatedAt">) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  const result = await db.insert(tasks).values(data);
  return { id: (result as any).insertId as number };
}

export async function updateTask(id: number, data: Partial<Omit<InsertTask, "id" | "createdAt" | "updatedAt">>) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  await db.update(tasks).set(data).where(eq(tasks.id, id));
  return { success: true };
}

export async function deleteTask(id: number) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  await db.delete(tasks).where(eq(tasks.id, id));
  return { success: true };
}

// ─── Chat Messages ────────────────────────────────────────────────────────────
export async function getChatHistory(sessionId: string, limit = 50) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.sessionId, sessionId))
    .orderBy(chatMessages.createdAt)
    .limit(limit);
}

export async function saveChatMessage(data: { sessionId: string; userId?: number; role: "user" | "assistant"; content: string }) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  const result = await db.insert(chatMessages).values(data);
  return { id: (result as any).insertId as number };
}

export async function clearChatHistory(sessionId: string) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  await db.delete(chatMessages).where(eq(chatMessages.sessionId, sessionId));
  return { success: true };
}

// ─── Score de Saúde da Carteira ───────────────────────────────────────────────

/**
 * Retorna o score de saúde da carteira de clientes:
 * - novosClientes: compraram no período filtrado mas NÃO compraram no período anterior equivalente
 * - ativos: última compra ≤ 6 meses antes do fim do período
 * - emRisco: última compra entre 6 e 12 meses antes do fim do período
 * - inativos: última compra > 12 meses antes do fim do período
 * - score: 0–100 baseado no mix (ativos=100%, em risco=50%, inativos=0%)
 */
export async function getSaudeCarteira(f: FiltrosGlobais) {
  const db = await getDb();
  if (!db) return null;

  // Data de referência = fim do período filtrado (ou hoje)
  const dataFimRef = f.dataFim ?? new Date().toISOString().slice(0, 10);
  // Duração do período em dias para calcular o período anterior equivalente
  const dataInicioRef = f.dataInicio ?? "2000-01-01";

  const where = buildWhere(f);

  // 1. Última compra de cada cliente em TODA a base (sem filtro de período)
  const ultimaCompraRows = await db
    .select({
      codParc: fatoVendas.codParc,
      razaoSocial: dimCliente.razaoSocial,
      ultimaCompra: sql<string>`MAX(${fatoVendas.dtPrevEntregaEmbarque})`,
    })
    .from(fatoVendas)
    .leftJoin(dimCliente, eq(fatoVendas.codParc, dimCliente.codParc))
    .where(
      (() => {
        // Aplica filtros exceto datas — queremos a última compra de todos os clientes
        // que aparecem no período filtrado
        const conds: any[] = [];
        const mercados = f.mercados?.length ? f.mercados : (f.mercado ? [f.mercado] : []);
        const vendedores = f.vendedores?.length ? f.vendedores : (f.vendedor ? [f.vendedor] : []);
        const projetos = f.projetos?.length ? f.projetos : (f.projeto ? [f.projeto] : []);
        const grupos = f.gruposProduto?.length ? f.gruposProduto : (f.grupoProduto ? [f.grupoProduto] : []);
        const tipos = f.tiposReceita?.length ? f.tiposReceita : (f.tipoReceita ? [f.tipoReceita] : []);
        if (mercados.length === 1) conds.push(eq(fatoVendas.mercadoVendas, mercados[0]));
        else if (mercados.length > 1) conds.push(inArray(fatoVendas.mercadoVendas, mercados));
        if (vendedores.length === 1) conds.push(eq(fatoVendas.nomeVendedor, vendedores[0]));
        else if (vendedores.length > 1) conds.push(inArray(fatoVendas.nomeVendedor, vendedores));
        if (projetos.length === 1) conds.push(eq(fatoVendas.projeto, projetos[0]));
        else if (projetos.length > 1) conds.push(inArray(fatoVendas.projeto, projetos));
        if (grupos.length === 1) conds.push(eq(fatoVendas.grupoProduto, grupos[0]));
        else if (grupos.length > 1) conds.push(inArray(fatoVendas.grupoProduto, grupos));
        if (tipos.length === 1) conds.push(eq(fatoVendas.tipoReceita, tipos[0] as any));
        else if (tipos.length > 1) conds.push(inArray(fatoVendas.tipoReceita, tipos as any[]));
        if (f.codParc) conds.push(eq(fatoVendas.codParc, f.codParc));
        return conds.length > 0 ? and(...conds) : undefined;
      })()
    )
    .groupBy(fatoVendas.codParc, dimCliente.razaoSocial);

  // 2. Clientes que compraram NO período filtrado
  const clientesPeriodoRows = await db
    .selectDistinct({ codParc: fatoVendas.codParc })
    .from(fatoVendas)
    .where(where);
  const clientesPeriodo = new Set(clientesPeriodoRows.map((r) => r.codParc));

  // 3. Clientes que compraram NO PERÍODO ANTERIOR equivalente
  // Calcula duração do período e desloca para trás
  const msInicio = new Date(dataInicioRef).getTime();
  const msFim = new Date(dataFimRef).getTime();
  const durMs = msFim - msInicio;
  const antFim = new Date(msInicio - 1).toISOString().slice(0, 10);
  const antInicio = new Date(msInicio - durMs).toISOString().slice(0, 10);

  const filtroAnt: FiltrosGlobais = { ...f, dataInicio: antInicio, dataFim: antFim };
  const whereAnt = buildWhere(filtroAnt);
  const clientesAntRows = await db
    .selectDistinct({ codParc: fatoVendas.codParc })
    .from(fatoVendas)
    .where(whereAnt);
  const clientesAnt = new Set(clientesAntRows.map((r) => r.codParc));

  // 4. Classifica cada cliente que aparece no período
  const dataRef = new Date(dataFimRef);
  const ms6m  = 6  * 30 * 24 * 60 * 60 * 1000;
  const ms12m = 12 * 30 * 24 * 60 * 60 * 1000;

  const ativos:    { codParc: number | null; razaoSocial: string | null; ultimaCompra: string }[] = [];
  const emRisco:   { codParc: number | null; razaoSocial: string | null; ultimaCompra: string }[] = [];
  const inativos:  { codParc: number | null; razaoSocial: string | null; ultimaCompra: string }[] = [];
  const novos:     { codParc: number | null; razaoSocial: string | null; ultimaCompra: string }[] = [];

  for (const row of ultimaCompraRows) {
    if (!clientesPeriodo.has(row.codParc)) continue; // só clientes do período
    const isNovo = !clientesAnt.has(row.codParc);
    const diffMs = dataRef.getTime() - new Date(row.ultimaCompra).getTime();
    const entry = { codParc: row.codParc, razaoSocial: row.razaoSocial, ultimaCompra: row.ultimaCompra };
    if (isNovo) {
      novos.push(entry);
    } else if (diffMs <= ms6m) {
      ativos.push(entry);
    } else if (diffMs <= ms12m) {
      emRisco.push(entry);
    } else {
      inativos.push(entry);
    }
  }

  const total = ativos.length + emRisco.length + inativos.length + novos.length;
  const score = total > 0
    ? Math.round(((ativos.length + novos.length) * 100 + emRisco.length * 50) / total)
    : 0;

  return {
    score,
    total,
    novos:    { count: novos.length,   clientes: novos.slice(0, 50) },
    ativos:   { count: ativos.length,  clientes: ativos.slice(0, 50) },
    emRisco:  { count: emRisco.length, clientes: emRisco.slice(0, 50) },
    inativos: { count: inativos.length, clientes: inativos.slice(0, 50) },
  };
}

// ─── Vendas por Estado (UF) ──────────────────────────────────────────────────
export async function getVendasPorEstado(f: FiltrosGlobais, codParc?: number) {
  const db = await getDb();
  if (!db) return [];

  const baseCond = buildWhere(f);
  const parcCond = codParc !== undefined ? eq(fatoVendas.codParc, codParc) : undefined;
  const whereCond = baseCond && parcCond ? and(baseCond, parcCond) : baseCond ?? parcCond;

  const rows = await db
    .select({
      uf: fatoVendas.uf,
      faturamento: sql<number>`SUM(${fatoVendas.valorPendente})`,
      volume: sql<number>`SUM(${fatoVendas.qtdPendenteKg})`,
      clientes: sql<number>`COUNT(DISTINCT ${fatoVendas.codParc})`,
    })
    .from(fatoVendas)
    .where(whereCond)
    .groupBy(fatoVendas.uf)
    .orderBy(desc(sql`SUM(${fatoVendas.valorPendente})`));

  const total = rows.reduce((s, r) => s + Number(r.faturamento || 0), 0);
  return rows
    .filter(r => r.uf && r.uf !== 'EX') // excluir exportação
    .map(r => ({
      uf: r.uf!,
      faturamento: Number(r.faturamento || 0),
      volume: Number(r.volume || 0),
      clientes: Number(r.clientes || 0),
      percentual: total > 0 ? Math.round((Number(r.faturamento || 0) / total) * 1000) / 10 : 0,
    }));
}
