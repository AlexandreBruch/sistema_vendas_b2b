import { useState } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import FiltrosGlobais, { Filtros } from "@/components/FiltrosGlobais";
import { formatCurrency, formatKg, formatNumber, formatMes } from "@/lib/utils";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, Legend,
} from "recharts";
import { Users, TrendingUp, ChevronRight } from "lucide-react";

// Paleta do sistema: verde (Venda Firme), amarelo (Forecast), azul (Novo Projeto)
const COR_VENDA_FIRME  = "oklch(0.65 0.20 145)";
const COR_FORECAST     = "oklch(0.82 0.18 85)";
const COR_NOVO_PROJETO = "oklch(0.62 0.18 250)";
const COR_RECORRENTE   = "oklch(0.65 0.20 145)";
const COR_NOVO_PROJ_BAR = "oklch(0.62 0.18 250)";

const LEGEND = [
  { label: "Venda Firme",  color: COR_VENDA_FIRME  },
  { label: "Forecast",     color: COR_FORECAST     },
  { label: "Novo Projeto", color: COR_NOVO_PROJETO },
];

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

  // Totais Novo Projeto vs Recorrente (coluna Projeto)
  const totalNovoProjeto = (performance ?? []).reduce((s, v) => s + Number(v.fatNovoProjeto ?? 0), 0);
  const totalRecorrente  = (performance ?? []).reduce((s, v) => s + Number(v.fatRecorrente  ?? 0), 0);
  const totalProjetos    = totalNovoProjeto + totalRecorrente;
  const pctNovoProjeto   = totalProjetos > 0 ? (totalNovoProjeto / totalProjetos) * 100 : 0;
  const pctRecorrente    = totalProjetos > 0 ? (totalRecorrente  / totalProjetos) * 100 : 0;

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
        {/* Resultado Vendedores */}
        <Card className="lg:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Users className="w-4 h-4 text-primary" />
              Resultado Vendedores
            </CardTitle>
            {/* Legenda de cores */}
            <div className="flex items-center gap-3 mt-1">
              {LEGEND.map((l) => (
                <div key={l.label} className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: l.color }} />
                  <span className="text-[10px] text-muted-foreground">{l.label}</span>
                </div>
              ))}
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-6 text-center text-muted-foreground text-sm">Carregando...</div>
            ) : (performance ?? []).length === 0 ? (
              <div className="p-6 text-center text-muted-foreground text-sm">Sem dados disponíveis</div>
            ) : (
              <div className="divide-y divide-border">
                {(performance ?? []).map((v) => {
                  const fat       = Number(v.faturamento);
                  const vf        = Number(v.vendaFirme  ?? 0);
                  const fc        = Number(v.forecast    ?? 0);
                  const np        = Number(v.novoProjeto ?? 0);
                  const total     = vf + fc + np || 1;
                  const pctVF     = (vf / total) * 100;
                  const pctFC     = (fc / total) * 100;
                  const pctNP     = (np / total) * 100;
                  const pctTotal  = totalFaturamento > 0 ? (fat / totalFaturamento) * 100 : 0;
                  const isSelected = vendedorSelecionado === v.nomeVendedor;
                  return (
                    <button
                      key={v.nomeVendedor}
                      onClick={() => setVendedorSelecionado(isSelected ? null : v.nomeVendedor)}
                      className={`w-full text-left px-4 py-3 hover:bg-accent/50 transition-colors ${isSelected ? "bg-accent" : ""}`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-medium text-foreground truncate">
                          {v.nomeVendedor?.replace(/^\d+ - /, "") ?? "-"}
                        </span>
                        <ChevronRight className={`w-4 h-4 text-muted-foreground shrink-0 transition-transform ${isSelected ? "rotate-90" : ""}`} />
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-semibold text-foreground">{formatCurrency(fat)}</span>
                        <span className="text-xs text-muted-foreground">{formatNumber(v.clientes)} clientes</span>
                      </div>
                      {/* Barra segmentada por tipo de receita */}
                      <div className="mt-1.5 h-2 bg-muted rounded-full overflow-hidden flex">
                        <div className="h-full transition-all" style={{ width: `${pctVF}%`, background: COR_VENDA_FIRME }} />
                        <div className="h-full transition-all" style={{ width: `${pctFC}%`, background: COR_FORECAST }} />
                        <div className="h-full transition-all" style={{ width: `${pctNP}%`, background: COR_NOVO_PROJETO }} />
                      </div>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="text-xs text-muted-foreground">{pctTotal.toFixed(1)}% do total</span>
                        <span className="text-xs text-muted-foreground">{formatKg(v.volume)}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>

          {/* Bloco Novos Projetos vs Recorrentes */}
          {totalProjetos > 0 && (
            <div className="border-t border-border px-4 py-4 space-y-3">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Representatividade — Projeto</p>
              <div className="space-y-2">
                {/* Novo Projeto */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-sm" style={{ background: COR_NOVO_PROJ_BAR }} />
                      <span className="text-xs text-foreground">Novo Projeto</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-foreground">{pctNovoProjeto.toFixed(1)}%</span>
                      <span className="text-xs text-muted-foreground">{formatCurrency(totalNovoProjeto)}</span>
                    </div>
                  </div>
                  <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                    <div className="h-full rounded-full transition-all" style={{ width: `${pctNovoProjeto}%`, background: COR_NOVO_PROJ_BAR }} />
                  </div>
                </div>
                {/* Recorrente */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-sm" style={{ background: COR_RECORRENTE }} />
                      <span className="text-xs text-foreground">Recorrente</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-foreground">{pctRecorrente.toFixed(1)}%</span>
                      <span className="text-xs text-muted-foreground">{formatCurrency(totalRecorrente)}</span>
                    </div>
                  </div>
                  <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                    <div className="h-full rounded-full transition-all" style={{ width: `${pctRecorrente}%`, background: COR_RECORRENTE }} />
                  </div>
                </div>
              </div>
            </div>
          )}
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
                        <Line type="monotone" dataKey="faturamento" name="Faturamento" stroke={COR_VENDA_FIRME} strokeWidth={2} dot={{ r: 3 }} />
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
                  "Venda Firme": Number(v.vendaFirme  ?? 0),
                  "Forecast":    Number(v.forecast    ?? 0),
                  "Novo Projeto": Number(v.novoProjeto ?? 0),
                }))}
                margin={{ top: 5, right: 10, left: 0, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.22 0.008 265)" />
                <XAxis dataKey="nome" tick={{ fontSize: 11, fill: "oklch(0.52 0.012 265)" }} angle={-20} textAnchor="end" axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "oklch(0.52 0.012 265)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(v: any) => formatCurrency(v)} contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }} />
                <Legend />
                <Bar dataKey="Venda Firme"  stackId="a" fill={COR_VENDA_FIRME}  radius={[0, 0, 0, 0]} />
                <Bar dataKey="Forecast"     stackId="a" fill={COR_FORECAST}     radius={[0, 0, 0, 0]} />
                <Bar dataKey="Novo Projeto" stackId="a" fill={COR_NOVO_PROJETO} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
