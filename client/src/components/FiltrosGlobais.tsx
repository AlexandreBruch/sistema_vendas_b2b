import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { X, SlidersHorizontal, Calendar } from "lucide-react";
import MultiSelect from "@/components/MultiSelect";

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

function toISO(d: Date) {
  return d.toISOString().split("T")[0];
}

const ATALHOS = [
  {
    label: "Este mês",
    get: () => {
      const now = new Date();
      const inicio = new Date(now.getFullYear(), now.getMonth(), 1);
      const fim = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      return { dataInicio: toISO(inicio), dataFim: toISO(fim) };
    },
  },
  {
    label: "Próx. 3 meses",
    get: () => {
      const now = new Date();
      const inicio = new Date(now.getFullYear(), now.getMonth(), 1);
      const fim = new Date(now.getFullYear(), now.getMonth() + 3, 0);
      return { dataInicio: toISO(inicio), dataFim: toISO(fim) };
    },
  },
  {
    label: "Este ano",
    get: () => {
      const now = new Date();
      return {
        dataInicio: `${now.getFullYear()}-01-01`,
        dataFim: `${now.getFullYear()}-12-31`,
      };
    },
  },
];

const TIPOS_RECEITA = [
  { value: "VENDA_FIRME", label: "Venda Firme" },
  { value: "FORECAST", label: "Forecast" },
  { value: "NOVO_PROJETO", label: "Novo Projeto" },
];

export default function FiltrosGlobais({ filtros, onChange, showTipoReceita = true }: Props) {
  const { data: disponiveis } = trpc.filtros.disponiveis.useQuery();

  const limpar = () => onChange({});
  const temFiltros = Object.entries(filtros).some(([k, v]) => {
    if (k === "codParc") return false;
    if (Array.isArray(v)) return v.length > 0;
    return v !== undefined && v !== "";
  });

  const aplicarAtalho = (atalho: typeof ATALHOS[number]) => {
    const { dataInicio, dataFim } = atalho.get();
    if (filtros.dataInicio === dataInicio && filtros.dataFim === dataFim) {
      onChange({ ...filtros, dataInicio: undefined, dataFim: undefined });
    } else {
      onChange({ ...filtros, dataInicio, dataFim });
    }
  };

  const isAtalhoAtivo = (atalho: typeof ATALHOS[number]) => {
    const { dataInicio, dataFim } = atalho.get();
    return filtros.dataInicio === dataInicio && filtros.dataFim === dataFim;
  };

  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3 space-y-2.5">
      {/* Header */}
      <div className="flex items-center gap-2">
        <SlidersHorizontal className="w-3.5 h-3.5 text-muted-foreground" />
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Filtros</span>
        <span className="text-xs text-muted-foreground/50">· Previsão de Entrega (Embarque)</span>
        {temFiltros && (
          <Button variant="ghost" size="sm" onClick={limpar} className="ml-auto h-6 text-xs text-muted-foreground hover:text-foreground gap-1 px-2">
            <X className="w-3 h-3" />
            Limpar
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
            selected={(filtros.tiposReceita ?? []).map((v) => TIPOS_RECEITA.find((t) => t.value === v)?.label ?? v)}
            onChange={(labels) => {
              const vals = labels.map((l) => TIPOS_RECEITA.find((t) => t.label === l)?.value ?? l);
              onChange({ ...filtros, tiposReceita: vals, tipoReceita: vals[0] });
            }}
            placeholder="Todos os tipos"
            className="flex-1 min-w-[120px] max-w-[170px]"
          />
        )}
      </div>

      {/* Row 2: Atalhos de período + campos de data */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-1.5">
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

        <div className="flex items-center gap-2">
          <Calendar className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" />
          <span className="text-[11px] text-muted-foreground/60 uppercase tracking-wider whitespace-nowrap">De</span>
          <Input
            type="date"
            value={filtros.dataInicio ?? ""}
            onChange={(e) => onChange({ ...filtros, dataInicio: e.target.value || undefined })}
            className="h-7 text-xs bg-background border-border w-[130px]"
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-muted-foreground/60 uppercase tracking-wider whitespace-nowrap">Até</span>
          <Input
            type="date"
            value={filtros.dataFim ?? ""}
            onChange={(e) => onChange({ ...filtros, dataFim: e.target.value || undefined })}
            className="h-7 text-xs bg-background border-border w-[130px]"
          />
        </div>
      </div>
    </div>
  );
}
