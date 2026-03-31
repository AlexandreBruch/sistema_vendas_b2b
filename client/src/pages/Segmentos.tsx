import { useState, useEffect } from "react";
import { useSearch } from "wouter";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import FiltrosGlobais, { Filtros } from "@/components/FiltrosGlobais";
import { formatCurrency, formatKg, formatNumber, formatMes } from "@/lib/utils";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  RadarChart, PolarGrid, PolarAngleAxis, Radar, LineChart, Line, Legend,
} from "recharts";
import { Tag, TrendingUp, TrendingDown } from "lucide-react";

const COLORS = ["oklch(0.65 0.20 145)", "oklch(0.62 0.18 250)", "oklch(0.75 0.18 55)", "oklch(0.65 0.22 310)", "oklch(0.65 0.22 25)"];

export default function Segmentos() {
  const search = useSearch();
  const [filtros, setFiltros] = useState<Filtros>({});
  const [segmentoSelecionado, setSegmentoSelecionado] = useState<string | null>(null);

  const { data: segmentos, isLoading } = trpc.segmentos.performance.useQuery(filtros);

  // Abrir segmento via URL param ?segmento=...
  useEffect(() => {
    const params = new URLSearchParams(search);
    const seg = params.get("segmento");
    if (seg) setSegmentoSelecionado(decodeURIComponent(seg));
  }, [search]);
  const { data: evolucao } = trpc.segmentos.evolucao.useQuery(
    { segmento: segmentoSelecionado! },
    { enabled: !!segmentoSelecionado }
  );

  const totalFaturamento = (segmentos ?? []).reduce((s, seg) => s + Number(seg.faturamento), 0);

  const evolucaoFormatada = (evolucao ?? []).map((e) => ({
    mesLabel: formatMes(e.mes ?? ""),
    faturamento: Number(e.faturamento),
    volume: Number(e.volume),
  }));

  const radarData = (segmentos ?? []).slice(0, 6).map((s) => ({
    segmento: (s.segmento ?? "-").substring(0, 15),
    faturamento: Number(s.faturamento),
    clientes: Number(s.clientes),
    produtos: Number(s.produtos),
  }));

  return (
    <div className="space-y-6 fade-in">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Análise por Segmento</h1>
        <p className="text-sm text-muted-foreground mt-1">Identificação de segmentos em expansão ou retração</p>
      </div>

      <FiltrosGlobais filtros={filtros} onChange={setFiltros} showTipoReceita={false} />

      {/* Cards de Segmentos */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {isLoading ? (
          <div className="col-span-3 text-center text-muted-foreground text-sm py-8">Carregando...</div>
        ) : (segmentos ?? []).length === 0 ? (
          <div className="col-span-3 text-center text-muted-foreground text-sm py-8">Sem dados disponíveis</div>
        ) : (
          (segmentos ?? []).map((s, i) => {
            const pct = totalFaturamento > 0 ? (Number(s.faturamento) / totalFaturamento) * 100 : 0;
            const isSelected = segmentoSelecionado === s.segmento;
            return (
              <button
                key={s.segmento}
                onClick={() => setSegmentoSelecionado(isSelected ? null : s.segmento)}
                className={`text-left rounded-xl border p-4 hover:shadow-md transition-all ${isSelected ? "border-primary bg-primary/5 shadow-md" : "bg-card hover:border-primary/40"}`}
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full shrink-0" style={{ background: COLORS[i % COLORS.length] }} />
                    <span className="font-medium text-sm text-foreground line-clamp-1">{s.segmento ?? "-"}</span>
                  </div>
                  <Badge variant="secondary" className="text-xs">{pct.toFixed(1)}%</Badge>
                </div>
                <p className="text-xl font-bold text-foreground">{formatCurrency(s.faturamento)}</p>
                <div className="flex items-center gap-3 mt-2">
                  <span className="text-xs text-muted-foreground">{formatKg(s.volume)}</span>
                  <span className="text-xs text-muted-foreground">·</span>
                  <span className="text-xs text-muted-foreground">{formatNumber(s.clientes)} clientes</span>
                  <span className="text-xs text-muted-foreground">·</span>
                  <span className="text-xs text-muted-foreground">{formatNumber(s.produtos)} produtos</span>
                </div>
                <div className="mt-2 h-1.5 bg-muted rounded-full overflow-hidden">
                  <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: COLORS[i % COLORS.length] }} />
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Evolução do segmento selecionado */}
      {segmentoSelecionado && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">
              Evolução — {segmentoSelecionado}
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
                  <Tooltip formatter={(v: any) => formatCurrency(v)} />
                  <Legend />
                  <Line type="monotone" dataKey="faturamento" name="Faturamento" stroke={COLORS[0]} strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      )}

      {/* Gráfico comparativo */}
      {(segmentos ?? []).length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold">Faturamento por Segmento</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart
                  data={(segmentos ?? []).map((s, i) => ({
                    nome: (s.segmento ?? "-").substring(0, 18),
                    faturamento: Number(s.faturamento),
                    fill: COLORS[i % COLORS.length],
                  }))}
                  layout="vertical"
                  margin={{ top: 5, right: 60, left: 10, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.22 0.008 265)" />
                  <XAxis type="number" tick={{ fontSize: 10 }} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
                  <YAxis type="category" dataKey="nome" tick={{ fontSize: 10 }} width={120} />
                  <Tooltip formatter={(v: any) => formatCurrency(v)} />
                  <Bar dataKey="faturamento" name="Faturamento" radius={[0, 4, 4, 0]}>
                    {(segmentos ?? []).map((_, i) => (
                      <rect key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold">Clientes por Segmento</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart
                  data={(segmentos ?? []).map((s) => ({
                    nome: (s.segmento ?? "-").substring(0, 18),
                    clientes: Number(s.clientes),
                    produtos: Number(s.produtos),
                  }))}
                  layout="vertical"
                  margin={{ top: 5, right: 60, left: 10, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.22 0.008 265)" />
                  <XAxis type="number" tick={{ fontSize: 10 }} />
                  <YAxis type="category" dataKey="nome" tick={{ fontSize: 10 }} width={120} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="clientes" name="Clientes" fill={COLORS[1]} radius={[0, 4, 4, 0]} />
                  <Bar dataKey="produtos" name="Produtos" fill={COLORS[2]} radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
