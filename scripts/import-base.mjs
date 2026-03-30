/**
 * Script para importar a Base Nacional diretamente no banco de dados
 * Uso: node scripts/import-base.mjs /path/to/BaseIA.xls
 */
import { readFileSync } from "fs";
import { resolve } from "path";
import XLSX from "xlsx";
import mysql from "mysql2/promise";
import dotenv from "dotenv";

dotenv.config();

const DB_URL = process.env.DATABASE_URL;
if (!DB_URL) throw new Error("DATABASE_URL não definida");

function classificarTipoReceita(top, tipmov) {
  if (tipmov === "D") return "DEVOLUCAO";
  const topUpper = (top ?? "").toUpperCase();
  if (topUpper.includes("NOVOS PROJETOS") || topUpper.includes("NOVO PROJETO")) return "NOVO_PROJETO";
  if (tipmov === "P") return "FORECAST";
  return "VENDA_FIRME";
}

function excelDateToString(num) {
  if (!num) return null;
  if (typeof num === "string") {
    const d = new Date(num);
    return isNaN(d.getTime()) ? null : d.toISOString().split("T")[0];
  }
  if (typeof num === "number") {
    const date = new Date(Date.UTC(1899, 11, 30) + num * 86400000);
    return date.toISOString().split("T")[0];
  }
  return null;
}

function safeNum(val) {
  if (val === null || val === undefined || val === "") return null;
  const n = Number(val);
  return isNaN(n) ? null : n;
}

function safeInt(val) {
  if (val === null || val === undefined || val === "") return null;
  const n = parseInt(String(val), 10);
  return isNaN(n) ? null : n;
}

function safeStr(val, maxLen) {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  if (!s) return null;
  return maxLen ? s.substring(0, maxLen) : s;
}

async function main() {
  const filePath = process.argv[2] ?? "/home/ubuntu/upload/BaseIA.xls";
  console.log(`Lendo arquivo: ${filePath}`);
  
  const buffer = readFileSync(resolve(filePath));
  const workbook = XLSX.read(buffer, { type: "buffer", cellDates: false });
  
  const sheetName = workbook.SheetNames.includes("Base Nacional")
    ? "Base Nacional"
    : workbook.SheetNames[0];
  
  console.log(`Usando aba: ${sheetName}`);
  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: null, raw: true });
  console.log(`Total de linhas: ${rows.length}`);

  const conn = await mysql.createConnection(DB_URL);
  
  // Criar upload record
  const [uploadResult] = await conn.execute(
    "INSERT INTO uploads (nome_arquivo, status, uploaded_by) VALUES (?, ?, ?)",
    ["BaseIA.xls (importação inicial)", "processando", null]
  );
  const uploadId = uploadResult.insertId;
  console.log(`Upload ID: ${uploadId}`);

  const clientesSet = new Map();
  const produtosSet = new Map();
  const vendedoresSet = new Set();
  const registros = [];
  let erros = 0;

  for (const row of rows) {
    try {
      const tipmov = safeStr(row["TIPMOV"] ?? row["tipmov"], 1);
      if (!tipmov || !["V", "D", "P"].includes(tipmov)) continue;

      const top = safeStr(row["TOP"] ?? row["top"], 150) ?? "";
      const tipoReceita = classificarTipoReceita(top, tipmov);

      const codParc = safeInt(row["Cód. Parc"] ?? row["cod_parc"]);
      if (!codParc) continue;

      const codProduto = safeInt(row["Cód. Produto"] ?? row["cod_produto"]);
      if (!codProduto) continue;

      const nroUnico = safeInt(row["Nro. Único"] ?? row["nro_unico"]);
      if (!nroUnico) continue;

      const dtNeg = excelDateToString(row["Dt. Neg"] ?? row["dt_neg"]);
      const dtPrevEntregaEmbarque = excelDateToString(row["Previsão de Entrega (Embarque)"] ?? row["Previsao de Entrega (Embarque)"] ?? row["dt_prev_entrega_embarque"]);
      const dtEntregaCliente = excelDateToString(row["Dt Entrega Cliente"] ?? row["dt_entrega_cliente"]);
      const dtEmbarqueOriginal = excelDateToString(row["Dt Embarque Original"] ?? row["dt_embarque_original"]);
      const dtMovRaw = row["DTMOV"] ?? row["dtmov"];
      const dtMov = dtMovRaw ? excelDateToString(dtMovRaw) : dtNeg;

      const nomeVendedor = safeStr(row["Vendedor"] ?? row["vendedor"], 100);
      const razaoSocial = safeStr(row["Razão Social"] ?? row["razao_social"], 255) ?? "Sem nome";
      const nomeProduto = safeStr(row["Produto"] ?? row["produto"], 255) ?? "Sem nome";
      const grupoProduto = safeStr(row["Grupo do Produto"] ?? row["grupo_produto"], 100);
      const perfilParceiro = safeStr(row["Perfil do parceiro"] ?? row["perfil_parceiro"], 100);
      const mercadoVendas = safeStr(row["Mercado de Vendas"] ?? row["mercado_vendas"], 100);
      const projeto = safeStr(row["PROJETO"] ?? row["projeto"], 100);
      const uf = safeStr(row["UF"] ?? row["uf"], 2);
      const cidade = safeStr(row["NOMECID"] ?? row["nomecid"], 100);
      const pais = safeStr(row["DESCRICAO"] ?? row["descricao"], 100);
      const ncm = safeStr(row["NCM"] ?? row["ncm"], 20);
      const descricao = safeStr(row["DESCRICAO"] ?? row["descricao"], 255);

      const qtdNegociada = safeNum(row["Qtd. Negociada"] ?? row["qtd_negociada"]);
      const qtdPendenteKg = safeNum(row["Qtd. Pendente KG"] ?? row["qtd_pendente_kg"]);
      const valorPendente = safeNum(row["Valor Pendente"] ?? row["valor_pendente"]);
      const valorIcms = safeNum(row["Valor ICMS"] ?? row["valor_icms"]);
      const valorPis = safeNum(row["Valor PIS"] ?? row["valor_pis"]);
      const valorCofins = safeNum(row["Valor COFINS"] ?? row["valor_cofins"]);
      const vlrSt = safeNum(row["VLR ST"] ?? row["vlr_st"]);
      const percDesc = safeNum(row["% Desc Bonificado"] ?? row["perc_desc_bonificado"]);
      const codTop = safeInt(row["Cód. TOP"] ?? row["cod_top"]);
      const nroNota = safeInt(row["Nro. Nota"] ?? row["nro_nota"]);

      if (!clientesSet.has(codParc)) {
        clientesSet.set(codParc, { codParc, razaoSocial, perfilParceiro, cidade, uf, pais });
      }
      if (!produtosSet.has(codProduto)) {
        produtosSet.set(codProduto, { codProduto, nomeProduto, grupoProduto, ncm, descricao });
      }
      if (nomeVendedor) vendedoresSet.add(nomeVendedor);

      registros.push([
        uploadId, nroUnico, nroNota, tipmov, tipoReceita,
        dtNeg, dtPrevEntregaEmbarque, dtEntregaCliente, dtEmbarqueOriginal, dtMov,
        codParc, codProduto, nomeVendedor, codTop, top, projeto,
        mercadoVendas, grupoProduto, perfilParceiro, uf,
        qtdNegociada, qtdPendenteKg, valorPendente,
        valorIcms, valorPis, valorCofins, vlrSt, percDesc,
        tipmov === "D" ? 1 : 0
      ]);
    } catch (e) {
      erros++;
    }
  }

  console.log(`Upserting ${clientesSet.size} clientes...`);
  for (const c of Array.from(clientesSet.values())) {
    await conn.execute(
      `INSERT INTO dim_cliente (cod_parc, razao_social, perfil_parceiro, cidade, uf, pais)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE razao_social=VALUES(razao_social), perfil_parceiro=VALUES(perfil_parceiro), cidade=VALUES(cidade), uf=VALUES(uf)`,
      [c.codParc, c.razaoSocial, c.perfilParceiro, c.cidade, c.uf, c.pais]
    );
  }

  console.log(`Upserting ${produtosSet.size} produtos...`);
  for (const p of Array.from(produtosSet.values())) {
    await conn.execute(
      `INSERT INTO dim_produto (cod_produto, nome_produto, grupo_produto, ncm, descricao)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE nome_produto=VALUES(nome_produto), grupo_produto=VALUES(grupo_produto)`,
      [p.codProduto, p.nomeProduto, p.grupoProduto, p.ncm, p.descricao]
    );
  }

  console.log(`Upserting ${vendedoresSet.size} vendedores...`);
  for (const v of Array.from(vendedoresSet)) {
    await conn.execute(
      `INSERT INTO dim_vendedor (nome_vendedor) VALUES (?) ON DUPLICATE KEY UPDATE nome_vendedor=VALUES(nome_vendedor)`,
      [v]
    );
  }

  console.log(`Inserindo ${registros.length} registros de vendas...`);
  let importados = 0;
  const BATCH = 100;
  for (let i = 0; i < registros.length; i += BATCH) {
    const batch = registros.slice(i, i + BATCH);
    for (const r of batch) {
      try {
        await conn.execute(
          `INSERT INTO fato_vendas (
            upload_id, nro_unico, nro_nota, tipmov, tipo_receita,
            dt_neg, dt_prev_entrega_embarque, dt_entrega_cliente, dt_embarque_original, dt_mov,
            cod_parc, cod_produto, nome_vendedor, cod_top, top, projeto,
            mercado_vendas, grupo_produto, perfil_parceiro, uf,
            qtd_negociada, qtd_pendente_kg, valor_pendente,
            valor_icms, valor_pis, valor_cofins, vlr_st, perc_desc_bonificado,
            flag_devolucao
          ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
          ON DUPLICATE KEY UPDATE
            tipo_receita=VALUES(tipo_receita),
            valor_pendente=VALUES(valor_pendente),
            qtd_pendente_kg=VALUES(qtd_pendente_kg),
            upload_id=VALUES(upload_id)`,
          r
        );
        importados++;
      } catch (e) {
        erros++;
      }
    }
    if (i % 500 === 0) process.stdout.write(`\r  ${i}/${registros.length}...`);
  }
  console.log(`\nImportados: ${importados}, Erros: ${erros}`);

  await conn.execute(
    "UPDATE uploads SET status=?, total_registros=?, registros_importados=?, registros_erro=? WHERE id=?",
    ["concluido", rows.length, importados, erros, uploadId]
  );

  await conn.end();
  console.log("Importação concluída com sucesso!");
}

main().catch((e) => { console.error(e); process.exit(1); });
