import { useState } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import FiltrosGlobais, { Filtros } from "@/components/FiltrosGlobais";
import { formatCurrency, formatKg, formatNumber, formatMes } from "@/lib/utils";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, Legend,
} from "recharts";
import { Users, TrendingUp, ChevronRight } from "lucide-react";

const COLORS = ["oklch(0.65 0.20 145)", "oklch(0.62 0.18 250)", "oklch(0.82 0.18 85)"];

export default function Vendedores() {
  const [, navigate] = useLocation();
  const [filtros, setFiltros] = useState<Filtros>({});
  const [vendedorSelecionado, setVendedorSelecionado] = useState<string | null>(null);

  const { data: performance, isLoading } = trpc.vendedores.performance.useQuery(filtros);
  const { data: evolucao } = trpc.vendedores.evolucao.useQuery(
    { nomeVendedor: vendedorSelecionado!, filtros },
    { enabled: !!vendedorSelecionado }
  );
  const { data: clientes } = trpc.vendedores.clientes.useQuery(
    { nomeVendedor: vendedorSelecionado! },
    { enabled: !!vendedorSelecionado }
  );

  const totalFaturamento = (performance ?? []).reduce((s, v) => s + Number(v.faturamento), 0);

  const evolucaoFormatada = (evolucao ?? []).map((e) => ({
    ...e,
    mesLabel: formatMes(e.mes ?? ""),
    faturamento: Number(e.faturamento),
    volume: Number(e.volume),
  }));

  return (
    <div className="space-y-6 fade-in">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Análise por Vendedor</h1>
        <p className="text-sm text-muted-foreground mt-1">Performance individual, carteira de clientes e evolução</p>
      </div>

      <FiltrosGlobais filtros={filtros} onChange={setFiltros} showTipoReceita={false} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Ranking de Vendedores */}
        <Card className="lg:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Users className="w-4 h-4 text-primary" />
              Ranking de Vendedores
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-6 text-center text-muted-foreground text-sm">Carregando...</div>
            ) : (performance ?? []).length === 0 ? (
              <div className="p-6 text-center text-muted-foreground text-sm">Sem dados disponíveis</div>
            ) : (
              <div className="divide-y divide-border">
                {(performance ?? []).map((v, i) => {
                  const pct = totalFaturamento > 0 ? (Number(v.faturamento) / totalFaturamento) * 100 : 0;
                  const isSelected = vendedorSelecionado === v.nomeVendedor;
                  return (
                    <button
                      key={v.nomeVendedor}
                      onClick={() => setVendedorSelecionado(isSelected ? null : v.nomeVendedor)}
                      className={`w-full text-left px-4 py-3 hover:bg-accent/50 transition-colors ${isSelected ? "bg-accent" : ""}`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xs font-bold text-muted-foreground w-4 shrink-0">#{i + 1}</span>
                          <span className="text-sm font-medium text-foreground truncate">
                            {v.nomeVendedor?.replace(/^\d+ - /, "") ?? "-"}
                          </span>
                        </div>
                        <ChevronRight className={`w-4 h-4 text-muted-foreground shrink-0 transition-transform ${isSelected ? "rotate-90" : ""}`} />
                      </div>
                      <div className="flex items-center gap-3 ml-6">
                        <span className="text-sm font-semibold text-foreground">{formatCurrency(v.faturamento)}</span>
                        <span className="text-xs text-muted-foreground">{formatNumber(v.clientes)} clientes</span>
                      </div>
                      <div className="ml-6 mt-1.5 h-1.5 bg-muted rounded-full overflow-hidden">
                        <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="flex items-center gap-3 ml-6 mt-1">
                        <span className="text-xs text-muted-foreground">{pct.toFixed(1)}% do total</span>
                        <span className="text-xs text-muted-foreground">{formatKg(v.volume)}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Detalhes do vendedor selecionado */}
        <div className="lg:col-span-2 space-y-4">
          {!vendedorSelecionado ? (
            <Card className="border-dashed h-full flex items-center justify-center">
              <CardContent className="text-center py-12">
                <TrendingUp className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-muted-foreground text-sm">Selecione um vendedor para ver o detalhamento</p>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Evolução do vendedor */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base font-semibold">
                    Evolução — {vendedorSelecionado.replace(/^\d+ - /, "")}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {evolucaoFormatada.length === 0 ? (
                    <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">Sem dados</div>
                  ) : (
                    <ResponsiveContainer width="100%" height={200}>
                      <LineChart data={evolucaoFormatada} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.22 0.008 265)" />
                        <XAxis dataKey="mesLabel" tick={{ fontSize: 11, fill: "oklch(0.52 0.012 265)" }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fontSize: 11, fill: "oklch(0.52 0.012 265)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
                        <Tooltip formatter={(v: any) => formatCurrency(v)} contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }} />
                        <Legend />
                        <Line type="monotone" dataKey="faturamento" name="Faturamento" stroke={COLORS[0]} strokeWidth={2} dot={{ r: 3 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>

              {/* Clientes do vendedor */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base font-semibold">Carteira de Clientes</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b bg-muted/30">
                          <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Cliente</th>
                          <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Segmento</th>
                          <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">Faturamento</th>
                          <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">Volume</th>
                          <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">Última Compra</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {(clientes ?? []).slice(0, 10).map((c) => (
                          <tr key={c.codParc} className="hover:bg-accent/30 transition-colors cursor-pointer" onClick={() => navigate(`/clientes?codParc=${c.codParc}`)}>
                            <td className="px-4 py-2.5 font-medium text-foreground max-w-[200px] truncate">{c.razaoSocial ?? "-"}</td>
                            <td className="px-4 py-2.5 text-muted-foreground text-xs">{c.perfilParceiro ?? "-"}</td>
                            <td className="px-4 py-2.5 text-right font-medium">{formatCurrency(c.faturamento)}</td>
                            <td className="px-4 py-2.5 text-right text-muted-foreground">{formatKg(c.volume)}</td>
                            <td className="px-4 py-2.5 text-right text-muted-foreground text-xs">
                              {c.ultimaCompra ? new Date(c.ultimaCompra).toLocaleDateString("pt-BR") : "-"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {(clientes ?? []).length === 0 && (
                      <div className="p-6 text-center text-muted-foreground text-sm">Sem clientes</div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>

      {/* Gráfico comparativo */}
      {(performance ?? []).length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Comparativo de Faturamento por Vendedor</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart
                data={(performance ?? []).map((v) => ({
                  nome: v.nomeVendedor?.replace(/^\d+ - /, "") ?? "-",
                  faturamento: Number(v.faturamento),
                  volume: Number(v.volume),
                  clientes: Number(v.clientes),
                }))}
                margin={{ top: 5, right: 10, left: 0, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.22 0.008 265)" />
                <XAxis dataKey="nome" tick={{ fontSize: 11, fill: "oklch(0.52 0.012 265)" }} angle={-20} textAnchor="end" axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "oklch(0.52 0.012 265)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(v: any, name) => name === "faturamento" ? formatCurrency(v) : formatKg(v)} contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }} />
                <Bar dataKey="faturamento" name="Faturamento" fill={COLORS[0]} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
