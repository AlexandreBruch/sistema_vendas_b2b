import { useState, useEffect } from "react";
import { useSearch } from "wouter";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import FiltrosGlobais, { Filtros } from "@/components/FiltrosGlobais";
import { formatCurrency, formatKg, formatNumber, formatMes } from "@/lib/utils";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, Cell, LabelList,
} from "recharts";
import { Package, Search, X } from "lucide-react";

// Paleta de cores distintas e visíveis para o gráfico Top 10
const TOP10_COLORS = [
  "oklch(0.65 0.20 145)",  // verde
  "oklch(0.62 0.18 250)",  // azul
  "oklch(0.82 0.18 85)",   // amarelo
  "oklch(0.65 0.18 30)",   // laranja
  "oklch(0.60 0.18 310)",  // roxo
  "oklch(0.60 0.18 200)",  // ciano
  "oklch(0.65 0.18 0)",    // vermelho
  "oklch(0.72 0.16 170)",  // verde-água
  "oklch(0.68 0.16 60)",   // dourado
  "oklch(0.58 0.16 280)",  // índigo
];

export default function Produtos() {
  const search = useSearch();
  const [filtros, setFiltros] = useState<Filtros>({ dataInicio: "2026-01-01", dataFim: "2026-12-31" });
  const [busca, setBusca] = useState("");
  const [produtoSelecionado, setProdutoSelecionado] = useState<{ codProduto: number; nome: string } | null>(null);

  const { data: produtos, isLoading } = trpc.produtos.performance.useQuery(filtros);

  // Abrir produto via URL param ?codProduto=...
  useEffect(() => {
    const params = new URLSearchParams(search);
    const codProduto = params.get("codProduto");
    if (codProduto && produtos) {
      const p = produtos.find((p) => String(p.codProduto) === codProduto);
      if (p) setProdutoSelecionado({ codProduto: p.codProduto!, nome: p.nomeProduto ?? "" });
    }
  }, [search, produtos]);

  // Evolução por produto quando selecionado
  const { data: evolucaoProduto } = trpc.produtos.evolucao.useQuery(
    { codProduto: produtoSelecionado?.codProduto ?? 0, filtros },
    { enabled: !!produtoSelecionado }
  );

  // Evolução consolidada quando nenhum produto selecionado
  const { data: evolucaoConsolidada } = trpc.produtos.evolucaoConsolidada.useQuery(filtros, {
    enabled: !produtoSelecionado,
  });

  const evolucaoRaw = produtoSelecionado ? evolucaoProduto : evolucaoConsolidada;

  const produtosFiltrados = (produtos ?? []).filter((p) =>
    !busca || (p.nomeProduto ?? "").toLowerCase().includes(busca.toLowerCase())
  );

  const evolucaoFormatada = (evolucaoRaw ?? []).map((e) => ({
    mes: e.mes,
    mesLabel: formatMes(e.mes ?? ""),
    faturamento: Number(e.faturamento),
    volume: Number(e.volume),
  }));

  const tituloEvolucao = produtoSelecionado
    ? `Evolução — ${produtoSelecionado.nome}`
    : "Evolução Consolidada — Todos os Produtos";

  return (
    <div className="space-y-6 fade-in">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Análise por Produto</h1>
        <p className="text-sm text-muted-foreground mt-1">Volume, faturamento, crescimento e penetração em clientes</p>
      </div>

      <FiltrosGlobais filtros={filtros} onChange={(f) => { setFiltros(f); setProdutoSelecionado(null); }} />

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Lista de Produtos */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Package className="w-4 h-4 text-primary" />
              Produtos ({produtosFiltrados.length})
            </CardTitle>
            <div className="relative mt-2">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <Input
                placeholder="Buscar produto..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="pl-8 h-8 text-sm"
              />
            </div>
          </CardHeader>
          <CardContent className="p-0 max-h-[600px] overflow-y-auto">
            {isLoading ? (
              <div className="p-6 text-center text-muted-foreground text-sm">Carregando...</div>
            ) : produtosFiltrados.length === 0 ? (
              <div className="p-6 text-center text-muted-foreground text-sm">Nenhum produto encontrado</div>
            ) : (
              <div className="divide-y divide-border">
                {produtosFiltrados.map((p, i) => {
                  const isSelected = produtoSelecionado?.codProduto === p.codProduto;
                  return (
                    <button
                      key={p.codProduto}
                      onClick={() => setProdutoSelecionado(isSelected ? null : { codProduto: p.codProduto, nome: p.nomeProduto ?? "" })}
                      className={`w-full text-left px-4 py-3 hover:bg-accent/50 transition-colors ${isSelected ? "bg-accent border-l-2 border-primary" : ""}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xs font-bold text-muted-foreground w-5 shrink-0">#{i + 1}</span>
                          <span className={`text-sm font-medium line-clamp-1 ${isSelected ? "text-primary" : "text-foreground"}`}>
                            {p.nomeProduto ?? "-"}
                          </span>
                        </div>
                        {isSelected && <X className="w-3.5 h-3.5 text-muted-foreground shrink-0 mt-0.5" />}
                      </div>
                      <div className="flex items-center gap-3 mt-1 ml-7">
                        <span className="text-xs text-muted-foreground">{p.grupoProduto ?? "-"}</span>
                        <span className="text-xs text-muted-foreground">·</span>
                        <span className="text-xs font-medium text-foreground">{formatCurrency(p.faturamento)}</span>
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 ml-7">
                        <span className="text-xs text-muted-foreground">{formatKg(p.volume)}</span>
                        <span className="text-xs text-muted-foreground">·</span>
                        <span className="text-xs text-muted-foreground">{formatNumber(p.clientes)} clientes</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Detalhes / Evolução */}
        <div className="lg:col-span-3 space-y-4">
          {/* KPIs do produto selecionado */}
          {produtoSelecionado && (() => {
            const p = produtos?.find((x) => x.codProduto === produtoSelecionado.codProduto);
            return (
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <h2 className="font-semibold text-foreground text-primary truncate">{produtoSelecionado.nome}</h2>
                      <div className="grid grid-cols-3 gap-4 mt-3">
                        <div>
                          <p className="text-xs text-muted-foreground">Faturamento</p>
                          <p className="font-semibold text-foreground">{formatCurrency(p?.faturamento)}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Volume</p>
                          <p className="font-semibold text-foreground">{formatKg(p?.volume)}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Clientes</p>
                          <p className="font-semibold text-foreground">{formatNumber(p?.clientes)}</p>
                        </div>
                      </div>
                    </div>
                    <button onClick={() => setProdutoSelecionado(null)} className="text-muted-foreground hover:text-foreground ml-3 shrink-0">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </CardContent>
              </Card>
            );
          })()}

          {/* Gráfico de evolução — sempre visível */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">
                {tituloEvolucao}
                <span className="text-[10px] text-muted-foreground font-normal ml-2">· clique para filtrar mês</span>
              </CardTitle>
              {!produtoSelecionado && (
                <p className="text-[10px] text-muted-foreground">Selecione um produto para ver a evolução individual</p>
              )}
            </CardHeader>
            <CardContent>
              {evolucaoFormatada.length === 0 ? (
                <div className="h-40 flex items-center justify-center text-muted-foreground text-sm">Carregando...</div>
              ) : (
                <ResponsiveContainer width="100%" height={180}>
                  <LineChart
                    data={evolucaoFormatada}
                    margin={{ top: 5, right: 10, left: 0, bottom: 5 }}
                    onClick={(chartData) => {
                      if (!chartData?.activePayload?.[0]) return;
                      const mesLabel = chartData.activeLabel;
                      const original = evolucaoFormatada.find((e) => e.mesLabel === mesLabel);
                      if (!original?.mes) return;
                      const [ano, m] = (original.mes as string).split("-");
                      setFiltros((f) => ({ ...f, dataInicio: `${ano}-${m}-01`, dataFim: `${ano}-${m}-31` }));
                    }}
                    style={{ cursor: "pointer" }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.22 0.008 265)" vertical={false} />
                    <XAxis dataKey="mesLabel" tick={{ fontSize: 10, fill: "oklch(0.52 0.012 265)" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "oklch(0.52 0.012 265)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
                    <Tooltip formatter={(v: any) => formatCurrency(v)} contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }} />
                    <Line type="monotone" dataKey="faturamento" name="Faturamento" stroke="oklch(0.65 0.20 145)" strokeWidth={2} dot={{ r: 3, fill: "oklch(0.65 0.20 145)" }} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Top 10 Produtos por Faturamento — sempre visível */}
      {(produtos ?? []).length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">
              Top 10 Produtos por Faturamento
              <span className="text-[10px] text-muted-foreground font-normal ml-2">· clique para selecionar produto</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart
                data={(produtos ?? []).slice(0, 10).map((p, i) => ({
                  nome: (p.nomeProduto ?? "-").substring(0, 22),
                  codProduto: p.codProduto,
                  nomeProduto: p.nomeProduto ?? "",
                  faturamento: Number(p.faturamento),
                  clientes: Number(p.clientes),
                  colorIndex: i,
                  isSelected: produtoSelecionado?.codProduto === p.codProduto,
                }))}
                layout="vertical"
                margin={{ top: 5, right: 80, left: 10, bottom: 5 }}
                onClick={(chartData) => {
                  if (!chartData?.activePayload?.[0]) return;
                  const payload = chartData.activePayload[0].payload as any;
                  if (!payload?.codProduto) return;
                  setProdutoSelecionado(
                    produtoSelecionado?.codProduto === payload.codProduto
                      ? null
                      : { codProduto: payload.codProduto, nome: payload.nomeProduto }
                  );
                }}
                style={{ cursor: "pointer" }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.22 0.008 265)" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 10, fill: "oklch(0.52 0.012 265)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
                <YAxis type="category" dataKey="nome" tick={{ fontSize: 10, fill: "oklch(0.70 0.012 265)" }} width={145} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v: any) => formatCurrency(v)} contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }} />
                <Bar dataKey="faturamento" name="Faturamento" radius={[0, 4, 4, 0]} maxBarSize={22}>
                  {(produtos ?? []).slice(0, 10).map((_, i) => (
                    <Cell key={i} fill={TOP10_COLORS[i % TOP10_COLORS.length]} />
                  ))}
                  <LabelList
                    dataKey="faturamento"
                    position="right"
                    style={{ fontSize: 10, fill: "oklch(0.70 0.012 265)", fontWeight: 500 }}
                    formatter={(v: number) => formatCurrency(v)}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
