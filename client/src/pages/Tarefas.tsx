import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  Plus, CheckCircle2, Circle, Clock, XCircle, AlertTriangle,
  Pencil, Trash2, Filter, ChevronDown, Calendar, User, Flag,
  ListTodo, Loader2,
} from "lucide-react";

// ─── Tipos ────────────────────────────────────────────────────────────────────
type Status = "A_FAZER" | "EM_ANDAMENTO" | "CONCLUIDA" | "CANCELADA";
type Prioridade = "BAIXA" | "MEDIA" | "ALTA" | "URGENTE";

const STATUS_CONFIG: Record<Status, { label: string; color: string; icon: React.ReactNode; bg: string }> = {
  A_FAZER:      { label: "A Fazer",      color: "text-muted-foreground", bg: "bg-muted/50",                           icon: <Circle className="w-3.5 h-3.5" /> },
  EM_ANDAMENTO: { label: "Em Andamento", color: "text-[oklch(0.82_0.18_85)]", bg: "bg-[oklch(0.82_0.18_85_/_0.12)]", icon: <Clock className="w-3.5 h-3.5" /> },
  CONCLUIDA:    { label: "Concluída",    color: "text-[oklch(0.65_0.20_145)]", bg: "bg-[oklch(0.65_0.20_145_/_0.12)]",icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
  CANCELADA:    { label: "Cancelada",    color: "text-[oklch(0.65_0.22_25)]", bg: "bg-[oklch(0.65_0.22_25_/_0.12)]", icon: <XCircle className="w-3.5 h-3.5" /> },
};

const PRIORIDADE_CONFIG: Record<Prioridade, { label: string; color: string; dot: string }> = {
  BAIXA:   { label: "Baixa",   color: "text-muted-foreground",           dot: "bg-muted-foreground" },
  MEDIA:   { label: "Média",   color: "text-[oklch(0.62_0.18_250)]",     dot: "bg-[oklch(0.62_0.18_250)]" },
  ALTA:    { label: "Alta",    color: "text-[oklch(0.82_0.18_85)]",      dot: "bg-[oklch(0.82_0.18_85)]" },
  URGENTE: { label: "Urgente", color: "text-[oklch(0.72_0.22_25)]",      dot: "bg-[oklch(0.72_0.22_25)]" },
};

function StatusBadge({ status }: { status: Status }) {
  const cfg = STATUS_CONFIG[status];
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${cfg.color} ${cfg.bg}`}>
      {cfg.icon}
      {cfg.label}
    </span>
  );
}

function PrioridadeBadge({ prioridade }: { prioridade: Prioridade }) {
  const cfg = PRIORIDADE_CONFIG[prioridade];
  return (
    <span className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${cfg.color}`}>
      <span className={`w-2 h-2 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

function formatDate(d: Date | string | null | undefined) {
  if (!d) return null;
  const date = d instanceof Date ? d : new Date(d);
  if (isNaN(date.getTime())) return null;
  return date.toLocaleDateString("pt-BR");
}

function isPastDue(prazo: Date | string | null | undefined, status: Status) {
  if (!prazo || status === "CONCLUIDA" || status === "CANCELADA") return false;
  const date = prazo instanceof Date ? prazo : new Date(prazo);
  return date < new Date();
}

// ─── Formulário de Tarefa ─────────────────────────────────────────────────────
interface TaskFormData {
  titulo: string;
  descricao: string;
  status: Status;
  prioridade: Prioridade;
  responsavel: string;
  prazo: string;
}

const EMPTY_FORM: TaskFormData = {
  titulo: "",
  descricao: "",
  status: "A_FAZER",
  prioridade: "MEDIA",
  responsavel: "",
  prazo: "",
};

interface TaskDialogProps {
  open: boolean;
  onClose: () => void;
  initial?: Partial<TaskFormData> & { id?: number };
  onSaved: () => void;
}

function TaskDialog({ open, onClose, initial, onSaved }: TaskDialogProps) {
  
  const [form, setForm] = useState<TaskFormData>({ ...EMPTY_FORM, ...initial });
  const isEdit = !!initial?.id;

  const utils = trpc.useUtils();
  const createMutation = trpc.tasks.create.useMutation({
    onSuccess: () => {
      utils.tasks.list.invalidate();
      toast.success("Tarefa criada com sucesso!");
      onSaved();
    },
    onError: (e) => toast.error(`Erro ao criar tarefa: ${e.message}`),
  });
  const updateMutation = trpc.tasks.update.useMutation({
    onSuccess: () => {
      utils.tasks.list.invalidate();
      toast.success("Tarefa atualizada!");
      onSaved();
    },
    onError: (e) => toast.error(`Erro ao atualizar: ${e.message}`),
  });

  const isPending = createMutation.isPending || updateMutation.isPending;

  function handleSubmit() {
    if (!form.titulo.trim()) {
      toast.error("Título é obrigatório");
      return;
    }
    const payload = {
      titulo: form.titulo.trim(),
      descricao: form.descricao || undefined,
      status: form.status,
      prioridade: form.prioridade,
      responsavel: form.responsavel || undefined,
      prazo: form.prazo || undefined,
    };
    if (isEdit && initial?.id) {
      updateMutation.mutate({ id: initial.id, ...payload });
    } else {
      createMutation.mutate(payload);
    }
  }

  // Reset form when dialog opens
  function handleOpenChange(v: boolean) {
    if (v) setForm({ ...EMPTY_FORM, ...initial });
    else onClose();
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg bg-card border border-border">
        <DialogHeader>
          <DialogTitle className="text-base font-semibold">
            {isEdit ? "Editar Tarefa" : "Nova Tarefa"}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-1">
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Título *</Label>
            <Input
              placeholder="Descreva a tarefa..."
              value={form.titulo}
              onChange={(e) => setForm((f) => ({ ...f, titulo: e.target.value }))}
              className="text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Descrição</Label>
            <Textarea
              placeholder="Detalhes adicionais (opcional)..."
              value={form.descricao}
              onChange={(e) => setForm((f) => ({ ...f, descricao: e.target.value }))}
              className="text-sm resize-none"
              rows={3}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v as Status }))}>
                <SelectTrigger className="text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(STATUS_CONFIG) as Status[]).map((s) => (
                    <SelectItem key={s} value={s}>{STATUS_CONFIG[s].label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Prioridade</Label>
              <Select value={form.prioridade} onValueChange={(v) => setForm((f) => ({ ...f, prioridade: v as Prioridade }))}>
                <SelectTrigger className="text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(PRIORIDADE_CONFIG) as Prioridade[]).map((p) => (
                    <SelectItem key={p} value={p}>{PRIORIDADE_CONFIG[p].label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Responsável</Label>
              <Input
                placeholder="Nome do responsável"
                value={form.responsavel}
                onChange={(e) => setForm((f) => ({ ...f, responsavel: e.target.value }))}
                className="text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Prazo</Label>
              <Input
                type="date"
                value={form.prazo}
                onChange={(e) => setForm((f) => ({ ...f, prazo: e.target.value }))}
                className="text-sm"
              />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={isPending}>Cancelar</Button>
          <Button onClick={handleSubmit} disabled={isPending}>
            {isPending && <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />}
            {isEdit ? "Salvar" : "Criar Tarefa"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Página Principal ─────────────────────────────────────────────────────────
export default function Tarefas() {
  
  const [filterStatus, setFilterStatus] = useState<string>("TODAS");
  const [filterPrioridade, setFilterPrioridade] = useState<string>("TODAS");
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editTask, setEditTask] = useState<(Partial<TaskFormData> & { id?: number }) | undefined>();

  const { data: tasks = [], isLoading } = trpc.tasks.list.useQuery({});
  const utils = trpc.useUtils();

  const deleteMutation = trpc.tasks.delete.useMutation({
    onSuccess: () => {
      utils.tasks.list.invalidate();
      toast.success("Tarefa removida.");
    },
    onError: (e) => toast.error(`Erro ao remover: ${e.message}`),
  });

  const quickStatusMutation = trpc.tasks.update.useMutation({
    onSuccess: () => utils.tasks.list.invalidate(),
  });

  const filtered = useMemo(() => {
    return tasks.filter((t) => {
      if (filterStatus !== "TODAS" && t.status !== filterStatus) return false;
      if (filterPrioridade !== "TODAS" && t.prioridade !== filterPrioridade) return false;
      if (search && !t.titulo.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [tasks, filterStatus, filterPrioridade, search]);

  // Contadores por status
  const counts = useMemo(() => {
    const c: Record<string, number> = { TODAS: tasks.length };
    for (const t of tasks) c[t.status] = (c[t.status] ?? 0) + 1;
    return c;
  }, [tasks]);

  function handleEdit(t: typeof tasks[0]) {
    setEditTask({
      id: t.id,
      titulo: t.titulo,
      descricao: t.descricao ?? "",
      status: t.status as Status,
      prioridade: t.prioridade as Prioridade,
      responsavel: t.responsavel ?? "",
      prazo: t.prazo ? new Date(t.prazo).toISOString().split("T")[0] : "",
    });
    setDialogOpen(true);
  }

  function handleNew() {
    setEditTask(undefined);
    setDialogOpen(true);
  }

  function handleDialogClose() {
    setDialogOpen(false);
    setEditTask(undefined);
  }

  function cycleStatus(t: typeof tasks[0]) {
    const order: Status[] = ["A_FAZER", "EM_ANDAMENTO", "CONCLUIDA"];
    const idx = order.indexOf(t.status as Status);
    const next = order[(idx + 1) % order.length];
    quickStatusMutation.mutate({ id: t.id, status: next });
  }

  return (
    <div className="space-y-5 p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <ListTodo className="w-5 h-5 text-primary" />
            Gerenciador de Tarefas
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">Crie, acompanhe e gerencie as tarefas da equipe comercial</p>
        </div>
        <Button onClick={handleNew} size="sm" className="gap-1.5">
          <Plus className="w-4 h-4" />
          Nova Tarefa
        </Button>
      </div>

      {/* Status tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: "TODAS", label: "Todas" },
          { key: "A_FAZER", label: "A Fazer" },
          { key: "EM_ANDAMENTO", label: "Em Andamento" },
          { key: "CONCLUIDA", label: "Concluídas" },
          { key: "CANCELADA", label: "Canceladas" },
        ].map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setFilterStatus(key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              filterStatus === key
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-muted/80"
            }`}
          >
            {label}
            <span className={`ml-1.5 px-1.5 py-0.5 rounded-full text-[10px] ${
              filterStatus === key ? "bg-primary-foreground/20 text-primary-foreground" : "bg-background text-foreground"
            }`}>
              {counts[key] ?? 0}
            </span>
          </button>
        ))}
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap gap-2 items-center">
        <Input
          placeholder="Buscar tarefa..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-xs text-sm h-8"
        />
        <Select value={filterPrioridade} onValueChange={setFilterPrioridade}>
          <SelectTrigger className="w-36 h-8 text-xs">
            <Flag className="w-3 h-3 mr-1.5 text-muted-foreground" />
            <SelectValue placeholder="Prioridade" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="TODAS">Todas</SelectItem>
            {(Object.keys(PRIORIDADE_CONFIG) as Prioridade[]).map((p) => (
              <SelectItem key={p} value={p}>{PRIORIDADE_CONFIG[p].label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Lista de tarefas */}
      {isLoading ? (
        <div className="flex items-center justify-center py-16 text-muted-foreground text-sm gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          Carregando tarefas...
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-3">
          <ListTodo className="w-10 h-10 opacity-30" />
          <p className="text-sm">Nenhuma tarefa encontrada</p>
          {tasks.length === 0 && (
            <Button variant="outline" size="sm" onClick={handleNew} className="gap-1.5 mt-1">
              <Plus className="w-3.5 h-3.5" />
              Criar primeira tarefa
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((t) => {
            const pastDue = isPastDue(t.prazo, t.status as Status);
            return (
              <Card
                key={t.id}
                className={`border border-border bg-card transition-all hover:shadow-md ${
                  t.status === "CONCLUIDA" ? "opacity-70" : ""
                }`}
              >
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    {/* Status toggle button */}
                    <button
                      onClick={() => cycleStatus(t)}
                      className={`mt-0.5 shrink-0 transition-opacity hover:opacity-70 ${STATUS_CONFIG[t.status as Status]?.color ?? ""}`}
                      title="Clique para avançar o status"
                    >
                      {STATUS_CONFIG[t.status as Status]?.icon}
                    </button>

                    {/* Conteúdo */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className={`text-sm font-medium text-foreground leading-snug ${t.status === "CONCLUIDA" ? "line-through text-muted-foreground" : ""}`}>
                          {t.titulo}
                        </p>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-foreground"
                            onClick={() => handleEdit(t)}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-destructive"
                            onClick={() => deleteMutation.mutate({ id: t.id })}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>

                      {t.descricao && (
                        <p className="text-xs text-muted-foreground mt-1 leading-relaxed line-clamp-2">{t.descricao}</p>
                      )}

                      <div className="flex flex-wrap items-center gap-3 mt-2.5">
                        <StatusBadge status={t.status as Status} />
                        <PrioridadeBadge prioridade={t.prioridade as Prioridade} />

                        {t.responsavel && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                            <User className="w-3 h-3" />
                            {t.responsavel}
                          </span>
                        )}

                        {t.prazo && (
                          <span className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                            pastDue ? "text-[oklch(0.72_0.22_25)]" : "text-muted-foreground"
                          }`}>
                            {pastDue && <AlertTriangle className="w-3 h-3" />}
                            <Calendar className="w-3 h-3" />
                            {formatDate(t.prazo)}
                            {pastDue && " · Atrasada"}
                          </span>
                        )}

                        <span className="text-[10px] text-muted-foreground/60 ml-auto">
                          por {t.criadoPor ?? "—"} · {formatDate(t.createdAt)}
                        </span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Dialog de criação/edição */}
      <TaskDialog
        open={dialogOpen}
        onClose={handleDialogClose}
        initial={editTask}
        onSaved={handleDialogClose}
      />
    </div>
  );
}
