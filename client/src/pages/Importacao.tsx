import { useRef, useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatNumber } from "@/lib/utils";
import { Upload, FileSpreadsheet, CheckCircle, XCircle, Clock, AlertTriangle } from "lucide-react";
import { toast } from "sonner";

const STATUS_CONFIG: Record<string, { label: string; icon: any; color: string }> = {
  processando: { label: "Processando", icon: Clock, color: "text-amber-600 bg-amber-50" },
  concluido: { label: "Concluído", icon: CheckCircle, color: "text-green-600 bg-green-50" },
  erro: { label: "Erro", icon: XCircle, color: "text-red-600 bg-red-50" },
};

export default function Importacao() {
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const utils = trpc.useUtils();
  const { data: uploads, isLoading } = trpc.uploads.lista.useQuery();

  const processarMutation = trpc.uploads.processar.useMutation({
    onSuccess: (data) => {
      toast.success(`Importação concluída! ${data.importados} registros importados.`);
      utils.uploads.lista.invalidate();
      utils.dashboard.kpis.invalidate();
      utils.dashboard.evolucaoMensal.invalidate();
      utils.dashboard.kpisPorTipo.invalidate();
      utils.dashboard.totalVendas.invalidate();
      setUploading(false);
    },
    onError: (err) => {
      toast.error(`Erro na importação: ${err.message}`);
      utils.uploads.lista.invalidate();
      setUploading(false);
    },
  });

  const processarArquivo = async (file: File) => {
    if (!file.name.match(/\.(xlsx|xls)$/i)) {
      toast.error("Apenas arquivos Excel (.xlsx ou .xls) são aceitos.");
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      toast.error("Arquivo muito grande. Máximo 20MB.");
      return;
    }

    setUploading(true);
    toast.info(`Processando "${file.name}"...`);

    const reader = new FileReader();
    reader.onload = async (e) => {
      const base64 = (e.target?.result as string).split(",")[1];
      processarMutation.mutate({ base64, nomeArquivo: file.name });
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) processarArquivo(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processarArquivo(file);
    e.target.value = "";
  };

  return (
    <div className="space-y-6 fade-in">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Importar Dados</h1>
        <p className="text-sm text-muted-foreground mt-1">Carregue a Base Nacional em Excel para atualizar o sistema</p>
      </div>

      {/* Área de Upload */}
      <Card>
        <CardContent className="p-6">
          <div
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => !uploading && inputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all ${
              isDragging ? "border-primary bg-primary/5" : "border-border hover:border-primary/50 hover:bg-accent/30"
            } ${uploading ? "opacity-60 cursor-not-allowed" : ""}`}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={handleFileChange}
              className="hidden"
              disabled={uploading}
            />
            <div className="flex flex-col items-center gap-3">
              {uploading ? (
                <>
                  <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center">
                    <FileSpreadsheet className="w-7 h-7 text-primary animate-pulse" />
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">Processando arquivo...</p>
                    <p className="text-sm text-muted-foreground mt-1">Aguarde enquanto os dados são importados</p>
                  </div>
                </>
              ) : (
                <>
                  <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center">
                    <Upload className="w-7 h-7 text-primary" />
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">Arraste o arquivo Excel aqui</p>
                    <p className="text-sm text-muted-foreground mt-1">ou clique para selecionar</p>
                  </div>
                  <Button variant="outline" size="sm" className="mt-2">
                    <FileSpreadsheet className="w-4 h-4 mr-2" />
                    Selecionar arquivo
                  </Button>
                </>
              )}
            </div>
          </div>

          <div className="mt-4 p-4 bg-muted/50 rounded-lg">
            <p className="text-xs font-medium text-foreground mb-2 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
              Instruções de importação
            </p>
            <ul className="text-xs text-muted-foreground space-y-1">
              <li>• O arquivo deve ser a planilha Excel com a aba <strong>Base Nacional</strong></li>
              <li>• Colunas obrigatórias: TIPMOV, TOP, Cód. Parc, Cód. Produto, Nro. Único</li>
              <li>• O sistema classifica automaticamente por tipo de receita (Venda Firme, Forecast, Novo Projeto)</li>
              <li>• Registros duplicados (mesmo Nro. Único) serão atualizados automaticamente</li>
              <li>• Formatos aceitos: .xlsx e .xls (máximo 20MB)</li>
            </ul>
          </div>
        </CardContent>
      </Card>

      {/* Histórico de Uploads */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold">Histórico de Importações</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 text-center text-muted-foreground text-sm">Carregando...</div>
          ) : (uploads ?? []).length === 0 ? (
            <div className="p-8 text-center">
              <FileSpreadsheet className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
              <p className="text-muted-foreground text-sm">Nenhuma importação realizada ainda</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {(uploads ?? []).map((u) => {
                const config = STATUS_CONFIG[u.status ?? "processando"] ?? STATUS_CONFIG.processando;
                const Icon = config.icon;
                return (
                  <div key={u.id} className="flex items-center justify-between px-4 py-3 hover:bg-accent/30 transition-colors">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center shrink-0">
                        <FileSpreadsheet className="w-4 h-4 text-muted-foreground" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{u.nomeArquivo}</p>
                        <p className="text-xs text-muted-foreground">
                          {u.createdAt ? new Date(u.createdAt).toLocaleString("pt-BR") : "-"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      {u.totalRegistros && (
                        <div className="text-right hidden sm:block">
                          <p className="text-xs font-medium text-foreground">
                            {formatNumber(u.registrosImportados)} importados
                          </p>
                          <p className="text-xs text-muted-foreground">
                            de {formatNumber(u.totalRegistros)} · {formatNumber(u.registrosErro)} erros
                          </p>
                        </div>
                      )}
                      <Badge className={`text-xs border-0 ${config.color} flex items-center gap-1`}>
                        <Icon className="w-3 h-3" />
                        {config.label}
                      </Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
