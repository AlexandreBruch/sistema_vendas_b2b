import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { X, SlidersHorizontal } from "lucide-react";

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

export default function FiltrosGlobais({ filtros, onChange, showTipoReceita = true }: Props) {
  const { data: disponiveis } = trpc.filtros.disponiveis.useQuery();

  const update = (key: keyof Filtros, value: string | number | undefined) => {
    onChange({ ...filtros, [key]: value || undefined });
  };

  const limpar = () => onChange({});
  const temFiltros = Object.values(filtros).some((v) => v !== undefined && v !== "");

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-center gap-2 mb-3">
        <SlidersHorizontal className="w-3.5 h-3.5 text-muted-foreground" />
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Filtros</span>
        <span className="text-xs text-muted-foreground/60 ml-1">· Período por Previsão de Entrega (Embarque)</span>
        {temFiltros && (
          <Button variant="ghost" size="sm" onClick={limpar} className="ml-auto h-7 text-xs text-muted-foreground hover:text-foreground gap-1">
            <X className="w-3 h-3" />
            Limpar
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-2">
        <Select value={filtros.mercado ?? TODOS} onValueChange={(v) => update("mercado", v === TODOS ? undefined : v)}>
          <SelectTrigger className="h-8 text-xs bg-background border-border">
            <SelectValue placeholder="Mercado" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={TODOS}>Todos os mercados</SelectItem>
            {disponiveis?.mercados?.map((m) => <SelectItem key={m} value={m!}>{m}</SelectItem>)}
          </SelectContent>
        </Select>

        <Select value={filtros.vendedor ?? TODOS} onValueChange={(v) => update("vendedor", v === TODOS ? undefined : v)}>
          <SelectTrigger className="h-8 text-xs bg-background border-border">
            <SelectValue placeholder="Vendedor" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={TODOS}>Todos os vendedores</SelectItem>
            {disponiveis?.vendedores?.map((v) => <SelectItem key={v} value={v!}>{v}</SelectItem>)}
          </SelectContent>
        </Select>

        <Select value={filtros.projeto ?? TODOS} onValueChange={(v) => update("projeto", v === TODOS ? undefined : v)}>
          <SelectTrigger className="h-8 text-xs bg-background border-border">
            <SelectValue placeholder="Projeto" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={TODOS}>Todos os projetos</SelectItem>
            {disponiveis?.projetos?.map((p) => <SelectItem key={p} value={p!}>{p}</SelectItem>)}
          </SelectContent>
        </Select>

        <Select value={filtros.grupoProduto ?? TODOS} onValueChange={(v) => update("grupoProduto", v === TODOS ? undefined : v)}>
          <SelectTrigger className="h-8 text-xs bg-background border-border">
            <SelectValue placeholder="Grupo Produto" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={TODOS}>Todos os grupos</SelectItem>
            {disponiveis?.grupos?.map((g) => <SelectItem key={g} value={g!}>{g}</SelectItem>)}
          </SelectContent>
        </Select>

        {showTipoReceita && (
          <Select value={filtros.tipoReceita ?? TODOS} onValueChange={(v) => update("tipoReceita", v === TODOS ? undefined : v)}>
            <SelectTrigger className="h-8 text-xs bg-background border-border">
              <SelectValue placeholder="Tipo Receita" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TODOS}>Todos os tipos</SelectItem>
              <SelectItem value="VENDA_FIRME">Venda Firme</SelectItem>
              <SelectItem value="FORECAST">Forecast</SelectItem>
              <SelectItem value="NOVO_PROJETO">Novo Projeto</SelectItem>
            </SelectContent>
          </Select>
        )}

        <div className="flex flex-col gap-0.5">
          <span className="text-[10px] text-muted-foreground/60 uppercase tracking-widest">Entrega de</span>
          <Input
            type="date"
            value={filtros.dataInicio ?? ""}
            onChange={(e) => update("dataInicio", e.target.value)}
            className="h-8 text-xs bg-background border-border"
          />
        </div>

        <div className="flex flex-col gap-0.5">
          <span className="text-[10px] text-muted-foreground/60 uppercase tracking-widest">Entrega até</span>
          <Input
            type="date"
            value={filtros.dataFim ?? ""}
            onChange={(e) => update("dataFim", e.target.value)}
            className="h-8 text-xs bg-background border-border"
          />
        </div>
      </div>
    </div>
  );
}
