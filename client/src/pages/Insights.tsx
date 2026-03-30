import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatCurrency, formatKg, tipoInsightLabel } from "@/lib/utils";
import { Brain, Sparkles, TrendingUp, TrendingDown, AlertTriangle, Zap, Users, Package, RefreshCw } from "lucide-react";
import { toast } from "sonner";

const TIPO_ICONS: Record<string, any> = {
  POTENCIAL_NAO_EXPLORADO: Zap,
  RISCO_QUEDA: TrendingDown,
  PRODUTO_CRESCIMENTO: TrendingUp,
  OPORTUNIDADE_VOLUME: Package,
  EXPANSAO_MIX: Sparkles,
  SEGMENTO_EXPANSAO: TrendingUp,
  SEGMENTO_RETRACAO: TrendingDown,
  CLIENTE_INATIVO: Users,
};

const PRIORIDADE_COLORS: Record<string, string> = {
  ALTA: "text-red-700 bg-red-50 border-red-200",
  MEDIA: "text-amber-700 bg-amber-50 border-amber-200",
  BAIXA: "text-green-700 bg-green-50 border-green-200",
};

const TIPO_COLORS: Record<string, string> = {
  POTENCIAL_NAO_EXPLORADO: "border-l-blue-500",
  RISCO_QUEDA: "border-l-red-500",
  PRODUTO_CRESCIMENTO: "border-l-green-500",
  OPORTUNIDADE_VOLUME: "border-l-purple-500",
  EXPANSAO_MIX: "border-l-cyan-500",
  SEGMENTO_EXPANSAO: "border-l-emerald-500",
  SEGMENTO_RETRACAO: "border-l-orange-500",
  CLIENTE_INATIVO: "border-l-gray-500",
};

const STATUS_OPTIONS = ["ABERTO", "EM_ANDAMENTO", "CONCLUIDO", "DESCARTADO"] as const;
const STATUS_LABELS: Record<string, string> = {
  ABERTO: "Aberto",
  EM_ANDAMENTO: "Em Andamento",
  CONCLUIDO: "Concluído",
  DESCARTADO: "Descartado",
};

export default function Insights() {
  const [filtroTipo, setFiltroTipo] = useState<string | undefined>(undefined);
  const [filtroPrioridade, setFiltroPrioridade] = useState<string | undefined>(undefined);
  const [filtroStatus, setFiltroStatus] = useState<string | undefined>(undefined);

  const utils = trpc.useUtils();

  const { data: insights, isLoading } = trpc.insights.lista.useQuery({
    tipo: filtroTipo,
    prioridade: filtroPrioridade,
    status: filtroStatus,
  });

  const gerarMutation = trpc.insights.gerar.useMutation({
    onSuccess: (data) => {
      toast.success(data.mensagem);
      utils.insights.lista.invalidate();
    },
    onError: (err) => toast.error(`Erro ao gerar insights: ${err.message}`),
  });

  const atualizarStatusMutation = trpc.insights.atualizarStatus.useMutation({
    onSuccess: () => utils.insights.lista.invalidate(),
    onError: (err) => toast.error(`Erro: ${err.message}`),
  });

  const TODOS = "__todos__";

  return (
    <div className="space-y-6 fade-in">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Insights de Inteligência Artificial</h1>
          <p className="text-sm text-muted-foreground mt-1">Oportunidades e riscos identificados automaticamente pela IA</p>
        </div>
        <Button
          onClick={() => gerarMutation.mutate()}
          disabled={gerarMutation.isPending}
          className="gap-2"
        >
          {gerarMutation.isPending ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : (
            <Brain className="w-4 h-4" />
          )}
          {gerarMutation.isPending ? "Analisando..." : "Gerar Insights"}
        </Button>
      </div>

      {/* Filtros */}
      <div className="flex items-center gap-3 flex-wrap">
        <Select value={filtroTipo ?? TODOS} onValueChange={(v) => setFiltroTipo(v === TODOS ? undefined : v)}>
          <SelectTrigger className="h-8 w-52 text-sm">
            <SelectValue placeholder="Tipo de insight" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={TODOS}>Todos os tipos</SelectItem>
            {Object.entries(TIPO_ICONS).map(([k]) => (
              <SelectItem key={k} value={k}>{tipoInsightLabel(k)}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={filtroPrioridade ?? TODOS} onValueChange={(v) => setFiltroPrioridade(v === TODOS ? undefined : v)}>
          <SelectTrigger className="h-8 w-40 text-sm">
            <SelectValue placeholder="Prioridade" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={TODOS}>Todas</SelectItem>
            <SelectItem value="ALTA">Alta</SelectItem>
            <SelectItem value="MEDIA">Média</SelectItem>
            <SelectItem value="BAIXA">Baixa</SelectItem>
          </SelectContent>
        </Select>

        <Select value={filtroStatus ?? TODOS} onValueChange={(v) => setFiltroStatus(v === TODOS ? undefined : v)}>
          <SelectTrigger className="h-8 w-40 text-sm">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={TODOS}>Todos</SelectItem>
            {STATUS_OPTIONS.map((s) => (
              <SelectItem key={s} value={s}>{STATUS_LABELS[s]}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        {(insights ?? []).length > 0 && (
          <span className="text-xs text-muted-foreground ml-auto">
            {(insights ?? []).length} insight{(insights ?? []).length !== 1 ? "s" : ""}
          </span>
        )}
      </div>

      {/* Lista de Insights */}
      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground text-sm">Carregando insights...</div>
      ) : (insights ?? []).length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <Brain className="w-12 h-12 text-muted-foreground/30 mb-4" />
            <h3 className="font-semibold text-foreground mb-2">Nenhum insight disponível</h3>
            <p className="text-sm text-muted-foreground max-w-sm mb-4">
              Clique em "Gerar Insights" para que a IA analise os dados e identifique oportunidades e riscos.
            </p>
            <Button onClick={() => gerarMutation.mutate()} disabled={gerarMutation.isPending} variant="outline" size="sm">
              <Brain className="w-4 h-4 mr-2" />
              Gerar agora
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(insights ?? []).map((insight) => {
            const Icon = TIPO_ICONS[insight.tipoInsight ?? ""] ?? AlertTriangle;
            const borderColor = TIPO_COLORS[insight.tipoInsight ?? ""] ?? "border-l-gray-400";
            const prioridadeColor = PRIORIDADE_COLORS[insight.prioridade ?? "BAIXA"] ?? PRIORIDADE_COLORS.BAIXA;

            return (
              <Card key={insight.id} className={`border-l-4 ${borderColor} hover:shadow-md transition-shadow`}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-foreground">{tipoInsightLabel(insight.tipoInsight ?? "")}</p>
                        {insight.nomeCliente && (
                          <p className="text-xs text-muted-foreground truncate">{insight.nomeCliente}</p>
                        )}
                        {insight.nomeProduto && !insight.nomeCliente && (
                          <p className="text-xs text-muted-foreground truncate">{insight.nomeProduto}</p>
                        )}
                        {insight.segmento && !insight.nomeCliente && !insight.nomeProduto && (
                          <p className="text-xs text-muted-foreground truncate">{insight.segmento}</p>
                        )}
                      </div>
                    </div>
                    <Badge className={`text-xs shrink-0 border ${prioridadeColor}`}>
                      {insight.prioridade}
                    </Badge>
                  </div>

                  <p className="text-sm text-foreground/80 leading-relaxed mb-3">{insight.descricao}</p>

                  <div className="flex items-center gap-3 mb-3">
                    {insight.impactoEstimadoR && Number(insight.impactoEstimadoR) > 0 && (
                      <div className="text-xs bg-muted rounded-md px-2 py-1">
                        <span className="text-muted-foreground">Impacto: </span>
                        <span className="font-medium text-foreground">{formatCurrency(insight.impactoEstimadoR)}</span>
                      </div>
                    )}
                    {insight.impactoEstimadoKg && Number(insight.impactoEstimadoKg) > 0 && (
                      <div className="text-xs bg-muted rounded-md px-2 py-1">
                        <span className="font-medium text-foreground">{formatKg(insight.impactoEstimadoKg)}</span>
                      </div>
                    )}
                    {insight.nomeVendedor && (
                      <div className="text-xs bg-muted rounded-md px-2 py-1 ml-auto">
                        <span className="text-muted-foreground">Resp: </span>
                        <span className="font-medium text-foreground">{insight.nomeVendedor.replace(/^\d+ - /, "")}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Status:</span>
                    <Select
                      value={insight.status ?? "ABERTO"}
                      onValueChange={(v) =>
                        atualizarStatusMutation.mutate({
                          id: insight.id,
                          status: v as any,
                        })
                      }
                    >
                      <SelectTrigger className="h-6 text-xs w-36 border-0 bg-muted/50 px-2">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {STATUS_OPTIONS.map((s) => (
                          <SelectItem key={s} value={s} className="text-xs">{STATUS_LABELS[s]}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
