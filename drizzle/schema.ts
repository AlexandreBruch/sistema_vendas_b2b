import {
  bigint,
  decimal,
  float,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
  date,
  boolean,
  json,
} from "drizzle-orm/mysql-core";

// ─── Auth ────────────────────────────────────────────────────────────────────
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ─── Dimensões ───────────────────────────────────────────────────────────────
export const dimCliente = mysqlTable("dim_cliente", {
  id: int("id").autoincrement().primaryKey(),
  codParc: int("cod_parc").notNull().unique(),
  razaoSocial: varchar("razao_social", { length: 255 }).notNull(),
  perfilParceiro: varchar("perfil_parceiro", { length: 100 }),
  cidade: varchar("cidade", { length: 100 }),
  uf: varchar("uf", { length: 2 }),
  pais: varchar("pais", { length: 100 }),
  tippessoa: varchar("tippessoa", { length: 50 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const dimProduto = mysqlTable("dim_produto", {
  id: int("id").autoincrement().primaryKey(),
  codProduto: bigint("cod_produto", { mode: "number" }).notNull().unique(),
  nomeProduto: varchar("nome_produto", { length: 255 }).notNull(),
  grupoProduto: varchar("grupo_produto", { length: 100 }),
  ncm: varchar("ncm", { length: 20 }),
  descricao: varchar("descricao", { length: 255 }),
  descricaoSabor: varchar("descricao_sabor", { length: 255 }),
  formatoProduto: varchar("formato_produto", { length: 255 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const dimVendedor = mysqlTable("dim_vendedor", {
  id: int("id").autoincrement().primaryKey(),
  nomeVendedor: varchar("nome_vendedor", { length: 100 }).notNull().unique(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

// ─── Fato Vendas ─────────────────────────────────────────────────────────────
export const fatoVendas = mysqlTable(
  "fato_vendas",
  {
    id: int("id").autoincrement().primaryKey(),
    uploadId: int("upload_id"),
    // Identificadores
    nroUnico: bigint("nro_unico", { mode: "number" }).notNull(),
    nroNota: bigint("nro_nota", { mode: "number" }),
    // Tipo de movimento
    tipmov: mysqlEnum("tipmov", ["V", "D", "P"]).notNull(), // V=Venda, D=Devolução, P=Pedido
    tipoReceita: mysqlEnum("tipo_receita", ["VENDA_FIRME", "FORECAST", "NOVO_PROJETO", "DEVOLUCAO"]).notNull(),
    // Datas
    dtNeg: date("dt_neg"),
    dtPrevEntregaEmbarque: date("dt_prev_entrega_embarque"),
    dtEntregaCliente: date("dt_entrega_cliente"),
    dtEmbarqueOriginal: date("dt_embarque_original"),
    dtMov: date("dt_mov"),
    // Referências a dimensões
    codParc: int("cod_parc").notNull(),
    codProduto: bigint("cod_produto", { mode: "number" }).notNull(),
    nomeVendedor: varchar("nome_vendedor", { length: 100 }),
    // Campos TOP
    codTop: int("cod_top"),
    top: varchar("top", { length: 150 }),
    // Campos de negócio
    projeto: varchar("projeto", { length: 100 }),
    mercadoVendas: varchar("mercado_vendas", { length: 100 }),
    grupoProduto: varchar("grupo_produto", { length: 100 }),
    perfilParceiro: varchar("perfil_parceiro", { length: 100 }),
    uf: varchar("uf", { length: 2 }),
    // Quantidades e valores
    qtdNegociada: decimal("qtd_negociada", { precision: 15, scale: 3 }),
    qtdPendenteKg: decimal("qtd_pendente_kg", { precision: 15, scale: 3 }),
    valorPendente: decimal("valor_pendente", { precision: 15, scale: 2 }),
    valorIcms: decimal("valor_icms", { precision: 15, scale: 2 }),
    valorPis: decimal("valor_pis", { precision: 15, scale: 2 }),
    valorCofins: decimal("valor_cofins", { precision: 15, scale: 2 }),
    vlrSt: decimal("vlr_st", { precision: 15, scale: 2 }),
    percDescBonificado: decimal("perc_desc_bonificado", { precision: 5, scale: 2 }),
    flagDevolucao: boolean("flag_devolucao").default(false),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (t) => [
    index("idx_fato_vendas_cod_parc").on(t.codParc),
    index("idx_fato_vendas_cod_produto").on(t.codProduto),
    index("idx_fato_vendas_vendedor").on(t.nomeVendedor),
    index("idx_fato_vendas_dt_mov").on(t.dtMov),
    index("idx_fato_vendas_dt_prev_entrega").on(t.dtPrevEntregaEmbarque),
    index("idx_fato_vendas_tipo_receita").on(t.tipoReceita),
    index("idx_fato_vendas_mercado").on(t.mercadoVendas),
    index("idx_fato_vendas_projeto").on(t.projeto),
  ]
);

// ─── Orçamento 2026 ──────────────────────────────────────────────────────────
export const orcamento2026 = mysqlTable(
  "orcamento_2026",
  {
    id: int("id").autoincrement().primaryKey(),
    // Dimensões
    grupoProduto: varchar("grupo_produto", { length: 100 }),
    mercadoVendas: varchar("mercado_vendas", { length: 100 }),
    codParc: int("cod_parc"),
    razaoSocial: varchar("razao_social", { length: 255 }),
    codProduto: bigint("cod_produto", { mode: "number" }),
    nomeProduto: varchar("nome_produto", { length: 255 }),
    codTop: int("cod_top"),
    top: varchar("top", { length: 150 }),
    projeto: varchar("projeto", { length: 100 }),
    // Data
    dtPrevEntregaEmbarque: date("dt_prev_entrega_embarque"),
    // Quantidades e valores
    qtdNegociada: decimal("qtd_negociada", { precision: 15, scale: 3 }),
    qtdPendente: decimal("qtd_pendente", { precision: 15, scale: 3 }),
    qtdPendenteKg: decimal("qtd_pendente_kg", { precision: 15, scale: 3 }),
    valorPendente: decimal("valor_pendente", { precision: 15, scale: 2 }),
    uf: varchar("uf", { length: 2 }),
    cidade: varchar("cidade", { length: 100 }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (t) => [
    index("idx_orc_dt_prev").on(t.dtPrevEntregaEmbarque),
    index("idx_orc_cod_parc").on(t.codParc),
    index("idx_orc_cod_produto").on(t.codProduto),
  ]
);

export type Orcamento2026 = typeof orcamento2026.$inferSelect;

// ─── Uploads ─────────────────────────────────────────────────────────────────
export const uploads = mysqlTable("uploads", {
  id: int("id").autoincrement().primaryKey(),
  nomeArquivo: varchar("nome_arquivo", { length: 255 }).notNull(),
  status: mysqlEnum("status", ["processando", "concluido", "erro"]).default("processando").notNull(),
  totalRegistros: int("total_registros").default(0),
  registrosImportados: int("registros_importados").default(0),
  registrosErro: int("registros_erro").default(0),
  erroMensagem: text("erro_mensagem"),
  uploadedBy: int("uploaded_by"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

// ─── Insights de IA ──────────────────────────────────────────────────────────
export const insights = mysqlTable("insights", {
  id: int("id").autoincrement().primaryKey(),
  tipoInsight: mysqlEnum("tipo_insight", [
    "POTENCIAL_NAO_EXPLORADO",
    "RISCO_QUEDA",
    "PRODUTO_CRESCIMENTO",
    "OPORTUNIDADE_VOLUME",
    "EXPANSAO_MIX",
    "SEGMENTO_EXPANSAO",
    "SEGMENTO_RETRACAO",
    "CLIENTE_INATIVO",
  ]).notNull(),
  codParc: int("cod_parc"),
  nomeCliente: varchar("nome_cliente", { length: 255 }),
  nomeVendedor: varchar("nome_vendedor", { length: 100 }),
  codProduto: bigint("cod_produto", { mode: "number" }),
  nomeProduto: varchar("nome_produto", { length: 255 }),
  segmento: varchar("segmento", { length: 100 }),
  descricao: text("descricao").notNull(),
  impactoEstimadoR: decimal("impacto_estimado_r", { precision: 15, scale: 2 }),
  impactoEstimadoKg: decimal("impacto_estimado_kg", { precision: 15, scale: 3 }),
  prioridade: mysqlEnum("prioridade", ["ALTA", "MEDIA", "BAIXA"]).default("MEDIA"),
  status: mysqlEnum("status", ["ABERTO", "EM_ANDAMENTO", "CONCLUIDO", "DESCARTADO"]).default("ABERTO"),
  geradoEm: timestamp("gerado_em").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

// ─── Tarefas ──────────────────────────────────────────────────────────────────────
export const tasks = mysqlTable("tasks", {
  id: int("id").autoincrement().primaryKey(),
  titulo: varchar("titulo", { length: 255 }).notNull(),
  descricao: text("descricao"),
  status: mysqlEnum("status", ["A_FAZER", "EM_ANDAMENTO", "CONCLUIDA", "CANCELADA"]).default("A_FAZER").notNull(),
  prioridade: mysqlEnum("prioridade", ["BAIXA", "MEDIA", "ALTA", "URGENTE"]).default("MEDIA").notNull(),
  responsavel: varchar("responsavel", { length: 100 }),
  prazo: date("prazo"),
  criadoPor: varchar("criado_por", { length: 100 }),
  criadoPorId: int("criado_por_id"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

// ─── Mensagens de Chat ─────────────────────────────────────────────────────────────
export const chatMessages = mysqlTable("chat_messages", {
  id: int("id").autoincrement().primaryKey(),
  sessionId: varchar("session_id", { length: 64 }).notNull(),
  userId: int("user_id"),
  role: mysqlEnum("role", ["user", "assistant"]).notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

// ─── Tipos exportados ─────────────────────────────────────────────────
export type DimCliente = typeof dimCliente.$inferSelect;
export type DimProduto = typeof dimProduto.$inferSelect;
export type DimVendedor = typeof dimVendedor.$inferSelect;
export type FatoVendas = typeof fatoVendas.$inferSelect;
export type Upload = typeof uploads.$inferSelect;
export type Insight = typeof insights.$inferSelect;
export type Task = typeof tasks.$inferSelect;
export type InsertTask = typeof tasks.$inferInsert;
export type ChatMessage = typeof chatMessages.$inferSelect;
