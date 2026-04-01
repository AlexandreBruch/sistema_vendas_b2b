import { useState, useEffect } from "react";
import { useSearch } from "wouter";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import FiltrosGlobais, { Filtros } from "@/components/FiltrosGlobais";
import { formatCurrency, formatKg, formatNumber, formatMes, getStatusCliente } from "@/lib/utils";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";
import { Search, ShoppingBag, X } from "lucide-react";

// Verde=Venda Firme, Amarelo=Forecast, Azul=Novo Projeto, Vermelho=Devoluções
const COLORS = ["oklch(0.65 0.20 145)", "oklch(0.82 0.18 85)", "oklch(0.62 0.18 250)", "oklch(0.65 0.22 25)"];

export default function Clientes() {
  const search = useSearch();
  const [filtros, setFiltros] = useState<Filtros>({ dataInicio: "2026-01-01", dataFim: "2026-12-31" });
  const [busca, setBusca] = useState("");
  const [clienteSelecionado, setClienteSelecionado] = useState<{ codParc: number; nome: string } | null>(null);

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

  const clientesFiltrados = (clientes ?? []).filter((c) =>
    !busca || (c.razaoSocial ?? "").toLowerCase().includes(busca.toLowerCase())
  );

  const historicoFormatado = (historico ?? []).map((h) => ({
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

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Lista de Clientes */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-primary" />
              Clientes ({clientesFiltrados.length})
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
          </CardHeader>
          <CardContent className="p-0 max-h-[600px] overflow-y-auto">
            {isLoading ? (
              <div className="p-6 text-center text-muted-foreground text-sm">Carregando...</div>
            ) : clientesFiltrados.length === 0 ? (
              <div className="p-6 text-center text-muted-foreground text-sm">Nenhum cliente encontrado</div>
            ) : (
              <div className="divide-y divide-border">
                {clientesFiltrados.map((c) => {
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
              </div>
            )}
          </CardContent>
        </Card>

        {/* Detalhes do cliente */}
        <div className="lg:col-span-3 space-y-4">
          {!clienteSelecionado ? (
            <Card className="border-dashed h-full flex items-center justify-center">
              <CardContent className="text-center py-16">
                <ShoppingBag className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-muted-foreground text-sm">Selecione um cliente para ver o detalhamento</p>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Header do cliente */}
              <Card>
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
                  <CardTitle className="text-sm font-semibold">Histórico de Compras</CardTitle>
                </CardHeader>
                <CardContent>
                  {historicoFormatado.length === 0 ? (
                    <div className="h-40 flex items-center justify-center text-muted-foreground text-sm">Sem histórico</div>
                  ) : (
                    <ResponsiveContainer width="100%" height={160}>
                      <BarChart data={historicoFormatado} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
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
            </>
          )}
        </div>
      </div>
    </div>
  );
}
