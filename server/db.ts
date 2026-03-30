import { and, desc, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, dimCliente, dimProduto, dimVendedor, fatoVendas, insights, uploads, users } from "../drizzle/schema";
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

// ─── Filtros helpers ──────────────────────────────────────────────────────────
export interface FiltrosGlobais {
  mercado?: string;
  vendedor?: string;
  projeto?: string;
  dataInicio?: string;
  dataFim?: string;
  codParc?: number;
  grupoProduto?: string;
  tipoReceita?: string;
}

function buildWhere(f: FiltrosGlobais) {
  const conds = [];
  if (f.mercado) conds.push(eq(fatoVendas.mercadoVendas, f.mercado));
  if (f.vendedor) conds.push(eq(fatoVendas.nomeVendedor, f.vendedor));
  if (f.projeto) conds.push(eq(fatoVendas.projeto, f.projeto));
  if (f.dataInicio) conds.push(sql`${fatoVendas.dtPrevEntregaEmbarque} >= ${f.dataInicio}`);
  if (f.dataFim) conds.push(sql`${fatoVendas.dtPrevEntregaEmbarque} <= ${f.dataFim}`);
  if (f.codParc) conds.push(eq(fatoVendas.codParc, f.codParc));
  if (f.grupoProduto) conds.push(eq(fatoVendas.grupoProduto, f.grupoProduto));
  if (f.tipoReceita) conds.push(eq(fatoVendas.tipoReceita, f.tipoReceita as any));
  return conds.length > 0 ? and(...conds) : undefined;
}

// ─── Dashboard KPIs ──────────────────────────────────────────────────────────
export async function getKpisGlobais(f: FiltrosGlobais) {
  const db = await getDb();
  if (!db) return null;
  const where = buildWhere(f);

  const [result] = await db
    .select({
      faturamentoTotal: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.flagDevolucao} = 0 THEN ${fatoVendas.valorPendente} ELSE 0 END), 0)`,
      volumeTotal: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.flagDevolucao} = 0 THEN ${fatoVendas.qtdPendenteKg} ELSE 0 END), 0)`,
      faturamentoDevolucao: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.flagDevolucao} = 1 THEN ${fatoVendas.valorPendente} ELSE 0 END), 0)`,
      volumeDevolucao: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.flagDevolucao} = 1 THEN ${fatoVendas.qtdPendenteKg} ELSE 0 END), 0)`,
      totalRegistros: sql<number>`COUNT(*)`,
      clientesUnicos: sql<number>`COUNT(DISTINCT ${fatoVendas.codParc})`,
      produtosUnicos: sql<number>`COUNT(DISTINCT ${fatoVendas.codProduto})`,
    })
    .from(fatoVendas)
    .where(where);

  const faturamentoLiquido = Number(result.faturamentoTotal) - Number(result.faturamentoDevolucao);
  const volumeLiquido = Number(result.volumeTotal) - Number(result.volumeDevolucao);
  const precoMedio = volumeLiquido > 0 ? faturamentoLiquido / volumeLiquido : 0;

  return {
    faturamentoTotal: faturamentoLiquido,
    volumeTotal: volumeLiquido,
    precoMedio,
    faturamentoDevolucao: Number(result.faturamentoDevolucao),
    volumeDevolucao: Number(result.volumeDevolucao),
    clientesAtivos: Number(result.clientesUnicos),
    produtosVendidos: Number(result.produtosUnicos),
    totalRegistros: Number(result.totalRegistros),
  };
}

export async function getEvolucaoMensal(f: FiltrosGlobais) {
  const db = await getDb();
  if (!db) return [];
  const where = buildWhere(f);

  return db
    .select({
      mes: sql<string>`DATE_FORMAT(${fatoVendas.dtPrevEntregaEmbarque}, '%Y-%m')`,
      faturamento: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.flagDevolucao} = 0 THEN ${fatoVendas.valorPendente} ELSE -${fatoVendas.valorPendente} END), 0)`,
      volume: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.flagDevolucao} = 0 THEN ${fatoVendas.qtdPendenteKg} ELSE -${fatoVendas.qtdPendenteKg} END), 0)`,
      devolucoes: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.flagDevolucao} = 1 THEN ${fatoVendas.valorPendente} ELSE 0 END), 0)`,
      vendaFirme: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.tipoReceita} = 'VENDA_FIRME' AND ${fatoVendas.flagDevolucao} = 0 THEN ${fatoVendas.valorPendente} ELSE 0 END), 0)`,
      forecast: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.tipoReceita} = 'FORECAST' THEN ${fatoVendas.valorPendente} ELSE 0 END), 0)`,
      novoProjeto: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.tipoReceita} = 'NOVO_PROJETO' THEN ${fatoVendas.valorPendente} ELSE 0 END), 0)`,
    })
    .from(fatoVendas)
    .where(where)
    .groupBy(sql`DATE_FORMAT(dt_prev_entrega_embarque, '%Y-%m')`)
    .orderBy(sql`DATE_FORMAT(dt_prev_entrega_embarque, '%Y-%m')`);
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
      faturamento: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.flagDevolucao} = 0 THEN ${fatoVendas.valorPendente} ELSE -${fatoVendas.valorPendente} END), 0)`,
      volume: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.flagDevolucao} = 0 THEN ${fatoVendas.qtdPendenteKg} ELSE -${fatoVendas.qtdPendenteKg} END), 0)`,
      clientes: sql<number>`COUNT(DISTINCT ${fatoVendas.codParc})`,
      produtos: sql<number>`COUNT(DISTINCT ${fatoVendas.codProduto})`,
      devolucoes: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.flagDevolucao} = 1 THEN ${fatoVendas.valorPendente} ELSE 0 END), 0)`,
    })
    .from(fatoVendas)
    .where(where)
    .groupBy(fatoVendas.nomeVendedor)
    .orderBy(sql`SUM(CASE WHEN ${fatoVendas.flagDevolucao} = 0 THEN ${fatoVendas.valorPendente} ELSE -${fatoVendas.valorPendente} END) DESC`);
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
      faturamento: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.flagDevolucao} = 0 THEN ${fatoVendas.valorPendente} ELSE -${fatoVendas.valorPendente} END), 0)`,
      volume: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.flagDevolucao} = 0 THEN ${fatoVendas.qtdPendenteKg} ELSE -${fatoVendas.qtdPendenteKg} END), 0)`,
      clientes: sql<number>`COUNT(DISTINCT ${fatoVendas.codParc})`,
    })
    .from(fatoVendas)
    .where(and(...conds))
    .groupBy(sql`DATE_FORMAT(dt_prev_entrega_embarque, '%Y-%m')`)
    .orderBy(sql`DATE_FORMAT(dt_prev_entrega_embarque, '%Y-%m')`);
}

export async function getClientesVendedor(vendedor: string) {
  const db = await getDb();
  if (!db) return [];

  return db
    .select({
      codParc: fatoVendas.codParc,
      razaoSocial: dimCliente.razaoSocial,
      perfilParceiro: fatoVendas.perfilParceiro,
      faturamento: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.flagDevolucao} = 0 THEN ${fatoVendas.valorPendente} ELSE -${fatoVendas.valorPendente} END), 0)`,
      volume: sql<number>`COALESCE(SUM(${fatoVendas.qtdPendenteKg}), 0)`,
      ultimaCompra: sql<string>`MAX(${fatoVendas.dtPrevEntregaEmbarque})`,
    })
    .from(fatoVendas)
    .leftJoin(dimCliente, eq(fatoVendas.codParc, dimCliente.codParc))
    .where(eq(fatoVendas.nomeVendedor, vendedor))
    .groupBy(fatoVendas.codParc, dimCliente.razaoSocial, fatoVendas.perfilParceiro)
    .orderBy(sql`SUM(CASE WHEN ${fatoVendas.flagDevolucao} = 0 THEN ${fatoVendas.valorPendente} ELSE -${fatoVendas.valorPendente} END) DESC`);
}

// ─── Clientes ─────────────────────────────────────────────────────────────────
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
      faturamento: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.flagDevolucao} = 0 THEN ${fatoVendas.valorPendente} ELSE -${fatoVendas.valorPendente} END), 0)`,
      volume: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.flagDevolucao} = 0 THEN ${fatoVendas.qtdPendenteKg} ELSE 0 END), 0)`,
      produtos: sql<number>`COUNT(DISTINCT ${fatoVendas.codProduto})`,
      pedidos: sql<number>`COUNT(DISTINCT ${fatoVendas.nroUnico})`,
      ultimaCompra: sql<string>`MAX(${fatoVendas.dtPrevEntregaEmbarque})`,
      primeiraCompra: sql<string>`MIN(${fatoVendas.dtPrevEntregaEmbarque})`,
    })
    .from(fatoVendas)
    .leftJoin(dimCliente, eq(fatoVendas.codParc, dimCliente.codParc))
    .where(where)
    .groupBy(fatoVendas.codParc, dimCliente.razaoSocial, fatoVendas.perfilParceiro, fatoVendas.nomeVendedor, fatoVendas.uf)
    .orderBy(sql`SUM(CASE WHEN ${fatoVendas.flagDevolucao} = 0 THEN ${fatoVendas.valorPendente} ELSE -${fatoVendas.valorPendente} END) DESC`);
}

export async function getHistoricoCliente(codParc: number) {
  const db = await getDb();
  if (!db) return [];

  return db
    .select({
      mes: sql<string>`DATE_FORMAT(${fatoVendas.dtPrevEntregaEmbarque}, '%Y-%m')`,
      faturamento: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.flagDevolucao} = 0 THEN ${fatoVendas.valorPendente} ELSE -${fatoVendas.valorPendente} END), 0)`,
      volume: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.flagDevolucao} = 0 THEN ${fatoVendas.qtdPendenteKg} ELSE 0 END), 0)`,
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
      faturamento: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.flagDevolucao} = 0 THEN ${fatoVendas.valorPendente} ELSE -${fatoVendas.valorPendente} END), 0)`,
      volume: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.flagDevolucao} = 0 THEN ${fatoVendas.qtdPendenteKg} ELSE 0 END), 0)`,
      clientes: sql<number>`COUNT(DISTINCT ${fatoVendas.codParc})`,
      pedidos: sql<number>`COUNT(DISTINCT ${fatoVendas.nroUnico})`,
    })
    .from(fatoVendas)
    .leftJoin(dimProduto, eq(fatoVendas.codProduto, dimProduto.codProduto))
    .where(where)
    .groupBy(fatoVendas.codProduto, dimProduto.nomeProduto, fatoVendas.grupoProduto)
    .orderBy(sql`SUM(CASE WHEN ${fatoVendas.flagDevolucao} = 0 THEN ${fatoVendas.valorPendente} ELSE -${fatoVendas.valorPendente} END) DESC`);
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
export async function getPerformanceSegmentos(f: FiltrosGlobais) {
  const db = await getDb();
  if (!db) return [];
  const where = buildWhere(f);

  return db
    .select({
      segmento: fatoVendas.perfilParceiro,
      faturamento: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.flagDevolucao} = 0 THEN ${fatoVendas.valorPendente} ELSE -${fatoVendas.valorPendente} END), 0)`,
      volume: sql<number>`COALESCE(SUM(CASE WHEN ${fatoVendas.flagDevolucao} = 0 THEN ${fatoVendas.qtdPendenteKg} ELSE 0 END), 0)`,
      clientes: sql<number>`COUNT(DISTINCT ${fatoVendas.codParc})`,
      produtos: sql<number>`COUNT(DISTINCT ${fatoVendas.codProduto})`,
    })
    .from(fatoVendas)
    .where(where)
    .groupBy(fatoVendas.perfilParceiro)
    .orderBy(sql`SUM(CASE WHEN ${fatoVendas.flagDevolucao} = 0 THEN ${fatoVendas.valorPendente} ELSE -${fatoVendas.valorPendente} END) DESC`);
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
