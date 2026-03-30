import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import FiltrosGlobais, { Filtros } from "@/components/FiltrosGlobais";
import { formatCurrency, formatKg, formatNumber, formatMes, tipoReceitaLabel } from "@/lib/utils";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, PieChart, Pie, Cell,
} from "recharts";
import {
  TrendingUp, Users, Package, DollarSign, Scale,
  AlertTriangle, RotateCcw, ArrowUpRight, ArrowDownRight,
} from "lucide-react";

const CHART_COLORS = [
  "oklch(0.65 0.20 145)",
  "oklch(0.62 0.18 250)",
  "oklch(0.75 0.18 55)",
  "oklch(0.65 0.22 310)",
  "oklch(0.65 0.22 25)",
];

const KPI_CONFIG = [
  { key: "faturamentoTotal", label: "Faturamento Líquido", sub: "Bruto − Devoluções", icon: DollarSign, iconClass: "icon-green", fmt: (v: number) => formatCurrency(v) },
  { key: "volumeTotal",      label: "Volume Líquido",      sub: "Bruto − Devoluções", icon: Scale,       iconClass: "icon-blue",   fmt: (v: number) => formatKg(v) },
  { key: "precoMedio",       label: "Preço Médio / kg",    sub: undefined,            icon: TrendingUp,  iconClass: "icon-amber",  fmt: (v: number) => formatCurrency(v) },
  { key: "clientesAtivos",   label: "Clientes Ativos",     sub: undefined,            icon: Users,       iconClass: "icon-purple", fmt: (v: number) => formatNumber(v) },
  { key: "produtosVendidos", label: "Produtos Vendidos",   sub: undefined,            icon: Package,     iconClass: "icon-cyan",   fmt: (v: number) => formatNumber(v) },
];

function KpiCard({ label, sub, value, icon: Icon, iconClass, loading }: {
  label: string; sub?: string; value: string; icon: any; iconClass: string; loading: boolean;
}) {
  return (
    <Card className="card-hover border border-border bg-card">
      <CardContent className="p-4">
        {/* Row 1: label + icon */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest leading-tight">{label}</p>
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${iconClass}`}>
            <Icon className="w-3.5 h-3.5" />
          </div>
        </div>
        {/* Row 2: value */}
        <p className="text-base font-bold text-foreground tracking-tight leading-none break-all">{loading ? "—" : value}</p>
        {sub && <p className="text-[10px] text-muted-foreground mt-1.5">{sub}</p>}
      </CardContent>
    </Card>
  );
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded-xl px-4 py-3 shadow-2xl text-sm">
      <p className="text-muted-foreground mb-2 font-medium">{label}</p>
      {payload.map((p: any) => (
        <div key={p.name} className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full" style={{ background: p.color }} />
          <span className="text-muted-foreground">{p.name}:</span>
          <span className="font-semibold text-foreground">{formatCurrency(p.value)}</span>
        </div>
      ))}
    </div>
  );
};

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
    }));

  const hasData = (totalVendas ?? 0) > 0;
  const temDevolucao = (kpis?.faturamentoDevolucao ?? 0) > 0;

  return (
    <div className="space-y-6 fade-in">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">Dashboard Executivo</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Visão consolidada · <span className="text-[oklch(0.65_0.20_145)]">Datas por Previsão de Entrega (Embarque)</span>
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="w-1.5 h-1.5 rounded-full bg-[oklch(0.65_0.20_145)] inline-block animate-pulse" />
          Dados atualizados
        </div>
      </div>

      <FiltrosGlobais filtros={filtros} onChange={setFiltros} />

      {!hasData && (
        <Card className="border-dashed border-border">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <AlertTriangle className="w-10 h-10 text-amber-500 mb-3" />
            <h3 className="font-semibold text-foreground mb-1">Nenhum dado importado</h3>
            <p className="text-sm text-muted-foreground max-w-sm">
              Acesse <strong>Importar Dados</strong> no menu lateral para carregar a base nacional de vendas.
            </p>
          </CardContent>
        </Card>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        {KPI_CONFIG.map((cfg) => (
          <KpiCard
            key={cfg.key}
            label={cfg.label}
            sub={cfg.sub}
            value={cfg.fmt((kpis as any)?.[cfg.key] ?? 0)}
            icon={cfg.icon}
            iconClass={cfg.iconClass}
            loading={loadingKpis}
          />
        ))}
      </div>

      {/* Devoluções */}
      {temDevolucao && (
        <Card className="border border-[oklch(0.55_0.22_25_/_0.3)] bg-[oklch(0.55_0.22_25_/_0.06)]">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl icon-red flex items-center justify-center shrink-0">
                <RotateCcw className="w-4 h-4" />
              </div>
              <div className="flex-1">
                <p className="text-[11px] font-semibold text-[oklch(0.72_0.22_25)] uppercase tracking-widest">Devoluções no Período</p>
                <div className="flex flex-wrap gap-4 mt-0.5">
                  <span className="text-lg font-bold text-[oklch(0.72_0.22_25)]">
                    − {formatCurrency(kpis?.faturamentoDevolucao)}
                  </span>
                  <span className="text-sm text-[oklch(0.65_0.22_25)] self-end">
                    − {formatKg(kpis?.volumeDevolucao)}
                  </span>
                </div>
              </div>
              <p className="text-xs text-muted-foreground text-right hidden sm:block">
                Já subtraídas<br />do faturamento líquido
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Camadas de Receita */}
      {kpisTipo && kpisTipo.filter((k) => k.tipoReceita !== "DEVOLUCAO").length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {kpisTipo
            .filter((k) => k.tipoReceita !== "DEVOLUCAO")
            .map((k, i) => {
              const borderColors = ["border-l-[oklch(0.65_0.20_145)]", "border-l-[oklch(0.62_0.18_250)]", "border-l-[oklch(0.75_0.18_55)]"];
              return (
                <Card key={k.tipoReceita} className={`card-hover border border-border border-l-4 ${borderColors[i] ?? ""} bg-card`}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-3">
                      <Badge variant="secondary" className="text-xs font-semibold">{tipoReceitaLabel(k.tipoReceita ?? "")}</Badge>
                      <span className="text-xs text-muted-foreground">{formatNumber(k.clientes)} clientes</span>
                    </div>
                    <p className="stat-number text-foreground">{formatCurrency(k.faturamento)}</p>
                    <p className="text-xs text-muted-foreground mt-1.5">{formatKg(k.volume)} · {formatNumber(k.registros)} registros</p>
                  </CardContent>
                </Card>
              );
            })}
        </div>
      )}

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Evolução Mensal */}
        <Card className="lg:col-span-2 border border-border bg-card">
          <CardHeader className="pb-2 pt-5 px-5">
            <CardTitle className="text-sm font-semibold text-foreground">Evolução Mensal de Faturamento</CardTitle>
          </CardHeader>
          <CardContent className="px-3 pb-4">
            {loadingEvolucao ? (
              <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">Carregando...</div>
            ) : evolucaoFormatada.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">Sem dados no período</div>
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={evolucaoFormatada} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                  <defs>
                    {["gradVenda", "gradForecast", "gradProjeto"].map((id, i) => (
                      <linearGradient key={id} id={id} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={CHART_COLORS[i]} stopOpacity={0.25} />
                        <stop offset="95%" stopColor={CHART_COLORS[i]} stopOpacity={0} />
                      </linearGradient>
                    ))}
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.22 0.008 265)" />
                  <XAxis dataKey="mesLabel" tick={{ fontSize: 11, fill: "oklch(0.52 0.012 265)" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "oklch(0.52 0.012 265)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 12, color: "oklch(0.52 0.012 265)" }} />
                  <Area type="monotone" dataKey="vendaFirme" name="Venda Firme" stroke={CHART_COLORS[0]} fill="url(#gradVenda)" strokeWidth={2} dot={false} />
                  <Area type="monotone" dataKey="forecast" name="Forecast" stroke={CHART_COLORS[1]} fill="url(#gradForecast)" strokeWidth={2} dot={false} />
                  <Area type="monotone" dataKey="novoProjeto" name="Novo Projeto" stroke={CHART_COLORS[2]} fill="url(#gradProjeto)" strokeWidth={2} strokeDasharray="5 5" dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Distribuição por Tipo */}
        <Card className="border border-border bg-card">
          <CardHeader className="pb-2 pt-5 px-5">
            <CardTitle className="text-sm font-semibold text-foreground">Distribuição por Tipo</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            {pieData.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">Sem dados</div>
            ) : (
              <div>
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={52} outerRadius={80} paddingAngle={4} dataKey="value">
                      {pieData.map((_, i) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: any) => formatCurrency(v)} contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-2.5 mt-3">
                  {pieData.map((item, i) => (
                    <div key={item.name} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full shrink-0" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                        <span className="text-muted-foreground">{item.name}</span>
                      </div>
                      <span className="font-semibold text-foreground">{formatCurrency(item.value)}</span>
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
        <Card className="border border-border bg-card">
          <CardHeader className="pb-2 pt-5 px-5">
            <CardTitle className="text-sm font-semibold text-foreground">Evolução de Volume (kg)</CardTitle>
          </CardHeader>
          <CardContent className="px-3 pb-4">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={evolucaoFormatada} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.22 0.008 265)" />
                <XAxis dataKey="mesLabel" tick={{ fontSize: 11, fill: "oklch(0.52 0.012 265)" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "oklch(0.52 0.012 265)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${(v / 1000).toFixed(0)}t`} />
                <Tooltip formatter={(v: any) => formatKg(v)} contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }} />
                <Bar dataKey="volume" name="Volume (kg)" fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
