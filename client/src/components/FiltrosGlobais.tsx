import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { X, SlidersHorizontal, Calendar } from "lucide-react";

export interface Filtros {
  mercado?: string;
  vendedor?: string;
  projeto?: string;
  dataInicio?: string;
  dataFim?: string;
  codParc?: number;
  grupoProduto?: string;
  tipoReceita?: string;
}

interface Props {
  filtros: Filtros;
  onChange: (f: Filtros) => void;
  showTipoReceita?: boolean;
}

const TODOS = "__todos__";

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

export default function FiltrosGlobais({ filtros, onChange, showTipoReceita = true }: Props) {
  const { data: disponiveis } = trpc.filtros.disponiveis.useQuery();

  const update = (key: keyof Filtros, value: string | number | undefined) => {
    onChange({ ...filtros, [key]: value || undefined });
  };

  const limpar = () => onChange({});
  const temFiltros = Object.values(filtros).some((v) => v !== undefined && v !== "");

  const aplicarAtalho = (atalho: typeof ATALHOS[number]) => {
    const { dataInicio, dataFim } = atalho.get();
    // Se já está ativo, limpa as datas (toggle)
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

      {/* Row 1: Selects */}
      <div className="flex items-center gap-2 flex-wrap">
        <Select value={filtros.mercado ?? TODOS} onValueChange={(v) => update("mercado", v === TODOS ? undefined : v)}>
          <SelectTrigger className="h-8 text-xs bg-background border-border flex-1 min-w-[120px] max-w-[180px]">
            <SelectValue placeholder="Todos os mercados" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={TODOS}>Todos os mercados</SelectItem>
            {disponiveis?.mercados?.map((m) => <SelectItem key={m} value={m!}>{m}</SelectItem>)}
          </SelectContent>
        </Select>

        <Select value={filtros.vendedor ?? TODOS} onValueChange={(v) => update("vendedor", v === TODOS ? undefined : v)}>
          <SelectTrigger className="h-8 text-xs bg-background border-border flex-1 min-w-[130px] max-w-[190px]">
            <SelectValue placeholder="Todos os vendedores" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={TODOS}>Todos os vendedores</SelectItem>
            {disponiveis?.vendedores?.map((v) => <SelectItem key={v} value={v!}>{v}</SelectItem>)}
          </SelectContent>
        </Select>

        <Select value={filtros.projeto ?? TODOS} onValueChange={(v) => update("projeto", v === TODOS ? undefined : v)}>
          <SelectTrigger className="h-8 text-xs bg-background border-border flex-1 min-w-[120px] max-w-[180px]">
            <SelectValue placeholder="Todos os projetos" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={TODOS}>Todos os projetos</SelectItem>
            {disponiveis?.projetos?.map((p) => <SelectItem key={p} value={p!}>{p}</SelectItem>)}
          </SelectContent>
        </Select>

        <Select value={filtros.grupoProduto ?? TODOS} onValueChange={(v) => update("grupoProduto", v === TODOS ? undefined : v)}>
          <SelectTrigger className="h-8 text-xs bg-background border-border flex-1 min-w-[120px] max-w-[180px]">
            <SelectValue placeholder="Todos os grupos" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={TODOS}>Todos os grupos</SelectItem>
            {disponiveis?.grupos?.map((g) => <SelectItem key={g} value={g!}>{g}</SelectItem>)}
          </SelectContent>
        </Select>

        {showTipoReceita && (
          <Select value={filtros.tipoReceita ?? TODOS} onValueChange={(v) => update("tipoReceita", v === TODOS ? undefined : v)}>
            <SelectTrigger className="h-8 text-xs bg-background border-border flex-1 min-w-[110px] max-w-[160px]">
              <SelectValue placeholder="Todos os tipos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TODOS}>Todos os tipos</SelectItem>
              <SelectItem value="VENDA_FIRME">Venda Firme</SelectItem>
              <SelectItem value="FORECAST">Forecast</SelectItem>
              <SelectItem value="NOVO_PROJETO">Novo Projeto</SelectItem>
            </SelectContent>
          </Select>
        )}
      </div>

      {/* Row 2: Atalhos de período + campos de data */}
      <div className="flex items-center gap-2 flex-wrap">
        {/* Botões de atalho */}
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

        {/* Separador */}
        <div className="w-px h-5 bg-border/60 mx-1 shrink-0" />

        {/* Campos de data manual */}
        <div className="flex items-center gap-2">
          <Calendar className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" />
          <span className="text-[11px] text-muted-foreground/60 uppercase tracking-wider whitespace-nowrap">De</span>
          <Input
            type="date"
            value={filtros.dataInicio ?? ""}
            onChange={(e) => update("dataInicio", e.target.value)}
            className="h-7 text-xs bg-background border-border w-[130px]"
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-muted-foreground/60 uppercase tracking-wider whitespace-nowrap">Até</span>
          <Input
            type="date"
            value={filtros.dataFim ?? ""}
            onChange={(e) => update("dataFim", e.target.value)}
            className="h-7 text-xs bg-background border-border w-[130px]"
          />
        </div>
      </div>
    </div>
  );
}
