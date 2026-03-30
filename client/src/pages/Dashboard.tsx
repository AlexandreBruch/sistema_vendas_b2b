import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import FiltrosGlobais, { Filtros } from "@/components/FiltrosGlobais";
import { formatCurrency, formatKg, formatNumber, formatMes, tipoReceitaLabel } from "@/lib/utils";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, PieChart, Pie, Cell,
} from "recharts";
import { TrendingUp, Users, Package, DollarSign, Scale, AlertTriangle, ArrowUpRight, ArrowDownRight, RotateCcw } from "lucide-react";

const COLORS = ["hsl(var(--chart-1))", "hsl(var(--chart-2))", "hsl(var(--chart-3))", "hsl(var(--chart-4))", "hsl(var(--chart-5))"];

function KpiCard({
  title, value, subtitle, icon: Icon, trend, iconBg = "bg-primary/10", iconColor = "text-primary",
}: {
  title: string; value: string; subtitle?: string; icon: any; trend?: number;
  iconBg?: string; iconColor?: string;
}) {
  return (
    <Card className="relative overflow-hidden">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide mb-1 leading-tight">{title}</p>
            <p className="text-lg font-bold text-foreground leading-tight break-all">{value}</p>
            {subtitle && <p className="text-[11px] text-muted-foreground mt-1 leading-tight">{subtitle}</p>}
          </div>
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}>
            <Icon className={`w-4 h-4 ${iconColor}`} />
          </div>
        </div>
        {trend !== undefined && (
          <div className={`flex items-center gap-1 mt-2 text-xs font-medium ${trend >= 0 ? "text-green-600" : "text-red-600"}`}>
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
  }));

  const pieData = (kpisTipo ?? [])
    .filter((k) => k.tipoReceita !== "DEVOLUCAO")
    .map((k) => ({
      name: tipoReceitaLabel(k.tipoReceita ?? ""),
      value: Number(k.faturamento),
      clientes: Number(k.clientes),
    }));

  const hasData = (totalVendas ?? 0) > 0;
  const temDevolucao = (kpis?.faturamentoDevolucao ?? 0) > 0;

  return (
    <div className="space-y-6 fade-in">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Dashboard Executivo</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Visão consolidada de receita, volume e performance comercial
          <span className="ml-2 text-xs text-primary font-medium">· Datas por Previsão de Entrega (Embarque)</span>
        </p>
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

      {/* KPIs principais */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <KpiCard
          title="Faturamento Líquido"
          value={loadingKpis ? "..." : formatCurrency(kpis?.faturamentoTotal)}
          subtitle="Bruto − Devoluções"
          icon={DollarSign}
        />
        <KpiCard
          title="Volume Líquido"
          value={loadingKpis ? "..." : formatKg(kpis?.volumeTotal)}
          subtitle="Bruto − Devoluções"
          icon={Scale}
        />
        <KpiCard
          title="Preço Médio/kg"
          value={loadingKpis ? "..." : formatCurrency(kpis?.precoMedio)}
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

      {/* Card de devoluções separado */}
      {temDevolucao && (
        <Card className="border border-red-200 bg-red-50/40 dark:bg-red-950/20 dark:border-red-900">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-red-100 dark:bg-red-900/40">
                <RotateCcw className="w-4 h-4 text-red-600 dark:text-red-400" />
              </div>
              <div className="flex-1">
                <p className="text-[11px] font-semibold text-red-700 dark:text-red-400 uppercase tracking-wide">Devoluções no Período</p>
                <div className="flex flex-wrap gap-4 mt-0.5">
                  <span className="text-base font-bold text-red-700 dark:text-red-300">
                    − {formatCurrency(kpis?.faturamentoDevolucao)}
                  </span>
                  <span className="text-sm text-red-600 dark:text-red-400 self-end">
                    − {formatKg(kpis?.volumeDevolucao)}
                  </span>
                </div>
              </div>
              <p className="text-xs text-red-500 dark:text-red-500 text-right hidden sm:block">
                Já subtraídas<br />do faturamento líquido
              </p>
            </div>
          </CardContent>
        </Card>
      )}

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
