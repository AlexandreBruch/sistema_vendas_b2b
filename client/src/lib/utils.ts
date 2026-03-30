import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  if (isNaN(num)) return "R$ 0,00";
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 }).format(num);
}

export function formatNumber(value: number | string | null | undefined, decimals = 0): string {
  const num = Number(value ?? 0);
  if (isNaN(num)) return "0";
  return new Intl.NumberFormat("pt-BR", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(num);
}

export function formatKg(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  if (isNaN(num)) return "0 kg";
  if (num >= 1000) return `${formatNumber(num / 1000, 1)} t`;
  return `${formatNumber(num, 0)} kg`;
}

export function formatPercent(value: number | string | null | undefined, decimals = 1): string {
  const num = Number(value ?? 0);
  if (isNaN(num)) return "0%";
  return `${num >= 0 ? "+" : ""}${num.toFixed(decimals)}%`;
}

export function calcGrowth(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0;
  return ((current - previous) / previous) * 100;
}

export function getStatusCliente(ultimaCompra: string | null | undefined): {
  status: "ATIVO" | "EM_RISCO" | "INATIVO";
  label: string;
  color: string;
  dias: number;
} {
  if (!ultimaCompra) return { status: "INATIVO", label: "Inativo", color: "text-red-600 bg-red-50", dias: 999 };
  const dias = Math.floor((Date.now() - new Date(ultimaCompra).getTime()) / (1000 * 60 * 60 * 24));
  if (dias <= 180) return { status: "ATIVO", label: "Ativo", color: "text-green-700 bg-green-50", dias };
  if (dias <= 365) return { status: "EM_RISCO", label: "Em Risco", color: "text-amber-700 bg-amber-50", dias };
  return { status: "INATIVO", label: "Inativo", color: "text-red-700 bg-red-50", dias };
}

export function formatMes(mesAno: string): string {
  if (!mesAno) return "";
  const [ano, mes] = mesAno.split("-");
  const meses = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
  return `${meses[parseInt(mes) - 1]}/${ano?.slice(2)}`;
}

export function tipoReceitaLabel(tipo: string): string {
  const map: Record<string, string> = {
    VENDA_FIRME: "Venda Firme",
    FORECAST: "Forecast",
    NOVO_PROJETO: "Novo Projeto",
    DEVOLUCAO: "Devolução",
  };
  return map[tipo] ?? tipo;
}

export function tipoInsightLabel(tipo: string): string {
  const map: Record<string, string> = {
    POTENCIAL_NAO_EXPLORADO: "Potencial Não Explorado",
    RISCO_QUEDA: "Risco de Queda",
    PRODUTO_CRESCIMENTO: "Produto em Crescimento",
    OPORTUNIDADE_VOLUME: "Oportunidade de Volume",
    EXPANSAO_MIX: "Expansão de Mix",
    SEGMENTO_EXPANSAO: "Segmento em Expansão",
    SEGMENTO_RETRACAO: "Segmento em Retração",
    CLIENTE_INATIVO: "Cliente Inativo",
  };
  return map[tipo] ?? tipo;
}
