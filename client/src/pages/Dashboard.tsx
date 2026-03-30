import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import FiltrosGlobais, { Filtros } from "@/components/FiltrosGlobais";
import { formatCurrency, formatKg, formatNumber, formatMes, tipoReceitaLabel } from "@/lib/utils";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, PieChart, Pie, Cell,
} from "recharts";
import { TrendingUp, Users, Package, DollarSign, Scale, AlertTriangle, ArrowUpRight, ArrowDownRight } from "lucide-react";

const COLORS = ["hsl(var(--chart-1))", "hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(var(--chart-4))", "hsl(var(--chart-5))"];

function KpiCard({
  title, value, subtitle, icon: Icon, trend, color = "primary",
}: {
  title: string; value: string; subtitle?: string; icon: any; trend?: number; color?: string;
}) {
  return (
    <Card className="relative overflow-hidden">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">{title}</p>
            <p className="text-2xl font-bold text-foreground truncate">{value}</p>
            {subtitle && <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>}
          </div>
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-primary/10`}>
            <Icon className="w-5 h-5 text-primary" />
          </div>
        </div>
        {trend !== undefined && (
          <div className={`flex items-center gap-1 mt-3 text-xs font-medium ${trend >= 0 ? "text-green-600" : "text-red-600"}`}>
            {trend >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
            {Math.abs(trend).toFixed(1)}% vs período anterior
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const [filtros, setFiltros] = useState<Filtros>({});

  const { data: kpis, isLoading: loadingKpis } = trpc.dashboard.kpis.useQuery(filtros);
  const { data: evolucao, isLoading: loadingEvolucao } = trpc.dashboard.evolucaoMensal.useQuery(filtros);
  const { data: kpisTipo } = trpc.dashboard.kpisPorTipo.useQuery(filtros);
  const { data: totalVendas } = trpc.dashboard.totalVendas.useQuery();

  const evolucaoFormatada = (evolucao ?? []).map((e) => ({
    ...e,
    mesLabel: formatMes(e.mes ?? ""),
    faturamento: Number(e.faturamento),
    volume: Number(e.volume),
    vendaFirme: Number(e.vendaFirme),
    forecast: Number(e.forecast),
    novoProjeto: Number(e.novoProjeto),
    devolucoes: Number(e.devolucoes),
  }));

  const pieData = (kpisTipo ?? [])
    .filter((k) => k.tipoReceita !== "DEVOLUCAO")
    .map((k) => ({
      name: tipoReceitaLabel(k.tipoReceita ?? ""),
      value: Number(k.faturamento),
      clientes: Number(k.clientes),
    }));

  const hasData = (totalVendas ?? 0) > 0;

  return (
    <div className="space-y-6 fade-in">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Dashboard Executivo</h1>
        <p className="text-sm text-muted-foreground mt-1">Visão consolidada de receita, volume e performance comercial</p>
      </div>

      <FiltrosGlobais filtros={filtros} onChange={setFiltros} />

      {!hasData && (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <AlertTriangle className="w-10 h-10 text-amber-500 mb-3" />
            <h3 className="font-semibold text-foreground mb-1">Nenhum dado importado</h3>
            <p className="text-sm text-muted-foreground max-w-sm">
              Acesse <strong>Importar Dados</strong> no menu lateral para carregar a base nacional de vendas.
            </p>
          </CardContent>
        </Card>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <KpiCard
          title="Faturamento Total"
          value={loadingKpis ? "..." : formatCurrency(kpis?.faturamentoTotal)}
          subtitle={kpis?.faturamentoDevolucao ? `Dev: ${formatCurrency(kpis.faturamentoDevolucao)}` : undefined}
          icon={DollarSign}
        />
        <KpiCard
          title="Volume Total"
          value={loadingKpis ? "..." : formatKg(kpis?.volumeTotal)}
          subtitle={kpis?.volumeDevolucao ? `Dev: ${formatKg(kpis.volumeDevolucao)}` : undefined}
          icon={Scale}
        />
        <KpiCard
          title="Preço Médio"
          value={loadingKpis ? "..." : `${formatCurrency(kpis?.precoMedio)}/kg`}
          icon={TrendingUp}
        />
        <KpiCard
          title="Clientes Ativos"
          value={loadingKpis ? "..." : formatNumber(kpis?.clientesAtivos)}
          icon={Users}
        />
        <KpiCard
          title="Produtos Vendidos"
          value={loadingKpis ? "..." : formatNumber(kpis?.produtosVendidos)}
          icon={Package}
        />
      </div>

      {/* Camadas de Receita */}
      {kpisTipo && kpisTipo.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {kpisTipo
            .filter((k) => k.tipoReceita !== "DEVOLUCAO")
            .map((k, i) => (
              <Card key={k.tipoReceita} className={`border-l-4 ${i === 0 ? "border-l-chart-1" : i === 1 ? "border-l-chart-2" : "border-l-chart-3"}`}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <Badge variant="secondary" className="text-xs">{tipoReceitaLabel(k.tipoReceita ?? "")}</Badge>
                    <span className="text-xs text-muted-foreground">{formatNumber(k.clientes)} clientes</span>
                  </div>
                  <p className="text-xl font-bold text-foreground">{formatCurrency(k.faturamento)}</p>
                  <p className="text-xs text-muted-foreground mt-1">{formatKg(k.volume)} · {formatNumber(k.registros)} registros</p>
                </CardContent>
              </Card>
            ))}
        </div>
      )}

      {/* Gráficos */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Evolução Mensal */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Evolução Mensal de Faturamento</CardTitle>
          </CardHeader>
          <CardContent>
            {loadingEvolucao ? (
              <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">Carregando...</div>
            ) : evolucaoFormatada.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">Sem dados no período</div>
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={evolucaoFormatada} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                  <defs>
                    <linearGradient id="gradVenda" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={COLORS[0]} stopOpacity={0.3} />
                      <stop offset="95%" stopColor={COLORS[0]} stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gradForecast" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={COLORS[1]} stopOpacity={0.3} />
                      <stop offset="95%" stopColor={COLORS[1]} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="mesLabel" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
                  <Tooltip formatter={(v: any) => formatCurrency(v)} labelFormatter={(l) => `Mês: ${l}`} />
                  <Legend />
                  <Area type="monotone" dataKey="vendaFirme" name="Venda Firme" stroke={COLORS[0]} fill="url(#gradVenda)" strokeWidth={2} />
                  <Area type="monotone" dataKey="forecast" name="Forecast" stroke={COLORS[1]} fill="url(#gradForecast)" strokeWidth={2} />
                  <Area type="monotone" dataKey="novoProjeto" name="Novo Projeto" stroke={COLORS[2]} fill="none" strokeWidth={2} strokeDasharray="5 5" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Distribuição por Tipo */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Distribuição por Tipo</CardTitle>
          </CardHeader>
          <CardContent>
            {pieData.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">Sem dados</div>
            ) : (
              <div>
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value">
                      {pieData.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: any) => formatCurrency(v)} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-2 mt-2">
                  {pieData.map((item, i) => (
                    <div key={item.name} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: COLORS[i % COLORS.length] }} />
                        <span className="text-muted-foreground">{item.name}</span>
                      </div>
                      <span className="font-medium text-foreground">{formatCurrency(item.value)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Volume mensal */}
      {evolucaoFormatada.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Evolução de Volume (kg)</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={evolucaoFormatada} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="mesLabel" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${(v / 1000).toFixed(0)}t`} />
                <Tooltip formatter={(v: any) => formatKg(v)} />
                <Bar dataKey="volume" name="Volume (kg)" fill={COLORS[0]} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
