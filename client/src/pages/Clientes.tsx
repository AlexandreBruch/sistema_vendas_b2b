import { useState, useEffect } from "react";
import { useSearch } from "wouter";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import FiltrosGlobais, { Filtros } from "@/components/FiltrosGlobais";
import { formatCurrency, formatKg, formatNumber, formatMes, getStatusCliente } from "@/lib/utils";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";
import { Search, ShoppingBag, X, TrendingUp, AlertTriangle, UserX, UserPlus, Activity } from "lucide-react";

// Verde=Venda Firme, Amarelo=Forecast, Azul=Novo Projeto, Vermelho=Devoluções
const COLORS = ["oklch(0.65 0.20 145)", "oklch(0.82 0.18 85)", "oklch(0.62 0.18 250)", "oklch(0.65 0.22 25)"];

// ─── Score de Saúde da Carteira ──────────────────────────────────────────────

type CategoriaCliente = "novos" | "ativos" | "emRisco" | "inativos" | null;

function ScoreSaudeCarteira({ filtros }: { filtros: Filtros }) {
  const [categoriaAberta, setCategoriaAberta] = useState<CategoriaCliente>(null);
  const { data: saude, isLoading } = trpc.clientes.saudeCarteira.useQuery(filtros);

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-5 text-center text-muted-foreground text-sm">Calculando score da carteira...</CardContent>
      </Card>
    );
  }
  if (!saude) return null;

  const score = saude.score;
  // Cor do score: verde ≥70, amarelo ≥40, vermelho <40
  const scoreColor =
    score >= 70 ? "text-emerald-400" : score >= 40 ? "text-yellow-400" : "text-red-400";
  const scoreBg =
    score >= 70 ? "oklch(0.55 0.18 145)" : score >= 40 ? "oklch(0.75 0.18 85)" : "oklch(0.55 0.22 25)";

  const categorias = [
    {
      key: "novos" as CategoriaCliente,
      label: "Novos Clientes",
      sublabel: "Compraram agora, não compravam antes",
      count: saude.novos.count,
      clientes: saude.novos.clientes,
      icon: UserPlus,
      color: "text-blue-400",
      bgColor: "bg-blue-500/10 border-blue-500/20",
      barColor: "oklch(0.62 0.18 250)",
    },
    {
      key: "ativos" as CategoriaCliente,
      label: "Ativos",
      sublabel: "Última compra ≤ 6 meses",
      count: saude.ativos.count,
      clientes: saude.ativos.clientes,
      icon: TrendingUp,
      color: "text-emerald-400",
      bgColor: "bg-emerald-500/10 border-emerald-500/20",
      barColor: "oklch(0.65 0.20 145)",
    },
    {
      key: "emRisco" as CategoriaCliente,
      label: "Em Risco",
      sublabel: "Última compra entre 6–12 meses",
      count: saude.emRisco.count,
      clientes: saude.emRisco.clientes,
      icon: AlertTriangle,
      color: "text-yellow-400",
      bgColor: "bg-yellow-500/10 border-yellow-500/20",
      barColor: "oklch(0.82 0.18 85)",
    },
    {
      key: "inativos" as CategoriaCliente,
      label: "Inativos",
      sublabel: "Última compra > 12 meses",
      count: saude.inativos.count,
      clientes: saude.inativos.clientes,
      icon: UserX,
      color: "text-red-400",
      bgColor: "bg-red-500/10 border-red-500/20",
      barColor: "oklch(0.55 0.22 25)",
    },
  ];

  const categoriaAtual = categorias.find((c) => c.key === categoriaAberta);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Activity className="w-4 h-4 text-primary" />
            Score de Saúde da Carteira
          </CardTitle>
          {/* Score geral */}
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-xs text-muted-foreground">Score Geral</p>
              <p className={`text-2xl font-bold ${scoreColor}`}>{score}<span className="text-sm font-normal text-muted-foreground">/100</span></p>
            </div>
            {/* Barra de score */}
            <div className="w-32 h-3 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{ width: `${score}%`, background: scoreBg }}
              />
            </div>
          </div>
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          {saude.total} clientes analisados · Novos e Ativos contribuem 100%, Em Risco 50%, Inativos 0%
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Cards de categoria */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {categorias.map((cat) => {
            const Icon = cat.icon;
            const pct = saude.total > 0 ? Math.round((cat.count / saude.total) * 100) : 0;
            const isOpen = categoriaAberta === cat.key;
            return (
              <button
                key={cat.key}
                onClick={() => setCategoriaAberta(isOpen ? null : cat.key)}
                className={`text-left p-3 rounded-lg border transition-all ${cat.bgColor} ${isOpen ? "ring-2 ring-primary/50" : "hover:opacity-80"}`}
              >
                <div className="flex items-center justify-between mb-2">
                  <Icon className={`w-4 h-4 ${cat.color}`} />
                  <span className={`text-xs font-medium ${cat.color}`}>{pct}%</span>
                </div>
                <p className="text-xl font-bold text-foreground">{cat.count}</p>
                <p className="text-xs font-medium text-foreground mt-0.5">{cat.label}</p>
                <p className="text-xs text-muted-foreground mt-0.5 leading-tight">{cat.sublabel}</p>
                {/* Mini barra proporcional */}
                <div className="mt-2 h-1 bg-muted/50 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${pct}%`, background: cat.barColor }}
                  />
                </div>
              </button>
            );
          })}
        </div>

        {/* Drill-down: lista de clientes da categoria */}
        {categoriaAtual && (
          <div className="border rounded-lg overflow-hidden">
            <div className={`px-4 py-2 flex items-center justify-between ${categoriaAtual.bgColor}`}>
              <span className={`text-sm font-semibold ${categoriaAtual.color}`}>
                {categoriaAtual.label} — {categoriaAtual.count} clientes
              </span>
              <button onClick={() => setCategoriaAberta(null)} className="text-muted-foreground hover:text-foreground">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="max-h-48 overflow-y-auto divide-y divide-border">
              {categoriaAtual.clientes.length === 0 ? (
                <p className="p-4 text-sm text-muted-foreground text-center">Nenhum cliente nesta categoria</p>
              ) : (
                categoriaAtual.clientes.map((c, i) => (
                  <div key={c.codParc ?? i} className="flex items-center justify-between px-4 py-2 hover:bg-accent/30">
                    <span className="text-sm text-foreground">{c.razaoSocial ?? `Cliente ${c.codParc}`}</span>
                    <span className="text-xs text-muted-foreground">
                      {c.ultimaCompra ? new Date(c.ultimaCompra).toLocaleDateString("pt-BR", { month: "short", year: "numeric" }) : "—"}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Página Principal ─────────────────────────────────────────────────────────

export default function Clientes() {
  const search = useSearch();
  const [filtros, setFiltros] = useState<Filtros>({ dataInicio: "2026-01-01", dataFim: "2026-12-31" });
  const [busca, setBusca] = useState("");
  const [filtroStatus, setFiltroStatus] = useState<"todos" | "ativo" | "emRisco" | "inativo">("todos");
  const [clienteSelecionado, setClienteSelecionado] = useState<{ codParc: number; nome: string } | null>(null);
  const PAGE_SIZE = 30;
  const [paginaAtual, setPaginaAtual] = useState(1);

  const { data: clientes, isLoading } = trpc.clientes.lista.useQuery(filtros);

  // Abrir cliente via URL param ?codParc=...
  useEffect(() => {
    const params = new URLSearchParams(search);
    const codParc = params.get("codParc");
    if (codParc && clientes) {
      const c = clientes.find((c) => String(c.codParc) === codParc);
      if (c) setClienteSelecionado({ codParc: c.codParc!, nome: c.razaoSocial ?? "" });
    }
  }, [search, clientes]);

  const { data: historico } = trpc.clientes.historico.useQuery(
    { codParc: clienteSelecionado?.codParc ?? 0 },
    { enabled: !!clienteSelecionado }
  );
  const { data: mix } = trpc.clientes.mix.useQuery(
    { codParc: clienteSelecionado?.codParc ?? 0 },
    { enabled: !!clienteSelecionado }
  );

  // Visão global (sem cliente selecionado)
  const { data: kpisGlobais } = trpc.dashboard.kpis.useQuery(filtros, { enabled: !clienteSelecionado });
  const { data: historicoGlobal } = trpc.vendedores.evolucaoConsolidada.useQuery(filtros, { enabled: !clienteSelecionado });
  const { data: mixGlobal } = trpc.produtos.performance.useQuery(filtros, { enabled: !clienteSelecionado });
  // Vendas por estado — global ou por cliente selecionado
  const { data: vendasEstadoGlobal } = trpc.clientes.vendasPorEstado.useQuery(
    { filtros },
    { enabled: !clienteSelecionado }
  );
  const { data: vendasEstadoCliente } = trpc.clientes.vendasPorEstado.useQuery(
    { filtros, codParc: clienteSelecionado?.codParc },
    { enabled: !!clienteSelecionado }
  );
  const vendasEstado = clienteSelecionado ? vendasEstadoCliente : vendasEstadoGlobal;

  const clientesFiltrados = (clientes ?? []).filter((c) => {
    const matchBusca = !busca || (c.razaoSocial ?? "").toLowerCase().includes(busca.toLowerCase());
    if (!matchBusca) return false;
    if (filtroStatus === "todos") return true;
    const { label } = getStatusCliente(c.ultimaCompra);
    if (filtroStatus === "ativo") return label === "Ativo";
    if (filtroStatus === "emRisco") return label === "Em Risco";
    if (filtroStatus === "inativo") return label === "Inativo";
    return true;
  });

  // Contadores por status para exibir nos botões
  const todosClientes = clientes ?? [];
  const countAtivos = todosClientes.filter((c) => getStatusCliente(c.ultimaCompra).label === "Ativo").length;
  const countEmRisco = todosClientes.filter((c) => getStatusCliente(c.ultimaCompra).label === "Em Risco").length;
  const countInativos = todosClientes.filter((c) => getStatusCliente(c.ultimaCompra).label === "Inativo").length;

  // Paginação: resetar ao mudar busca, filtros ou status
  useEffect(() => { setPaginaAtual(1); }, [busca, filtros, filtroStatus]);

  const clientesPaginados = clientesFiltrados.slice(0, paginaAtual * PAGE_SIZE);
  const temMais = clientesPaginados.length < clientesFiltrados.length;

  const historicoFormatado = (historico ?? []).map((h) => ({
    mes: h.mes,
    mesLabel: formatMes(h.mes ?? ""),
    faturamento: Number(h.faturamento),
    volume: Number(h.volume),
  }));

  const historicoGlobalFormatado = (historicoGlobal ?? []).map((h) => ({
    mes: h.mes,
    mesLabel: formatMes(h.mes ?? ""),
    faturamento: Number(h.faturamento),
    volume: Number(h.volume),
  }));

  return (
    <div className="space-y-6 fade-in">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Análise por Cliente</h1>
        <p className="text-sm text-muted-foreground mt-1">Histórico, mix de produtos, status e score de clientes</p>
      </div>

      <FiltrosGlobais filtros={filtros} onChange={setFiltros} showTipoReceita={false} />

      {/* Score de Saúde da Carteira */}
      <ScoreSaudeCarteira filtros={filtros} />

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Lista de Clientes */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-primary" />
              Clientes ({clientesFiltrados.length > 0 ? `${clientesPaginados.length} de ${clientesFiltrados.length}` : "0"})
            </CardTitle>
            <div className="relative mt-2">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <Input
                placeholder="Buscar cliente..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="pl-8 h-8 text-sm"
              />
            </div>
            {/* Filtros de status */}
            <div className="flex gap-1.5 mt-2 flex-wrap">
              {([
                { key: "todos", label: "Todos", count: todosClientes.length, cls: "bg-muted/60 text-muted-foreground hover:bg-muted" },
                { key: "ativo", label: "Ativo", count: countAtivos, cls: "bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 border border-emerald-500/20" },
                { key: "emRisco", label: "Em Risco", count: countEmRisco, cls: "bg-yellow-500/10 text-yellow-400 hover:bg-yellow-500/20 border border-yellow-500/20" },
                { key: "inativo", label: "Inativo", count: countInativos, cls: "bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-red-500/20" },
              ] as const).map(({ key, label, count, cls }) => (
                <button
                  key={key}
                  onClick={() => setFiltroStatus(key)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all ${cls} ${
                    filtroStatus === key ? "ring-2 ring-primary/50 opacity-100" : "opacity-70"
                  }`}
                >
                  {label} <span className="ml-1 opacity-80">{count}</span>
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="p-0 overflow-y-auto" style={{ maxHeight: 'calc(100vh - 320px)' }}>
            {isLoading ? (
              <div className="p-6 text-center text-muted-foreground text-sm">Carregando...</div>
            ) : clientesFiltrados.length === 0 ? (
              <div className="p-6 text-center text-muted-foreground text-sm">Nenhum cliente encontrado</div>
            ) : (
              <div className="divide-y divide-border">
                {clientesPaginados.map((c) => {
                  const { label, color } = getStatusCliente(c.ultimaCompra);
                  const isSelected = clienteSelecionado?.codParc === c.codParc;
                  return (
                    <button
                      key={c.codParc}
                      onClick={() => setClienteSelecionado(isSelected ? null : { codParc: c.codParc, nome: c.razaoSocial ?? "" })}
                      className={`w-full text-left px-4 py-3 hover:bg-accent/50 transition-colors ${isSelected ? "bg-accent" : ""}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-medium text-foreground line-clamp-1">{c.razaoSocial ?? "-"}</span>
                        <Badge className={`text-xs shrink-0 ${color} border-0`}>{label}</Badge>
                      </div>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="text-xs text-muted-foreground">{c.perfilParceiro ?? "-"}</span>
                        <span className="text-xs text-muted-foreground">·</span>
                        <span className="text-xs font-medium text-foreground">{formatCurrency(c.faturamento)}</span>
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-xs text-muted-foreground">{formatNumber(c.produtos)} produtos</span>
                        <span className="text-xs text-muted-foreground">·</span>
                        <span className="text-xs text-muted-foreground">{c.uf ?? "-"}</span>
                      </div>
                    </button>
                  );
                })}
                {temMais && (
                  <button
                    onClick={() => setPaginaAtual((p) => p + 1)}
                    className="w-full py-3 text-sm text-primary hover:text-primary/80 hover:bg-accent/30 transition-colors font-medium border-t border-border"
                  >
                    Carregar mais ({clientesFiltrados.length - clientesPaginados.length} restantes)
                  </button>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Detalhes do cliente */}
        <div className="lg:col-span-3 flex flex-col gap-4 overflow-y-auto" style={{ maxHeight: 'calc(100vh - 320px)' }}>
          {!clienteSelecionado ? (
            <>
              {/* KPIs Globais */}
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <ShoppingBag className="w-4 h-4 text-primary" />
                    <span className="text-sm font-semibold text-foreground">Visão Consolidada da Carteira</span>
                    <span className="text-xs text-muted-foreground ml-1">— clique em um cliente para ver o detalhamento</span>
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <p className="text-xs text-muted-foreground">Faturamento Total</p>
                      <p className="font-semibold text-foreground">{formatCurrency(kpisGlobais?.faturamentoTotal)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Volume Total</p>
                      <p className="font-semibold text-foreground">{formatKg(kpisGlobais?.volumeTotal)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Clientes Ativos</p>
                      <p className="font-semibold text-foreground">{formatNumber(kpisGlobais?.clientesAtivos)}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Histórico Global */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold">
                    Evolução Mensal Consolidada
                    <span className="text-[10px] text-muted-foreground font-normal ml-2">· clique para filtrar mês</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {historicoGlobalFormatado.length === 0 ? (
                    <div className="h-40 flex items-center justify-center text-muted-foreground text-sm">Carregando...</div>
                  ) : (
                    <ResponsiveContainer width="100%" height={160}>
                      <BarChart
                        data={historicoGlobalFormatado}
                        margin={{ top: 5, right: 10, left: 0, bottom: 5 }}
                        onClick={(chartData) => {
                          if (!chartData?.activePayload?.[0]) return;
                          const mesLabel = chartData.activeLabel;
                          const original = historicoGlobalFormatado.find((h) => h.mesLabel === mesLabel);
                          if (!original?.mes) return;
                          const [ano, m] = (original.mes as string).split("-");
                          setFiltros((f) => ({ ...f, dataInicio: `${ano}-${m}-01`, dataFim: `${ano}-${m}-31` }));
                        }}
                        style={{ cursor: "pointer" }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.22 0.008 265)" />
                        <XAxis dataKey="mesLabel" tick={{ fontSize: 10 }} />
                        <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
                        <Tooltip formatter={(v: any) => formatCurrency(v)} />
                        <Bar dataKey="faturamento" name="Faturamento" fill={COLORS[0]} radius={[3, 3, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>

              {/* Mix Global de Produtos */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold">Top Produtos (Carteira Completa)</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b bg-muted/30">
                          <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Produto</th>
                          <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Grupo</th>
                          <th className="text-right px-4 py-2 text-xs font-medium text-muted-foreground">Faturamento</th>
                          <th className="text-right px-4 py-2 text-xs font-medium text-muted-foreground">Volume</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {(mixGlobal ?? []).slice(0, 8).map((m) => (
                          <tr key={m.codProduto} className="hover:bg-accent/30">
                            <td className="px-4 py-2 font-medium text-foreground max-w-[180px] truncate text-xs">{m.nomeProduto ?? "-"}</td>
                            <td className="px-4 py-2 text-muted-foreground text-xs">{m.grupoProduto ?? "-"}</td>
                            <td className="px-4 py-2 text-right text-xs">{formatCurrency(m.faturamento)}</td>
                            <td className="px-4 py-2 text-right text-xs text-muted-foreground">{formatKg(m.volume)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {(mixGlobal ?? []).length === 0 && (
                      <div className="p-6 text-center text-muted-foreground text-sm">Sem produtos</div>
                    )}
                  </div>
                </CardContent>
              </Card>
              {/* Gráfico de Vendas por Estado */}
              {(vendasEstado ?? []).length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-semibold">Representatividade por Estado</CardTitle>
                  </CardHeader>
                  <CardContent className="pb-4">
                    <div className="space-y-2">
                      {(vendasEstado ?? []).slice(0, 10).map((e, i) => (
                        <div key={e.uf} className="flex items-center gap-2">
                          <span className="text-xs font-bold text-muted-foreground w-6 shrink-0">{e.uf}</span>
                          <div className="flex-1 h-4 bg-muted/30 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${e.percentual}%`,
                                background: `oklch(${0.65 - i * 0.03} 0.18 ${145 + i * 15})`,
                              }}
                            />
                          </div>
                          <span className="text-xs text-muted-foreground w-10 text-right shrink-0">{e.percentual}%</span>
                          <span className="text-xs text-foreground w-24 text-right shrink-0">{formatCurrency(e.faturamento)}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          ) : (
            <>
              {/* Header do cliente */}            <Card>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <h2 className="font-semibold text-foreground">{clienteSelecionado.nome}</h2>
                      {(() => {
                        const c = clientes?.find((x) => x.codParc === clienteSelecionado.codParc);
                        const { label, color } = getStatusCliente(c?.ultimaCompra);
                        return (
                          <div className="flex items-center gap-3 mt-2">
                            <Badge className={`text-xs ${color} border-0`}>{label}</Badge>
                            <span className="text-xs text-muted-foreground">{c?.perfilParceiro ?? "-"}</span>
                            <span className="text-xs text-muted-foreground">{c?.uf ?? "-"}</span>
                          </div>
                        );
                      })()}
                    </div>
                    <button onClick={() => setClienteSelecionado(null)} className="text-muted-foreground hover:text-foreground">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-4 mt-4">
                    {(() => {
                      const c = clientes?.find((x) => x.codParc === clienteSelecionado.codParc);
                      return (
                        <>
                          <div>
                            <p className="text-xs text-muted-foreground">Faturamento</p>
                            <p className="font-semibold text-foreground">{formatCurrency(c?.faturamento)}</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">Volume</p>
                            <p className="font-semibold text-foreground">{formatKg(c?.volume)}</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">Produtos</p>
                            <p className="font-semibold text-foreground">{formatNumber(c?.produtos)} SKUs</p>
                          </div>
                        </>
                      );
                    })()}
                  </div>
                </CardContent>
              </Card>

              {/* Histórico */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold">
                    Histórico de Compras
                    <span className="text-[10px] text-muted-foreground font-normal ml-2">· clique para filtrar mês</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {historicoFormatado.length === 0 ? (
                    <div className="h-40 flex items-center justify-center text-muted-foreground text-sm">Sem histórico</div>
                  ) : (
                    <ResponsiveContainer width="100%" height={160}>
                      <BarChart
                        data={historicoFormatado}
                        margin={{ top: 5, right: 10, left: 0, bottom: 5 }}
                        onClick={(chartData) => {
                          if (!chartData?.activePayload?.[0]) return;
                          const mesLabel = chartData.activeLabel;
                          const original = historicoFormatado.find((h) => h.mesLabel === mesLabel);
                          if (!original?.mes) return;
                          const [ano, m] = (original.mes as string).split("-");
                          setFiltros((f) => ({ ...f, dataInicio: `${ano}-${m}-01`, dataFim: `${ano}-${m}-31` }));
                        }}
                        style={{ cursor: "pointer" }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.22 0.008 265)" />
                        <XAxis dataKey="mesLabel" tick={{ fontSize: 10 }} />
                        <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
                        <Tooltip formatter={(v: any) => formatCurrency(v)} />
                        <Bar dataKey="faturamento" name="Faturamento" fill={COLORS[0]} radius={[3, 3, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>

              {/* Mix de Produtos */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold">Mix de Produtos</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b bg-muted/30">
                          <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Produto</th>
                          <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Grupo</th>
                          <th className="text-right px-4 py-2 text-xs font-medium text-muted-foreground">Faturamento</th>
                          <th className="text-right px-4 py-2 text-xs font-medium text-muted-foreground">Volume</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {(mix ?? []).slice(0, 8).map((m) => (
                          <tr key={m.codProduto} className="hover:bg-accent/30">
                            <td className="px-4 py-2 font-medium text-foreground max-w-[180px] truncate text-xs">{m.nomeProduto ?? "-"}</td>
                            <td className="px-4 py-2 text-muted-foreground text-xs">{m.grupoProduto ?? "-"}</td>
                            <td className="px-4 py-2 text-right text-xs">{formatCurrency(m.faturamento)}</td>
                            <td className="px-4 py-2 text-right text-xs text-muted-foreground">{formatKg(m.volume)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {(mix ?? []).length === 0 && (
                      <div className="p-6 text-center text-muted-foreground text-sm">Sem produtos</div>
                    )}
                  </div>
                </CardContent>
              </Card>
              {/* Vendas por Estado — cliente individual */}
              {(vendasEstadoCliente ?? []).length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-semibold">Representatividade por Estado</CardTitle>
                  </CardHeader>
                  <CardContent className="pb-4">
                    <div className="space-y-2">
                      {(vendasEstadoCliente ?? []).slice(0, 10).map((e, i) => (
                        <div key={e.uf} className="flex items-center gap-2">
                          <span className="text-xs font-bold text-muted-foreground w-6 shrink-0">{e.uf}</span>
                          <div className="flex-1 h-4 bg-muted/30 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${e.percentual}%`,
                                background: `oklch(${0.65 - i * 0.03} 0.18 ${145 + i * 15})`,
                              }}
                            />
                          </div>
                          <span className="text-xs text-muted-foreground w-10 text-right shrink-0">{e.percentual}%</span>
                          <span className="text-xs text-foreground w-24 text-right shrink-0">{formatCurrency(e.faturamento)}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
