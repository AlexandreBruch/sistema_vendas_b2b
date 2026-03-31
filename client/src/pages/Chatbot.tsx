import { useState, useCallback, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { AIChatBox } from "@/components/AIChatBox";
import type { Message } from "@/components/AIChatBox";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Bot, Trash2, Sparkles, TrendingUp, Users, Package, BarChart2 } from "lucide-react";

// Gera ou recupera um sessionId estável por aba
function getSessionId(): string {
  const key = "chatbot_session_id";
  let id = sessionStorage.getItem(key);
  if (!id) {
    id = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    sessionStorage.setItem(key, id);
  }
  return id;
}

const SESSION_ID = getSessionId();

const SUGGESTED_PROMPTS = [
  "Quais são os top 5 vendedores por faturamento?",
  "Qual segmento tem maior representatividade?",
  "Como está a distribuição entre Venda Firme e Forecast?",
  "Quais produtos têm maior volume de vendas?",
  "Analise os riscos de queda no pipeline atual",
];

const CONTEXT_CHIPS = [
  { icon: <TrendingUp className="w-3 h-3" />, label: "Faturamento" },
  { icon: <Users className="w-3 h-3" />, label: "Vendedores" },
  { icon: <Package className="w-3 h-3" />, label: "Produtos" },
  { icon: <BarChart2 className="w-3 h-3" />, label: "Segmentos" },
];

export default function Chatbot() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [historyLoaded, setHistoryLoaded] = useState(false);

  // Carregar histórico ao montar
  const { data: history } = trpc.chatbot.history.useQuery(
    { sessionId: SESSION_ID },
    { enabled: true }
  );

  useEffect(() => {
    if (history && !historyLoaded) {
      const loaded: Message[] = history.map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      }));
      setMessages(loaded);
      setHistoryLoaded(true);
    }
  }, [history, historyLoaded]);

  const sendMutation = trpc.chatbot.send.useMutation({
    onSuccess: (data) => {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.content },
      ]);
      setIsLoading(false);
    },
    onError: (err) => {
      toast.error(`Erro ao enviar mensagem: ${err.message}`);
      setIsLoading(false);
      // Remove a mensagem do usuário que falhou
      setMessages((prev) => prev.slice(0, -1));
    },
  });

  const clearMutation = trpc.chatbot.clear.useMutation({
    onSuccess: () => {
      setMessages([]);
      setHistoryLoaded(false);
      toast.success("Conversa limpa com sucesso.");
    },
  });

  const handleSend = useCallback(
    (text: string) => {
      if (!text.trim() || isLoading) return;
      const userMsg: Message = { role: "user", content: text };
      setMessages((prev) => [...prev, userMsg]);
      setIsLoading(true);
      sendMutation.mutate({ sessionId: SESSION_ID, message: text });
    },
    [isLoading, sendMutation]
  );

  const handleClear = () => {
    clearMutation.mutate({ sessionId: SESSION_ID });
  };

  return (
    <div className="flex flex-col h-full p-6 max-w-4xl mx-auto gap-4">
      {/* Header */}
      <div className="flex items-center justify-between shrink-0">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[oklch(0.72_0.22_310_/_0.15)] flex items-center justify-center">
              <Bot className="w-4 h-4 text-[oklch(0.72_0.22_310)]" />
            </div>
            Assistente Comercial
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            IA com contexto dos dados comerciais em tempo real
          </p>
        </div>
        <div className="flex items-center gap-2">
          {messages.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClear}
              disabled={clearMutation.isPending}
              className="text-muted-foreground gap-1.5 text-xs"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Limpar conversa
            </Button>
          )}
        </div>
      </div>

      {/* Contexto disponível */}
      <div className="flex items-center gap-2 shrink-0">
        <span className="text-[11px] text-muted-foreground">Contexto:</span>
        {CONTEXT_CHIPS.map((c) => (
          <Badge
            key={c.label}
            variant="secondary"
            className="text-[10px] gap-1 py-0.5 px-2 font-normal"
          >
            {c.icon}
            {c.label}
          </Badge>
        ))}
        <Badge variant="secondary" className="text-[10px] gap-1 py-0.5 px-2 font-normal text-[oklch(0.65_0.20_145)]">
          <Sparkles className="w-3 h-3" />
          Dados atualizados
        </Badge>
      </div>

      {/* Chat */}
      <div className="flex-1 min-h-0">
        <AIChatBox
          messages={messages}
          onSendMessage={handleSend}
          isLoading={isLoading}
          placeholder="Pergunte sobre vendas, clientes, produtos ou peça análises..."
          height="100%"
          className="h-full"
          emptyStateMessage="Olá! Sou seu assistente comercial. Posso analisar dados de vendas, identificar oportunidades e responder perguntas sobre o pipeline. Como posso ajudar?"
          suggestedPrompts={messages.length === 0 ? SUGGESTED_PROMPTS : undefined}
        />
      </div>
    </div>
  );
}
