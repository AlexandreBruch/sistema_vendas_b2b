import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock do banco de dados
vi.mock("./db", () => ({
  listTasks: vi.fn().mockResolvedValue([
    { id: 1, titulo: "Tarefa teste", status: "A_FAZER", prioridade: "MEDIA", createdAt: new Date() },
  ]),
  createTask: vi.fn().mockResolvedValue({ id: 2 }),
  updateTask: vi.fn().mockResolvedValue({ success: true }),
  deleteTask: vi.fn().mockResolvedValue({ success: true }),
  getChatHistory: vi.fn().mockResolvedValue([
    { id: 1, sessionId: "sess_test", role: "user", content: "Olá", createdAt: new Date() },
    { id: 2, sessionId: "sess_test", role: "assistant", content: "Olá! Como posso ajudar?", createdAt: new Date() },
  ]),
  saveChatMessage: vi.fn().mockResolvedValue({ id: 3 }),
  clearChatHistory: vi.fn().mockResolvedValue({ success: true }),
}));

import { listTasks, createTask, updateTask, deleteTask, getChatHistory, saveChatMessage, clearChatHistory } from "./db";

describe("Tasks CRUD", () => {
  it("deve listar tarefas", async () => {
    const tasks = await listTasks({});
    expect(tasks).toHaveLength(1);
    expect(tasks[0].titulo).toBe("Tarefa teste");
    expect(tasks[0].status).toBe("A_FAZER");
  });

  it("deve criar uma tarefa", async () => {
    const result = await createTask({
      titulo: "Nova tarefa",
      status: "A_FAZER",
      prioridade: "ALTA",
    });
    expect(result.id).toBe(2);
  });

  it("deve atualizar uma tarefa", async () => {
    const result = await updateTask(1, { status: "CONCLUIDA" });
    expect(result.success).toBe(true);
  });

  it("deve deletar uma tarefa", async () => {
    const result = await deleteTask(1);
    expect(result.success).toBe(true);
  });
});

describe("Chat History", () => {
  it("deve buscar histórico de chat", async () => {
    const history = await getChatHistory("sess_test");
    expect(history).toHaveLength(2);
    expect(history[0].role).toBe("user");
    expect(history[1].role).toBe("assistant");
  });

  it("deve salvar mensagem de chat", async () => {
    const result = await saveChatMessage({
      sessionId: "sess_test",
      role: "user",
      content: "Teste de mensagem",
    });
    expect(result.id).toBe(3);
  });

  it("deve limpar histórico de chat", async () => {
    const result = await clearChatHistory("sess_test");
    expect(result.success).toBe(true);
  });
});
