import { useState } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import FiltrosGlobais, { Filtros } from "@/components/FiltrosGlobais";
import { formatCurrency, formatKg, formatNumber, formatMes } from "@/lib/utils";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, Legend, LabelList,
} from "recharts";
import { Users, TrendingUp, ChevronRight, X } from "lucide-react";

// Paleta do sistema
const COR_VENDA_FIRME   = "oklch(0.65 0.20 145)";
const COR_FORECAST      = "oklch(0.82 0.18 85)";
const COR_NOVO_PROJETO  = "oklch(0.62 0.18 250)";
const COR_RECORRENTE    = "oklch(0.65 0.20 145)";
const COR_NOVO_PROJ_BAR = "oklch(0.62 0.18 250)";

// Cores sutis para o bloco de projeto (menos saturadas)
const COR_PROJ_NOVO_SUTIL = "oklch(0.55 0.12 250)";   // azul acinzentado
const COR_PROJ_REC_SUTIL  = "oklch(0.52 0.10 145)";   // verde acinzentado
const COR_PROJ_OUTRO      = "oklch(0.50 0.06 265)";   // cinza neutro

const PROJ_COR_MAP: Record<string, string> = {
  "Novo Projeto": COR_PROJ_NOVO_SUTIL,
  "Recorrente":   COR_PROJ_REC_SUTIL,
};

const LEGEND = [
  { label: "Venda Firme",  color: COR_VENDA_FIRME  },
  { label: "Forecast",     color: COR_FORECAST     },
  { label: "Novo Projeto", color: COR_NOVO_PROJETO },
];

export default function Vendedores() {
  const [, navigate] = useLocation();
  const [filtros, setFiltros] = useState<Filtros>({ dataInicio: "2026-01-01", dataFim: "2026-12-31" });
  const [vendedorSelecionado, setVendedorSelecionado] = useState<string | null>(null);
  const [projetoFiltro, setProjetoFiltro] = useState<string | null>(null);
  const [hoveredVendedor, setHoveredVendedor] = useState<string | null>(null);

  // Filtros combinados (globais + projeto selecionado)
  const filtrosCombinados: Filtros = projetoFiltro ? { ...filtros, projeto: projetoFiltro } : filtros;

  // Lista de vendedores (sempre carregada) — usa filtros combinados quando projeto selecionado
  const { data: performance, isLoading } = trpc.vendedores.performance.useQuery(filtrosCombinados);

  // Dados de representatividade por projeto — filtrado pelo vendedor selecionado quando houver
  const { data: projetosData } = trpc.vendedores.projetos.useQuery({
    filtros,
    nomeVendedor: vendedorSelecionado ?? undefined,
  });

  // Evolução: por vendedor quando selecionado, consolidada quando não
  const { data: evolucaoVendedor } = trpc.vendedores.evolucao.useQuery(
    { nomeVendedor: vendedorSelecionado!, filtros: filtrosCombinados },
    { enabled: !!vendedorSelecionado }
  );
  const { data: evolucaoConsolidada } = trpc.vendedores.evolucaoConsolidada.useQuery(filtrosCombinados, {
    enabled: !vendedorSelecionado,
  });
  const evolucaoRaw = vendedorSelecionado ? evolucaoVendedor : evolucaoConsolidada;

  // Clientes: por vendedor quando selecionado, consolidados quando não
  const { data: clientesVendedor } = trpc.vendedores.clientes.useQuery(
    { nomeVendedor: vendedorSelecionado!, filtros: projetoFiltro ? { ...filtros, projeto: projetoFiltro } : filtros },
    { enabled: !!vendedorSelecionado }
  );
  const { data: clientesConsolidados } = trpc.vendedores.clientesConsolidados.useQuery(filtrosCombinados, {
    enabled: !vendedorSelecionado,
  });
  const clientesRaw = vendedorSelecionado ? clientesVendedor : clientesConsolidados;

  const totalFaturamento = (performance ?? []).reduce((s, v) => s + Number(v.faturamento), 0);

  // Totais por tipo de receita para os cards
  // Se há vendedor selecionado, usa os dados desse vendedor; caso contrário, soma todos
  const vendedorData = vendedorSelecionado
    ? (performance ?? []).find((v) => v.nomeVendedor === vendedorSelecionado)
    : null;
  const totalVendaFirme   = vendedorData ? Number(vendedorData.vendaFirme  ?? 0) : (performance ?? []).reduce((s, v) => s + Number(v.vendaFirme  ?? 0), 0);
  const totalForecast     = vendedorData ? Number(vendedorData.forecast    ?? 0) : (performance ?? []).reduce((s, v) => s + Number(v.forecast    ?? 0), 0);
  const totalNovoProjeto2 = vendedorData ? Number(vendedorData.novoProjeto ?? 0) : (performance ?? []).reduce((s, v) => s + Number(v.novoProjeto ?? 0), 0);
  // Base de cálculo do % — faturamento do vendedor ou total geral
  const baseFaturamento   = vendedorData ? Number(vendedorData.faturamento ?? 0) : totalFaturamento;

  // Totais Novo Projeto vs Recorrente
  const totalNovoProjeto = (performance ?? []).reduce((s, v) => s + Number(v.fatNovoProjeto ?? 0), 0);
  const totalRecorrente  = (performance ?? []).reduce((s, v) => s + Number(v.fatRecorrente  ?? 0), 0);
  const totalProjetos    = totalNovoProjeto + totalRecorrente;
  const pctNovoProjeto   = totalProjetos > 0 ? (totalNovoProjeto / totalProjetos) * 100 : 0;
  const pctRecorrente    = totalProjetos > 0 ? (totalRecorrente  / totalProjetos) * 100 : 0;

  const evolucaoFormatada = (evolucaoRaw ?? []).map((e) => ({
    ...e,
    mesLabel: formatMes(e.mes ?? ""),
    faturamento: Number(e.faturamento),
    volume: Number(e.volume),
  }));

  const tituloEvolucao = vendedorSelecionado
    ? `Evolução — ${vendedorSelecionado.replace(/^\d+ - /, "")}`
    : "Evolução Consolidada — Todos os Vendedores";

  const tituloCarteira = vendedorSelecionado
    ? `Carteira de Clientes — ${vendedorSelecionado.replace(/^\d+ - /, "")}`
    : "Top Clientes — Todos os Vendedores";

  return (
    <div className="space-y-6 fade-in">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Análise por Vendedor</h1>
        <p className="text-sm text-muted-foreground mt-1">Performance individual, carteira de clientes e evolução</p>
      </div>

      <FiltrosGlobais filtros={filtros} onChange={(f) => { setFiltros(f); setProjetoFiltro(null); }} showTipoReceita={false} />

      {/* Cards de resumo por tipo de receita */}
      {!isLoading && (performance ?? []).length > 0 && (
        <div className="grid grid-cols-3 gap-4">
          {/* Venda Firme */}
          <div className={`rounded-xl border bg-card p-4 flex items-center gap-3 transition-all duration-300 ${vendedorSelecionado ? "border-green-500/50 ring-1 ring-green-500/25 bg-green-500/5" : "border-border"}`}>
            <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0" style={{ background: `${COR_VENDA_FIRME}22` }}>
              <span className="w-3 h-3 rounded-sm" style={{ background: COR_VENDA_FIRME }} />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide truncate" style={{ color: COR_VENDA_FIRME }}>
                Venda Firme{vendedorSelecionado ? ` — ${vendedorSelecionado.replace(/^\d+ - /, "")}` : ""}
              </p>
              <p className="text-base font-bold text-foreground truncate">{formatCurrency(totalVendaFirme)}</p>
              <p className="text-[11px] text-muted-foreground">
                {baseFaturamento > 0 ? ((totalVendaFirme / baseFaturamento) * 100).toFixed(1) : "0.0"}% do {vendedorSelecionado ? "vendedor" : "total"}
              </p>
            </div>
          </div>
          {/* Forecast */}
          <div className={`rounded-xl border bg-card p-4 flex items-center gap-3 transition-all duration-300 ${vendedorSelecionado ? "border-yellow-500/50 ring-1 ring-yellow-500/25 bg-yellow-500/5" : "border-border"}`}>
            <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0" style={{ background: `${COR_FORECAST}22` }}>
              <span className="w-3 h-3 rounded-sm" style={{ background: COR_FORECAST }} />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide truncate" style={{ color: COR_FORECAST }}>
                Forecast{vendedorSelecionado ? ` — ${vendedorSelecionado.replace(/^\d+ - /, "")}` : ""}
              </p>
              <p className="text-base font-bold text-foreground truncate">{formatCurrency(totalForecast)}</p>
              <p className="text-[11px] text-muted-foreground">
                {baseFaturamento > 0 ? ((totalForecast / baseFaturamento) * 100).toFixed(1) : "0.0"}% do {vendedorSelecionado ? "vendedor" : "total"}
              </p>
            </div>
          </div>
          {/* Novo Projeto */}
          <div className={`rounded-xl border bg-card p-4 flex items-center gap-3 transition-all duration-300 ${vendedorSelecionado ? "border-blue-500/50 ring-1 ring-blue-500/25 bg-blue-500/5" : "border-border"}`}>
            <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0" style={{ background: `${COR_NOVO_PROJETO}22` }}>
              <span className="w-3 h-3 rounded-sm" style={{ background: COR_NOVO_PROJETO }} />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide truncate" style={{ color: COR_NOVO_PROJETO }}>
                Novo Projeto{vendedorSelecionado ? ` — ${vendedorSelecionado.replace(/^\d+ - /, "")}` : ""}
              </p>
              <p className="text-base font-bold text-foreground truncate">{formatCurrency(totalNovoProjeto2)}</p>
              <p className="text-[11px] text-muted-foreground">
                {baseFaturamento > 0 ? ((totalNovoProjeto2 / baseFaturamento) * 100).toFixed(1) : "0.0"}% do {vendedorSelecionado ? "vendedor" : "total"}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Badge de filtro de projeto ativo */}
      {projetoFiltro && (
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Filtrando por projeto:</span>
          <button
            onClick={() => setProjetoFiltro(null)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border border-border bg-muted/60 hover:bg-muted transition-colors"
            style={{ color: PROJ_COR_MAP[projetoFiltro] ?? COR_PROJ_OUTRO }}
          >
            {projetoFiltro}
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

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
                  const fat      = Number(v.faturamento);
                  const vf       = Number(v.vendaFirme  ?? 0);
                  const fc       = Number(v.forecast    ?? 0);
                  const np       = Number(v.novoProjeto ?? 0);
                  const total    = vf + fc + np || 1;
                  const pctVF    = (vf / total) * 100;
                  const pctFC    = (fc / total) * 100;
                  const pctNP    = (np / total) * 100;
                  const pctTotal = totalFaturamento > 0 ? (fat / totalFaturamento) * 100 : 0;
                  const isSelected = vendedorSelecionado === v.nomeVendedor;
                  return (
                    <div
                      key={v.nomeVendedor}
                      className="relative"
                      onMouseEnter={() => setHoveredVendedor(v.nomeVendedor ?? null)}
                      onMouseLeave={() => setHoveredVendedor(null)}
                    >
                      <button
                        onClick={() => setVendedorSelecionado(isSelected ? null : v.nomeVendedor)}
                        className={`w-full text-left px-4 py-3 hover:bg-accent/50 transition-colors ${isSelected ? "bg-accent border-l-2 border-primary" : ""}`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className={`text-sm font-medium truncate ${isSelected ? "text-primary" : "text-foreground"}`}>
                            {v.nomeVendedor?.replace(/^\d+ - /, "") ?? "-"}
                          </span>
                          {isSelected ? (
                            <X className="w-4 h-4 text-muted-foreground shrink-0" />
                          ) : (
                            <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                          )}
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
                      {/* Tooltip detalhado ao hover */}
                      {hoveredVendedor === v.nomeVendedor && (
                        <div className="absolute left-full top-0 ml-2 z-50 w-56 rounded-xl border border-border bg-popover shadow-xl p-3 pointer-events-none">
                          <p className="text-xs font-semibold text-foreground mb-2 truncate">
                            {v.nomeVendedor?.replace(/^\d+ - /, "")}
                          </p>
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-sm shrink-0" style={{ background: COR_VENDA_FIRME }} />
                                <span className="text-[11px] text-muted-foreground">Venda Firme</span>
                              </div>
                              <div className="text-right">
                                <span className="text-[11px] font-semibold text-foreground">{formatCurrency(vf)}</span>
                                <span className="text-[10px] text-muted-foreground ml-1">({pctVF.toFixed(0)}%)</span>
                              </div>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-sm shrink-0" style={{ background: COR_FORECAST }} />
                                <span className="text-[11px] text-muted-foreground">Forecast</span>
                              </div>
                              <div className="text-right">
                                <span className="text-[11px] font-semibold text-foreground">{formatCurrency(fc)}</span>
                                <span className="text-[10px] text-muted-foreground ml-1">({pctFC.toFixed(0)}%)</span>
                              </div>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-sm shrink-0" style={{ background: COR_NOVO_PROJETO }} />
                                <span className="text-[11px] text-muted-foreground">Novo Projeto</span>
                              </div>
                              <div className="text-right">
                                <span className="text-[11px] font-semibold text-foreground">{formatCurrency(np)}</span>
                                <span className="text-[10px] text-muted-foreground ml-1">({pctNP.toFixed(0)}%)</span>
                              </div>
                            </div>
                            <div className="border-t border-border pt-1.5 mt-1 flex justify-between">
                              <span className="text-[11px] text-muted-foreground">Total</span>
                              <span className="text-[11px] font-bold text-foreground">{formatCurrency(fat)}</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>

          {/* Bloco Representatividade por Projeto — interativo */}
          {projetosData && projetosData.length > 0 && (() => {
            const totalProjFat = projetosData.reduce((s, p) => s + Number(p.faturamento), 0);
            return (
              <div className="border-t border-border px-4 py-4 space-y-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Representatividade — Projeto</p>
                <p className="text-[10px] text-muted-foreground">Clique em uma barra para filtrar toda a tela</p>
                <div className="space-y-2">
                  {projetosData.map((p) => {
                    const fat   = Number(p.faturamento);
                    const pct   = totalProjFat > 0 ? (fat / totalProjFat) * 100 : 0;
                    const label = p.projeto ?? "Sem projeto";
                    const cor   = PROJ_COR_MAP[label] ?? COR_PROJ_OUTRO;
                    const ativo = projetoFiltro === label;
                    return (
                      <button
                        key={label}
                        onClick={() => setProjetoFiltro(ativo ? null : label)}
                        className={`w-full text-left rounded-md px-2 py-1.5 transition-colors ${
                          ativo ? "bg-muted/70 ring-1 ring-border" : "hover:bg-muted/40"
                        }`}
                      >
                        <div className="flex justify-between items-center mb-1">
                          <div className="flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-sm" style={{ background: cor }} />
                            <span className={`text-xs ${ativo ? "font-semibold" : ""}`} style={{ color: ativo ? cor : undefined }}>
                              {label}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-semibold" style={{ color: cor }}>{pct.toFixed(1)}%</span>
                            <span className="text-[11px] text-muted-foreground">{formatCurrency(fat)}</span>
                          </div>
                        </div>
                        <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{ width: `${pct}%`, background: cor, opacity: ativo ? 1 : 0.65 }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </Card>

        {/* Painel direito — sempre com dados */}
        <div className="lg:col-span-2 space-y-4">
          {/* Banner de contexto quando nenhum vendedor selecionado */}
          {!vendedorSelecionado && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/40 border border-border text-xs text-muted-foreground">
              <TrendingUp className="w-3.5 h-3.5 shrink-0" />
              Exibindo dados consolidados de todos os vendedores. Clique em um vendedor para filtrar.
            </div>
          )}

          {/* Evolução */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold">
                {tituloEvolucao}
                <span className="text-[10px] text-muted-foreground font-normal ml-2">· clique para filtrar mês</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {evolucaoFormatada.length === 0 ? (
                <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">Sem dados</div>
              ) : (
                <ResponsiveContainer width="100%" height={200}>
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

          {/* Carteira de Clientes */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold">{tituloCarteira}</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/30">
                      <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Cliente</th>
                      <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Segmento</th>
                      <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Estado</th>
                      {!vendedorSelecionado && (
                        <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Vendedor</th>
                      )}
                      <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">Faturamento</th>
                      <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">Volume</th>
                      <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">Última Compra</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {(clientesRaw ?? []).slice(0, 15).map((c) => (
                      <tr
                        key={`${c.codParc}-${(c as any).nomeVendedor ?? ""}`}
                        className="hover:bg-accent/30 transition-colors cursor-pointer"
                        onClick={() => navigate(`/clientes?codParc=${c.codParc}`)}
                      >
                        <td className="px-4 py-2.5 font-medium text-foreground max-w-[180px] truncate">{c.razaoSocial ?? "-"}</td>
                        <td className="px-4 py-2.5 text-muted-foreground text-xs">{c.perfilParceiro ?? "-"}</td>
                        <td className="px-4 py-2.5 text-muted-foreground text-xs font-semibold">{(c as any).uf ?? "-"}</td>
                        {!vendedorSelecionado && (
                          <td className="px-4 py-2.5 text-muted-foreground text-xs max-w-[130px] truncate">
                            {((c as any).nomeVendedor ?? "-").replace(/^\d+ - /, "")}
                          </td>
                        )}
                        <td className="px-4 py-2.5 text-right font-medium">{formatCurrency(c.faturamento)}</td>
                        <td className="px-4 py-2.5 text-right text-muted-foreground">{formatKg(c.volume)}</td>
                        <td className="px-4 py-2.5 text-right text-muted-foreground text-xs">
                          {c.ultimaCompra ? new Date(c.ultimaCompra).toLocaleDateString("pt-BR") : "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {(clientesRaw ?? []).length === 0 && (
                  <div className="p-6 text-center text-muted-foreground text-sm">Sem clientes</div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Gráfico comparativo empilhado */}
      {(performance ?? []).length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">
              Comparativo de Faturamento por Vendedor
              <span className="text-[10px] text-muted-foreground font-normal ml-2">· clique para selecionar vendedor</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart
                data={(performance ?? []).map((v) => ({
                  nome: v.nomeVendedor?.replace(/^\d+ - /, "") ?? "-",
                  nomeCompleto: v.nomeVendedor ?? "",
                  "Venda Firme":  Number(v.vendaFirme  ?? 0),
                  "Forecast":     Number(v.forecast    ?? 0),
                  "Novo Projeto": Number(v.novoProjeto ?? 0),
                  _selected: vendedorSelecionado === v.nomeVendedor,
                }))}
                margin={{ top: 5, right: 10, left: 0, bottom: 20 }}
                onClick={(chartData) => {
                  if (!chartData?.activePayload?.[0]) return;
                  const nomeCompleto = (chartData.activePayload[0].payload as any).nomeCompleto;
                  if (!nomeCompleto) return;
                  setVendedorSelecionado(vendedorSelecionado === nomeCompleto ? null : nomeCompleto);
                }}
                style={{ cursor: "pointer" }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.22 0.008 265)" />
                <XAxis dataKey="nome" tick={{ fontSize: 11, fill: "oklch(0.52 0.012 265)" }} angle={-20} textAnchor="end" axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "oklch(0.52 0.012 265)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `R$${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(v: any) => formatCurrency(v)} contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-border)", borderRadius: 12 }} />
                <Legend />
                <Bar dataKey="Venda Firme"  stackId="a" fill={COR_VENDA_FIRME}  radius={[0, 0, 0, 0]} maxBarSize={32} />
                <Bar dataKey="Forecast"     stackId="a" fill={COR_FORECAST}     radius={[0, 0, 0, 0]} maxBarSize={32} />
                <Bar dataKey="Novo Projeto" stackId="a" fill={COR_NOVO_PROJETO} radius={[4, 4, 0, 0]} maxBarSize={32}>
                  <LabelList
                    valueAccessor={(entry: any) => (entry["Venda Firme"] ?? 0) + (entry["Forecast"] ?? 0) + (entry["Novo Projeto"] ?? 0)}
                    position="top"
                    style={{ fontSize: 9, fill: "oklch(0.70 0.012 265)", fontWeight: 500 }}
                    formatter={(v: number) => v > 0 ? `R$${(v / 1000).toFixed(0)}k` : ""}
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
