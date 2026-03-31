import { useState, useEffect } from "react";
import { useSearch } from "wouter";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import FiltrosGlobais, { Filtros } from "@/components/FiltrosGlobais";
import { formatCurrency, formatKg, formatNumber, formatMes } from "@/lib/utils";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from "recharts";
import { Package, Search, X } from "lucide-react";

const COLORS = ["hsl(var(--chart-1))", "hsl(var(--chart-2))"];

export default function Produtos() {
  const search = useSearch();
  const [filtros, setFiltros] = useState<Filtros>({});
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
  const { data: evolucao } = trpc.produtos.evolucao.useQuery(
    { codProduto: produtoSelecionado?.codProduto ?? 0, filtros },
    { enabled: !!produtoSelecionado }
  );

  const produtosFiltrados = (produtos ?? []).filter((p) =>
    !busca || (p.nomeProduto ?? "").toLowerCase().includes(busca.toLowerCase())
  );

  const evolucaoFormatada = (evolucao ?? []).map((e) => ({
    mesLabel: formatMes(e.mes ?? ""),
    faturamento: Number(e.faturamento),
    volume: Number(e.volume),
  }));

  return (
    <div className="space-y-6 fade-in">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Análise por Produto</h1>
        <p className="text-sm text-muted-foreground mt-1">Volume, faturamento, crescimento e penetração em clientes</p>
      </div>

      <FiltrosGlobais filtros={filtros} onChange={setFiltros} />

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
                      className={`w-full text-left px-4 py-3 hover:bg-accent/50 transition-colors ${isSelected ? "bg-accent" : ""}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xs font-bold text-muted-foreground w-5 shrink-0">#{i + 1}</span>
                          <span className="text-sm font-medium text-foreground line-clamp-1">{p.nomeProduto ?? "-"}</span>
                        </div>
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

        {/* Detalhes do produto */}
        <div className="lg:col-span-3 space-y-4">
          {!produtoSelecionado ? (
            <Card className="border-dashed h-full flex items-center justify-center">
              <CardContent className="text-center py-16">
                <Package className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-muted-foreground text-sm">Selecione um produto para ver o detalhamento</p>
              </CardContent>
            </Card>
          ) : (
            <>
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <h2 className="font-semibold text-foreground">{produtoSelecionado.nome}</h2>
                      {(() => {
                        const p = produtos?.find((x) => x.codProduto === produtoSelecionado.codProduto);
                        return (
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
                        );
                      })()}
                    </div>
                    <button onClick={() => setProdutoSelecionado(null)} className="text-muted-foreground hover:text-foreground">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold">Evolução Mensal</CardTitle>
                </CardHeader>
                <CardContent>
                  {evolucaoFormatada.length === 0 ? (
                    <div className="h-40 flex items-center justify-center text-muted-foreground text-sm">Sem dados</div>
                  ) : (
                    <ResponsiveContainer width="100%" height={180}>
                      <LineChart data={evolucaoFormatada} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.22 0.008 265)" />
                        <XAxis dataKey="mesLabel" tick={{ fontSize: 10 }} />
                        <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
                        <Tooltip formatter={(v: any) => formatCurrency(v)} />
                        <Line type="monotone" dataKey="faturamento" name="Faturamento" stroke={COLORS[0]} strokeWidth={2} dot={{ r: 3 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>

      {/* Top 10 Produtos por Faturamento */}
      {(produtos ?? []).length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Top 10 Produtos por Faturamento</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart
                data={(produtos ?? []).slice(0, 10).map((p) => ({
                  nome: (p.nomeProduto ?? "-").substring(0, 20),
                  faturamento: Number(p.faturamento),
                  clientes: Number(p.clientes),
                }))}
                layout="vertical"
                margin={{ top: 5, right: 60, left: 10, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.22 0.008 265)" />
                <XAxis type="number" tick={{ fontSize: 10 }} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
                <YAxis type="category" dataKey="nome" tick={{ fontSize: 10 }} width={130} />
                <Tooltip formatter={(v: any) => formatCurrency(v)} />
                <Bar dataKey="faturamento" name="Faturamento" fill={COLORS[0]} radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
