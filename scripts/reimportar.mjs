/**
 * Script de reimportação completa da base de dados.
 * Uso: node scripts/reimportar.mjs <caminho-do-arquivo.xls>
 *
 * 1. Limpa fato_vendas, dim_cliente, dim_produto, dim_vendedor, uploads
 * 2. Lê a aba "Base Nacional" do arquivo XLS
 * 3. Reimporta todos os registros usando a mesma lógica do excel-processor
 */

import { createRequire } from "module";
import { readFileSync } from "fs";
import { resolve } from "path";

const require = createRequire(import.meta.url);
const xlrd = require("xlrd");

// Conexão direta com o banco via mysql2
const mysql = require("mysql2/promise");

const XLS_PATH = process.argv[2] || "/home/ubuntu/upload/BaseIA.xls";
const SHEET_NAME = "Base Nacional";

// Mapeamento de colunas (índice → campo)
const COL = {
  TIPMOV: 0,
  QTDENTREGUE: 1,
  QTD_NEGOCIADA: 2,
  COD_PARC: 3,
  RAZAO_SOCIAL: 4,
  NRO_UNICO: 5,
  NRO_NOTA: 6,
  DT_NEG: 7,
  DT_ENTREGA_CLIENTE: 8,
  DT_PREV_ENTREGA_EMBARQUE: 9,
  DT_EMBARQUE_ORIGINAL: 10,
  COD_TOP: 11,
  TOP: 12,
  COD_PRODUTO: 13,
  PRODUTO: 14,
  NCM: 15,
  PCT_DESC_BONIFICADO: 16,
  CONTROLE: 17,
  QTD_PENDENTE: 18,
  QTD_PENDENTE_KG: 19,
  VALOR_PENDENTE: 20,
  VALOR_ICMS: 21,
  VALOR_PIS: 22,
  VALOR_COFINS: 23,
  VLR_ST: 24,
  PROJETO: 25,
  PERFIL_PARCEIRO: 26,
  MERCADO_VENDAS: 27,
  VENDEDOR: 28,
  GRUPO_PRODUTO: 29,
  CONFIRMADA: 30,
  NOMECID: 31,
  UF: 32,
  DESCRICAO: 33,
  DESCRICAO_SABOR: 34,
  DTALTER: 35,
  FORMATO_PRODUTO: 36,
  DTATUAL: 37,
  NECESSIDADE_AGENDAMENTO: 38,
  QTD_VOA: 39,
  REPRESENTANTE: 40,
  TIPPESSOA: 41,
  DTMOV: 42,
};

function classifyTipoReceita(top) {
  const t = (top || "").toUpperCase();
  if (t.includes("DEVOLUÇÃO") || t.includes("DEVOLUCAO")) return "DEVOLUCAO";
  if (t.includes("PEDIDO")) {
    if (t.includes("NOVOS PROJETOS")) return "NOVO_PROJETO";
    return "FORECAST";
  }
  if (t.includes("VENDA")) return "VENDA_FIRME";
  return "VENDA_FIRME";
}

function xlDateToISO(serial) {
  if (!serial || serial === 0) return null;
  // Excel serial date to JS Date
  const date = new Date(Math.round((serial - 25569) * 86400 * 1000));
  return date.toISOString().split("T")[0];
}

function cellStr(sh, row, col) {
  const v = sh.cell_value(row, col);
  return v !== undefined && v !== null && v !== "" ? String(v).trim() : null;
}

function cellNum(sh, row, col) {
  const v = sh.cell_value(row, col);
  if (v === undefined || v === null || v === "") return null;
  const n = parseFloat(v);
  return isNaN(n) ? null : n;
}

function cellDate(sh, row, col) {
  const v = sh.cell_value(row, col);
  if (!v || v === "") return null;
  if (typeof v === "number") return xlDateToISO(v);
  return null;
}

async function main() {
  console.log(`\n📂 Lendo planilha: ${XLS_PATH}`);
  const wb = xlrd.open_workbook(XLS_PATH);
  const sh = wb.sheet_by_name(SHEET_NAME);
  console.log(`✅ Aba "${SHEET_NAME}" encontrada: ${sh.nrows - 1} registros`);

  // Conectar ao banco
  const db = await mysql.createConnection(process.env.DATABASE_URL);
  console.log("✅ Conexão com banco estabelecida");

  // 1. Limpar dados anteriores
  console.log("\n🗑️  Limpando dados anteriores...");
  await db.execute("SET FOREIGN_KEY_CHECKS = 0");
  await db.execute("TRUNCATE TABLE fato_vendas");
  await db.execute("TRUNCATE TABLE dim_cliente");
  await db.execute("TRUNCATE TABLE dim_produto");
  await db.execute("TRUNCATE TABLE dim_vendedor");
  await db.execute("TRUNCATE TABLE uploads");
  await db.execute("SET FOREIGN_KEY_CHECKS = 1");
  console.log("✅ Tabelas limpas");

  // 2. Criar registro de upload
  const [uploadResult] = await db.execute(
    "INSERT INTO uploads (nome_arquivo, status, criado_em) VALUES (?, ?, NOW())",
    ["BaseIA.xls", "processando"]
  );
  const uploadId = uploadResult.insertId;
  console.log(`✅ Upload registrado (id=${uploadId})`);

  // 3. Coletar clientes, produtos, vendedores únicos
  const clientes = new Map();
  const produtos = new Map();
  const vendedores = new Set();

  for (let r = 1; r < sh.nrows; r++) {
    const codParc = cellNum(sh, r, COL.COD_PARC);
    const razaoSocial = cellStr(sh, r, COL.RAZAO_SOCIAL);
    const perfil = cellStr(sh, r, COL.PERFIL_PARCEIRO);
    const mercado = cellStr(sh, r, COL.MERCADO_VENDAS);
    const cidade = cellStr(sh, r, COL.NOMECID);
    const uf = cellStr(sh, r, COL.UF);
    const tippessoa = cellStr(sh, r, COL.TIPPESSOA);
    if (codParc) clientes.set(codParc, { codParc, razaoSocial, perfil, mercado, cidade, uf, tippessoa });

    const codProd = cellStr(sh, r, COL.COD_PRODUTO);
    const nomeProd = cellStr(sh, r, COL.PRODUTO);
    const grupo = cellStr(sh, r, COL.GRUPO_PRODUTO);
    const ncm = cellStr(sh, r, COL.NCM);
    const descricao = cellStr(sh, r, COL.DESCRICAO);
    const descSabor = cellStr(sh, r, COL.DESCRICAO_SABOR);
    const formato = cellStr(sh, r, COL.FORMATO_PRODUTO);
    if (codProd) produtos.set(codProd, { codProduto: codProd, nomeProduto: nomeProd, grupoProduto: grupo, ncm, descricao, descricaoSabor: descSabor, formatoProduto: formato });

    const vend = cellStr(sh, r, COL.VENDEDOR);
    if (vend) vendedores.add(vend);
  }

  // 4. Inserir dimensões
  console.log(`\n📊 Inserindo ${clientes.size} clientes...`);
  for (const c of clientes.values()) {
    await db.execute(
      `INSERT INTO dim_cliente (cod_parc, razao_social, perfil_parceiro, mercado_vendas, cidade, uf, tipo_pessoa)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE razao_social=VALUES(razao_social), perfil_parceiro=VALUES(perfil_parceiro), mercado_vendas=VALUES(mercado_vendas)`,
      [c.codParc, c.razaoSocial, c.perfil, c.mercado, c.cidade, c.uf, c.tippessoa]
    );
  }

  console.log(`📦 Inserindo ${produtos.size} produtos...`);
  for (const p of produtos.values()) {
    await db.execute(
      `INSERT INTO dim_produto (cod_produto, nome_produto, grupo_produto, ncm, descricao, descricao_sabor, formato_produto)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE nome_produto=VALUES(nome_produto), grupo_produto=VALUES(grupo_produto)`,
      [p.codProduto, p.nomeProduto, p.grupoProduto, p.ncm, p.descricao, p.descricaoSabor, p.formatoProduto]
    );
  }

  console.log(`👤 Inserindo ${vendedores.size} vendedores...`);
  for (const v of vendedores) {
    await db.execute(
      `INSERT INTO dim_vendedor (nome_vendedor) VALUES (?)
       ON DUPLICATE KEY UPDATE nome_vendedor=VALUES(nome_vendedor)`,
      [v]
    );
  }

  // 5. Inserir fato_vendas em lotes
  console.log(`\n📈 Inserindo ${sh.nrows - 1} registros em fato_vendas...`);
  const BATCH = 200;
  let inserted = 0;
  let errors = 0;

  for (let start = 1; start < sh.nrows; start += BATCH) {
    const end = Math.min(start + BATCH, sh.nrows);
    const batch = [];

    for (let r = start; r < end; r++) {
      const top = cellStr(sh, r, COL.TOP) || "";
      const tipoReceita = classifyTipoReceita(top);
      const projeto = cellStr(sh, r, COL.PROJETO);
      // Normalizar projeto
      let projetoNorm = null;
      if (projeto) {
        const p = projeto.toUpperCase();
        if (p.includes("NOVO") || p.includes("PROJETO")) projetoNorm = "Novo Projeto";
        else if (p.includes("RECORR")) projetoNorm = "Recorrente";
        else if (p.includes("TESTE")) projetoNorm = "Teste Industrial";
        else projetoNorm = projeto;
      }

      batch.push([
        cellNum(sh, r, COL.COD_PARC),
        cellStr(sh, r, COL.PERFIL_PARCEIRO),
        cellStr(sh, r, COL.MERCADO_VENDAS),
        cellStr(sh, r, COL.VENDEDOR),
        cellStr(sh, r, COL.COD_PRODUTO),
        cellStr(sh, r, COL.GRUPO_PRODUTO),
        tipoReceita,
        projetoNorm,
        cellStr(sh, r, COL.TOP),
        cellNum(sh, r, COL.COD_TOP),
        cellNum(sh, r, COL.QTD_PENDENTE),
        cellNum(sh, r, COL.QTD_PENDENTE_KG),
        cellNum(sh, r, COL.VALOR_PENDENTE),
        cellNum(sh, r, COL.VALOR_ICMS),
        cellNum(sh, r, COL.VALOR_PIS),
        cellNum(sh, r, COL.VALOR_COFINS),
        cellNum(sh, r, COL.VLR_ST),
        cellDate(sh, r, COL.DT_NEG),
        cellDate(sh, r, COL.DT_ENTREGA_CLIENTE),
        cellDate(sh, r, COL.DT_PREV_ENTREGA_EMBARQUE),
        cellDate(sh, r, COL.DT_EMBARQUE_ORIGINAL),
        cellDate(sh, r, COL.DTMOV),
        cellNum(sh, r, COL.NRO_UNICO),
        cellNum(sh, r, COL.NRO_NOTA),
        cellStr(sh, r, COL.CONTROLE),
        cellStr(sh, r, COL.TIPMOV),
        cellNum(sh, r, COL.QTDENTREGUE),
        cellNum(sh, r, COL.QTD_NEGOCIADA),
        cellStr(sh, r, COL.NCM),
        cellStr(sh, r, COL.CONFIRMADA),
        cellStr(sh, r, COL.NOMECID),
        cellStr(sh, r, COL.UF),
        cellStr(sh, r, COL.REPRESENTANTE),
        cellStr(sh, r, COL.TIPPESSOA),
        uploadId,
      ]);
    }

    try {
      await db.query(
        `INSERT INTO fato_vendas (
          cod_parc, perfil_parceiro, mercado_vendas, nome_vendedor, cod_produto, grupo_produto,
          tipo_receita, projeto, nome_top, cod_top,
          qtd_pendente, qtd_pendente_kg, valor_pendente,
          valor_icms, valor_pis, valor_cofins, vlr_st,
          dt_neg, dt_entrega_cliente, dt_prev_entrega_embarque, dt_embarque_original, dt_mov,
          nro_unico, nro_nota, controle, tip_mov, qtd_entregue, qtd_negociada,
          ncm, confirmada, nome_cidade, uf, representante, tipo_pessoa, upload_id
        ) VALUES ?`,
        [batch]
      );
      inserted += batch.length;
      process.stdout.write(`\r  Progresso: ${inserted}/${sh.nrows - 1} registros`);
    } catch (e) {
      errors += batch.length;
      console.error(`\n  Erro no lote ${start}-${end}:`, e.message);
    }
  }

  // 6. Atualizar upload como concluído
  await db.execute(
    "UPDATE uploads SET status=?, registros_importados=?, registros_erro=?, atualizado_em=NOW() WHERE id=?",
    ["concluido", inserted, errors, uploadId]
  );

  console.log(`\n\n✅ Importação concluída!`);
  console.log(`   Registros inseridos: ${inserted}`);
  console.log(`   Erros: ${errors}`);

  await db.end();
}

main().catch((e) => {
  console.error("❌ Erro fatal:", e);
  process.exit(1);
});
