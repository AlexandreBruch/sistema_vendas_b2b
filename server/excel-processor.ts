import * as XLSX from "xlsx";
import { importarVendas, upsertCliente, upsertProduto, upsertVendedor } from "./db";

// Mapeamento de TOP para tipo de receita
function classificarTipoReceita(top: string, tipmov: string): "VENDA_FIRME" | "FORECAST" | "NOVO_PROJETO" | "DEVOLUCAO" {
  if (tipmov === "D") return "DEVOLUCAO";
  const topUpper = (top ?? "").toUpperCase();
  if (topUpper.includes("NOVOS PROJETOS") || topUpper.includes("NOVO PROJETO")) return "NOVO_PROJETO";
  if (tipmov === "P") {
    // Pedidos sem "novos projetos" são Forecast
    return "FORECAST";
  }
  // Vendas NF-E são Vendas Firmes
  return "VENDA_FIRME";
}

// Converter número serial do Excel para data string YYYY-MM-DD
function excelDateToString(num: number | string | null | undefined): string | null {
  if (!num) return null;
  if (typeof num === "string") {
    // Já é uma string de data
    const d = new Date(num);
    if (!isNaN(d.getTime())) return d.toISOString().split("T")[0];
    return null;
  }
  if (typeof num === "number") {
    // Número serial do Excel (dias desde 1899-12-30)
    const date = new Date(Date.UTC(1899, 11, 30) + num * 86400000);
    return date.toISOString().split("T")[0];
  }
  return null;
}

function safeNum(val: any): string | null {
  if (val === null || val === undefined || val === "") return null;
  const n = Number(val);
  return isNaN(n) ? null : n.toString();
}

function safeInt(val: any): number | null {
  if (val === null || val === undefined || val === "") return null;
  const n = parseInt(String(val), 10);
  return isNaN(n) ? null : n;
}

function safeBigInt(val: any): number | null {
  if (val === null || val === undefined || val === "") return null;
  const n = Number(val);
  return isNaN(n) ? null : n;
}

function safeStr(val: any, maxLen?: number): string | null {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  if (!s) return null;
  return maxLen ? s.substring(0, maxLen) : s;
}

export interface ProcessamentoResultado {
  total: number;
  importados: number;
  erros: number;
  mensagem: string;
}

export async function processarExcel(buffer: Buffer, uploadId: number): Promise<ProcessamentoResultado> {
  const workbook = XLSX.read(buffer, { type: "buffer", cellDates: false });

  // Tentar aba "Base Nacional" primeiro, senão pegar a primeira aba
  const sheetName = workbook.SheetNames.includes("Base Nacional")
    ? "Base Nacional"
    : workbook.SheetNames[0];

  if (!sheetName) throw new Error("Planilha vazia ou sem abas.");

  const sheet = workbook.Sheets[sheetName];
  const rows: any[] = XLSX.utils.sheet_to_json(sheet, { defval: null, raw: true });

  if (rows.length === 0) throw new Error("Nenhum registro encontrado na planilha.");

  const clientesSet = new Map<number, any>();
  const produtosSet = new Map<number, any>();
  const vendedoresSet = new Set<string>();
  const registros: any[] = [];
  let erros = 0;

  for (const row of rows) {
    try {
      const tipmov = safeStr(row["TIPMOV"] ?? row["tipmov"], 1) as "V" | "D" | "P" | null;
      if (!tipmov || !["V", "D", "P"].includes(tipmov)) continue;

      const top = safeStr(row["TOP"] ?? row["top"], 150) ?? "";
      const tipoReceita = classificarTipoReceita(top, tipmov);

      const codParc = safeInt(row["Cód. Parc"] ?? row["cod_parc"]);
      if (!codParc) continue;

      const codProduto = safeBigInt(row["Cód. Produto"] ?? row["cod_produto"]);
      if (!codProduto) continue;

      const nroUnico = safeBigInt(row["Nro. Único"] ?? row["nro_unico"]);
      if (!nroUnico) continue;

      // Datas
      const dtNeg = excelDateToString(row["Dt. Neg"] ?? row["dt_neg"]);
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
      const descricaoSabor = safeStr(row["DESCRICAO_SABOR"] ?? row["descricao_sabor"], 255);
      const formatoProduto = safeStr(row["FORMATO_PRODUTO"] ?? row["formato_produto"], 255);

      // Valores
      const qtdNegociada = safeNum(row["Qtd. Negociada"] ?? row["qtd_negociada"]);
      const qtdPendenteKg = safeNum(row["Qtd. Pendente KG"] ?? row["qtd_pendente_kg"]);
      const valorPendente = safeNum(row["Valor Pendente"] ?? row["valor_pendente"]);
      const valorIcms = safeNum(row["Valor ICMS"] ?? row["valor_icms"]);
      const valorPis = safeNum(row["Valor PIS"] ?? row["valor_pis"]);
      const valorCofins = safeNum(row["Valor COFINS"] ?? row["valor_cofins"]);
      const vlrSt = safeNum(row["VLR ST"] ?? row["vlr_st"]);
      const percDesc = safeNum(row["% Desc Bonificado"] ?? row["perc_desc_bonificado"]);
      const codTop = safeInt(row["Cód. TOP"] ?? row["cod_top"]);
      const nroNota = safeBigInt(row["Nro. Nota"] ?? row["nro_nota"]);

      // Acumular dimensões
      if (!clientesSet.has(codParc)) {
        clientesSet.set(codParc, { codParc, razaoSocial, perfilParceiro, cidade, uf, pais, tippessoa: safeStr(row["TIPPESSOA"], 50) });
      }
      if (!produtosSet.has(codProduto)) {
        produtosSet.set(codProduto, { codProduto, nomeProduto, grupoProduto, ncm, descricao, descricaoSabor, formatoProduto });
      }
      if (nomeVendedor) vendedoresSet.add(nomeVendedor);

      registros.push({
        uploadId,
        nroUnico,
        nroNota,
        tipmov,
        tipoReceita,
        dtNeg,
        dtEntregaCliente,
        dtEmbarqueOriginal,
        dtMov,
        codParc,
        codProduto,
        nomeVendedor,
        codTop,
        top,
        projeto,
        mercadoVendas,
        grupoProduto,
        perfilParceiro,
        uf,
        qtdNegociada,
        qtdPendenteKg,
        valorPendente,
        valorIcms,
        valorPis,
        valorCofins,
        vlrSt,
        percDescBonificado: percDesc,
        flagDevolucao: tipmov === "D",
      });
    } catch (e) {
      erros++;
    }
  }

  // Upsert dimensões
  for (const c of Array.from(clientesSet.values())) await upsertCliente(c);
  for (const p of Array.from(produtosSet.values())) await upsertProduto(p);
  for (const v of Array.from(vendedoresSet)) await upsertVendedor(v);

  // Importar fato_vendas
  const importados = await importarVendas(registros, uploadId);

  return {
    total: rows.length,
    importados,
    erros,
    mensagem: `Importados ${importados} de ${rows.length} registros. Erros: ${erros}.`,
  };
}
