import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import FiltrosGlobais, { Filtros } from "@/components/FiltrosGlobais";
import { formatCurrency, formatKg, formatNumber, tipoReceitaLabel } from "@/lib/utils";
import { FunnelChart, Funnel, LabelList, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend } from "recharts";
import { GitFork, ArrowRight } from "lucide-react";

const COLORS = ["oklch(0.65 0.20 145)", "oklch(0.62 0.18 250)", "oklch(0.75 0.18 55)"];

export default function Pipeline() {
  const [filtros, setFiltros] = useState<Filtros>({});

  const { data: funil, isLoading } = trpc.pipeline.funil.useQuery(filtros);
  const { data: detalhado } = trpc.pipeline.detalhado.useQuery(filtros);

  const funilOrdenado = [
    funil?.find((f) => f.tipoReceita === "NOVO_PROJETO"),
    funil?.find((f) => f.tipoReceita === "FORECAST"),
    funil?.find((f) => f.tipoReceita === "VENDA_FIRME"),
  ].filter(Boolean);

  const totalProjetos = Number(funilOrdenado[0]?.faturamento ?? 0);
  const totalForecast = Number(funilOrdenado[1]?.faturamento ?? 0);
  const totalVendas = Number(funilOrdenado[2]?.faturamento ?? 0);

  const taxaConversaoPF = totalProjetos > 0 ? (totalForecast / totalProjetos) * 100 : 0;
  const taxaConversaoFV = totalForecast > 0 ? (totalVendas / totalForecast) * 100 : 0;
  const taxaConversaoTotal = totalProjetos > 0 ? (totalVendas / totalProjetos) * 100 : 0;

  // Agrupar detalhado por vendedor
  const vendedoresMap = new Map<string, { novoProjeto: number; forecast: number; vendaFirme: number }>();
  for (const d of (detalhado ?? [])) {
    const nome = (d.nomeVendedor ?? "Sem vendedor").replace(/^\d+ - /, "");
    const entry = vendedoresMap.get(nome) ?? { novoProjeto: 0, forecast: 0, vendaFirme: 0 };
    if (d.tipoReceita === "NOVO_PROJETO") entry.novoProjeto += Number(d.faturamento);
    if (d.tipoReceita === "FORECAST") entry.forecast += Number(d.faturamento);
    if (d.tipoReceita === "VENDA_FIRME") entry.vendaFirme += Number(d.faturamento);
    vendedoresMap.set(nome, entry);
  }
  const detalhadoFormatado = Array.from(vendedoresMap.entries()).map(([nome, v]) => ({ nome, ...v }));

  return (
    <div className="space-y-6 fade-in">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Pipeline Comercial</h1>
        <p className="text-sm text-muted-foreground mt-1">Conversão entre Projetos → Forecast → Vendas Firmes</p>
      </div>

      <FiltrosGlobais filtros={filtros} onChange={setFiltros} showTipoReceita={false} />

      {/* KPIs de Conversão */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-l-4 border-l-chart-3">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Novos Projetos</p>
            <p className="text-2xl font-bold text-foreground">{formatCurrency(totalProjetos)}</p>
            <p className="text-xs text-muted-foreground mt-1">
              {formatNumber(funilOrdenado[0]?.clientes)} clientes · {formatKg(funilOrdenado[0]?.volume)}
            </p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-chart-2">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Forecast</p>
            <p className="text-2xl font-bold text-foreground">{formatCurrency(totalForecast)}</p>
            <p className="text-xs text-muted-foreground mt-1">
              {formatNumber(funilOrdenado[1]?.clientes)} clientes · Conv. {taxaConversaoPF.toFixed(1)}%
            </p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-chart-1">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Vendas Firmes</p>
            <p className="text-2xl font-bold text-foreground">{formatCurrency(totalVendas)}</p>
            <p className="text-xs text-muted-foreground mt-1">
              {formatNumber(funilOrdenado[2]?.clientes)} clientes · Conv. {taxaConversaoFV.toFixed(1)}%
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Funil Visual */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <GitFork className="w-4 h-4 text-primary" />
              Funil de Conversão
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">Carregando...</div>
            ) : funilOrdenado.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">Sem dados</div>
            ) : (
              <div className="space-y-3 py-4">
                {funilOrdenado.map((f, i) => {
                  const pct = totalProjetos > 0 ? (Number(f?.faturamento) / totalProjetos) * 100 : 100;
                  const widths = [100, 70, 50];
                  return (
                    <div key={f?.tipoReceita} className="flex flex-col items-center">
                      <div
                        className="rounded-lg flex items-center justify-between px-4 py-3 transition-all"
                        style={{
                          width: `${widths[i]}%`,
                          background: COLORS[i],
                          color: "white",
                        }}
                      >
                        <span className="text-sm font-medium">{tipoReceitaLabel(f?.tipoReceita ?? "")}</span>
                        <span className="text-sm font-bold">{formatCurrency(f?.faturamento)}</span>
                      </div>
                      {i < funilOrdenado.length - 1 && (
                        <div className="flex items-center gap-2 my-1 text-xs text-muted-foreground">
                          <ArrowRight className="w-3 h-3" />
                          <span>
                            {i === 0 ? taxaConversaoPF.toFixed(1) : taxaConversaoFV.toFixed(1)}% de conversão
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
                <div className="text-center mt-4">
                  <Badge variant="secondary" className="text-xs">
                    Conversão total: {taxaConversaoTotal.toFixed(1)}%
                  </Badge>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Tabela do funil */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Resumo por Camada</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/30">
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Camada</th>
                  <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">Faturamento</th>
                  <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">Volume</th>
                  <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">Clientes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(funil ?? []).map((f, i) => (
                  <tr key={f.tipoReceita} className="hover:bg-accent/30">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                        <span className="font-medium text-foreground">{tipoReceitaLabel(f.tipoReceita ?? "")}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-medium">{formatCurrency(f.faturamento)}</td>
                    <td className="px-4 py-3 text-right text-muted-foreground">{formatKg(f.volume)}</td>
                    <td className="px-4 py-3 text-right text-muted-foreground">{formatNumber(f.clientes)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>

      {/* Pipeline por Vendedor */}
      {detalhadoFormatado.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Pipeline por Vendedor</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={detalhadoFormatado} margin={{ top: 5, right: 10, left: 0, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.22 0.008 265)" />
                <XAxis dataKey="nome" tick={{ fontSize: 11, fill: "oklch(0.52 0.012 265)" }} axisLine={false} tickLine={false} angle={-15} textAnchor="end" />
                <YAxis tick={{ fontSize: 11, fill: "oklch(0.52 0.012 265)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(v: any) => formatCurrency(v)} />
                <Legend />
                <Bar dataKey="novoProjeto" name="Novo Projeto" fill={COLORS[2]} stackId="a" />
                <Bar dataKey="forecast" name="Forecast" fill={COLORS[1]} stackId="a" />
                <Bar dataKey="vendaFirme" name="Venda Firme" fill={COLORS[0]} stackId="a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
