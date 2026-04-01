import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { X, SlidersHorizontal, Calendar, ChevronDown } from "lucide-react";
import MultiSelect from "@/components/MultiSelect";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface Filtros {
  mercados?: string[];
  vendedores?: string[];
  projetos?: string[];
  dataInicio?: string;
  dataFim?: string;
  codParc?: number;
  gruposProduto?: string[];
  tiposReceita?: string[];
  // Legacy single-value fields (kept for backward compat with some queries)
  mercado?: string;
  vendedor?: string;
  projeto?: string;
  grupoProduto?: string;
  tipoReceita?: string;
}

interface Props {
  filtros: Filtros;
  onChange: (f: Filtros) => void;
  showTipoReceita?: boolean;
}

const MESES = [
  { value: "01", label: "Jan" },
  { value: "02", label: "Fev" },
  { value: "03", label: "Mar" },
  { value: "04", label: "Abr" },
  { value: "05", label: "Mai" },
  { value: "06", label: "Jun" },
  { value: "07", label: "Jul" },
  { value: "08", label: "Ago" },
  { value: "09", label: "Set" },
  { value: "10", label: "Out" },
  { value: "11", label: "Nov" },
  { value: "12", label: "Dez" },
];

// Anos disponíveis para seleção
const ANOS = ["2024", "2025", "2026", "2027"];

const TIPOS_RECEITA = [
  { value: "VENDA_FIRME", label: "Venda Firme" },
  { value: "FORECAST", label: "Forecast" },
  { value: "NOVO_PROJETO", label: "Novo Projeto" },
];

/** Retorna YYYY-MM do dataInicio ou "" */
function parseMesAno(iso?: string): { mes: string; ano: string } {
  if (!iso) return { mes: "", ano: "" };
  const parts = iso.split("-");
  return { ano: parts[0] ?? "", mes: parts[1] ?? "" };
}

/** Último dia do mês */
function ultimoDia(ano: string, mes: string) {
  return new Date(parseInt(ano), parseInt(mes), 0).getDate();
}

type Atalho = {
  label: string;
  get: () => { dataInicio: string; dataFim: string };
};

const ATALHOS: Atalho[] = [
  {
    label: "2026",
    get: () => ({ dataInicio: "2026-01-01", dataFim: "2026-12-31" }),
  },
  {
    label: "2025",
    get: () => ({ dataInicio: "2025-01-01", dataFim: "2025-12-31" }),
  },
  {
    label: "1º Sem 2026",
    get: () => ({ dataInicio: "2026-01-01", dataFim: "2026-06-30" }),
  },
  {
    label: "2º Sem 2026",
    get: () => ({ dataInicio: "2026-07-01", dataFim: "2026-12-31" }),
  },
  {
    label: "Próx. 3 meses",
    get: () => {
      const now = new Date();
      const inicio = new Date(now.getFullYear(), now.getMonth(), 1);
      const fim = new Date(now.getFullYear(), now.getMonth() + 3, 0);
      return {
        dataInicio: inicio.toISOString().split("T")[0],
        dataFim: fim.toISOString().split("T")[0],
      };
    },
  },
];

export default function FiltrosGlobais({ filtros, onChange, showTipoReceita = true }: Props) {
  const { data: disponiveis } = trpc.filtros.disponiveis.useQuery();

  const limpar = () =>
    onChange({ dataInicio: "2026-01-01", dataFim: "2026-12-31" });

  const temFiltrosExtras = Object.entries(filtros).some(([k, v]) => {
    if (k === "codParc" || k === "dataInicio" || k === "dataFim") return false;
    if (Array.isArray(v)) return v.length > 0;
    return v !== undefined && v !== "";
  });

  const temFiltros =
    temFiltrosExtras ||
    filtros.dataInicio !== "2026-01-01" ||
    filtros.dataFim !== "2026-12-31";

  // --- Atalhos ---
  const aplicarAtalho = (atalho: Atalho) => {
    const { dataInicio, dataFim } = atalho.get();
    if (filtros.dataInicio === dataInicio && filtros.dataFim === dataFim) {
      // Toggle off → volta ao padrão 2026
      onChange({ ...filtros, dataInicio: "2026-01-01", dataFim: "2026-12-31" });
    } else {
      onChange({ ...filtros, dataInicio, dataFim });
    }
  };

  const isAtalhoAtivo = (atalho: Atalho) => {
    const { dataInicio, dataFim } = atalho.get();
    return filtros.dataInicio === dataInicio && filtros.dataFim === dataFim;
  };

  // --- Dropdowns mês/ano ---
  const inicio = parseMesAno(filtros.dataInicio);
  const fim = parseMesAno(filtros.dataFim);

  const setInicio = (mes: string, ano: string) => {
    if (!mes || !ano) return;
    onChange({ ...filtros, dataInicio: `${ano}-${mes}-01` });
  };

  const setFim = (mes: string, ano: string) => {
    if (!mes || !ano) return;
    const dia = ultimoDia(ano, mes);
    onChange({ ...filtros, dataFim: `${ano}-${mes}-${String(dia).padStart(2, "0")}` });
  };

  // Label resumido do período
  const labelPeriodo = () => {
    if (!filtros.dataInicio && !filtros.dataFim) return null;
    const mesNome = (iso?: string) => {
      if (!iso) return "";
      const m = iso.split("-")[1];
      return MESES.find((x) => x.value === m)?.label ?? "";
    };
    const anoStr = (iso?: string) => iso?.split("-")[0] ?? "";
    if (filtros.dataInicio && filtros.dataFim) {
      const mi = mesNome(filtros.dataInicio);
      const ai = anoStr(filtros.dataInicio);
      const mf = mesNome(filtros.dataFim);
      const af = anoStr(filtros.dataFim);
      if (ai === af && filtros.dataInicio === `${ai}-01-01` && filtros.dataFim === `${af}-12-31`) {
        return `Ano ${ai}`;
      }
      return `${mi}/${ai} – ${mf}/${af}`;
    }
    return null;
  };

  const periodo = labelPeriodo();

  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3 space-y-2.5">
      {/* Header */}
      <div className="flex items-center gap-2 flex-wrap">
        <SlidersHorizontal className="w-3.5 h-3.5 text-muted-foreground" />
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Filtros</span>
        <span className="text-xs text-muted-foreground/50">· Previsão de Entrega (Embarque)</span>
        {periodo && (
          <span className="ml-1 px-2 py-0.5 rounded-full bg-primary/15 text-primary text-[11px] font-medium">
            {periodo}
          </span>
        )}
        {temFiltros && (
          <Button
            variant="ghost"
            size="sm"
            onClick={limpar}
            className="ml-auto h-6 text-xs text-muted-foreground hover:text-foreground gap-1 px-2"
          >
            <X className="w-3 h-3" />
            Limpar filtros
          </Button>
        )}
      </div>

      {/* Row 1: Multi-selects */}
      <div className="flex items-center gap-2 flex-wrap">
        <MultiSelect
          options={(disponiveis?.mercados ?? []).filter(Boolean) as string[]}
          selected={filtros.mercados ?? []}
          onChange={(vals) => onChange({ ...filtros, mercados: vals, mercado: vals[0] })}
          placeholder="Todos os mercados"
          className="flex-1 min-w-[130px] max-w-[200px]"
        />

        <MultiSelect
          options={(disponiveis?.vendedores ?? []).filter(Boolean) as string[]}
          selected={filtros.vendedores ?? []}
          onChange={(vals) => onChange({ ...filtros, vendedores: vals, vendedor: vals[0] })}
          placeholder="Todos os vendedores"
          className="flex-1 min-w-[140px] max-w-[210px]"
        />

        <MultiSelect
          options={(disponiveis?.projetos ?? []).filter(Boolean) as string[]}
          selected={filtros.projetos ?? []}
          onChange={(vals) => onChange({ ...filtros, projetos: vals, projeto: vals[0] })}
          placeholder="Todos os projetos"
          className="flex-1 min-w-[130px] max-w-[190px]"
        />

        <MultiSelect
          options={(disponiveis?.grupos ?? []).filter(Boolean) as string[]}
          selected={filtros.gruposProduto ?? []}
          onChange={(vals) => onChange({ ...filtros, gruposProduto: vals, grupoProduto: vals[0] })}
          placeholder="Todos os grupos"
          className="flex-1 min-w-[130px] max-w-[190px]"
        />

        {showTipoReceita && (
          <MultiSelect
            options={TIPOS_RECEITA.map((t) => t.label)}
            selected={(filtros.tiposReceita ?? []).map(
              (v) => TIPOS_RECEITA.find((t) => t.value === v)?.label ?? v
            )}
            onChange={(labels) => {
              const vals = labels.map(
                (l) => TIPOS_RECEITA.find((t) => t.label === l)?.value ?? l
              );
              onChange({ ...filtros, tiposReceita: vals, tipoReceita: vals[0] });
            }}
            placeholder="Todos os tipos"
            className="flex-1 min-w-[120px] max-w-[170px]"
          />
        )}
      </div>

      {/* Row 2: Atalhos + seletor mês/ano */}
      <div className="flex items-center gap-2 flex-wrap">
        {/* Atalhos rápidos */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {ATALHOS.map((atalho) => {
            const ativo = isAtalhoAtivo(atalho);
            return (
              <button
                key={atalho.label}
                onClick={() => aplicarAtalho(atalho)}
                className={`h-7 px-2.5 rounded-md text-[11px] font-medium transition-all border ${
                  ativo
                    ? "bg-primary/20 border-primary/50 text-primary"
                    : "bg-background border-border text-muted-foreground hover:text-foreground hover:border-border/80 hover:bg-accent"
                }`}
              >
                {atalho.label}
              </button>
            );
          })}
        </div>

        <div className="w-px h-5 bg-border/60 mx-1 shrink-0" />

        {/* Seletor de período customizado */}
        <div className="flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" />
          <span className="text-[11px] text-muted-foreground/60 uppercase tracking-wider whitespace-nowrap">De</span>

          {/* Mês início */}
          <Select
            value={inicio.mes}
            onValueChange={(mes) => setInicio(mes, inicio.ano || "2026")}
          >
            <SelectTrigger className="h-7 text-xs bg-background border-border w-[72px] px-2 gap-1">
              <SelectValue placeholder="Mês" />
            </SelectTrigger>
            <SelectContent>
              {MESES.map((m) => (
                <SelectItem key={m.value} value={m.value} className="text-xs">
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Ano início */}
          <Select
            value={inicio.ano}
            onValueChange={(ano) => setInicio(inicio.mes || "01", ano)}
          >
            <SelectTrigger className="h-7 text-xs bg-background border-border w-[72px] px-2 gap-1">
              <SelectValue placeholder="Ano" />
            </SelectTrigger>
            <SelectContent>
              {ANOS.map((a) => (
                <SelectItem key={a} value={a} className="text-xs">
                  {a}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <span className="text-[11px] text-muted-foreground/60 uppercase tracking-wider whitespace-nowrap mx-0.5">Até</span>

          {/* Mês fim */}
          <Select
            value={fim.mes}
            onValueChange={(mes) => setFim(mes, fim.ano || "2026")}
          >
            <SelectTrigger className="h-7 text-xs bg-background border-border w-[72px] px-2 gap-1">
              <SelectValue placeholder="Mês" />
            </SelectTrigger>
            <SelectContent>
              {MESES.map((m) => (
                <SelectItem key={m.value} value={m.value} className="text-xs">
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Ano fim */}
          <Select
            value={fim.ano}
            onValueChange={(ano) => setFim(fim.mes || "12", ano)}
          >
            <SelectTrigger className="h-7 text-xs bg-background border-border w-[72px] px-2 gap-1">
              <SelectValue placeholder="Ano" />
            </SelectTrigger>
            <SelectContent>
              {ANOS.map((a) => (
                <SelectItem key={a} value={a} className="text-xs">
                  {a}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}
