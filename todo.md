# Sistema de Vendas B2B - TODO

## Banco de Dados e Schema
- [x] Schema: tabela fato_vendas com todos os campos da base nacional
- [x] Schema: dim_cliente, dim_produto, dim_vendedor, dim_segmento
- [x] Schema: tabela uploads para controle de importações
- [x] Schema: tabela insights para motor de IA
- [x] Migração SQL aplicada via webdev_execute_sql

## Backend - Importação de Dados
- [x] Endpoint upload de arquivo Excel (multipart/form-data)
- [x] Parser de XLS/XLSX com xlrd/xlsx
- [x] Classificação automática por campo TOP (Venda/Pedido/Devolução)
- [x] Cálculo de métricas derivadas ao importar
- [x] Histórico de uploads com status

## Backend - Dashboard Executivo
- [x] KPIs globais: faturamento, volume KG, preço médio, clientes ativos, produtos vendidos
- [x] Filtros globais: mercado, vendedor, projeto, data, cliente, grupo de produtos
- [x] Comparação YoY (mesmo mês ano anterior)
- [x] Evolução mês a mês
- [x] Devoluções separadas com drill-down

## Backend - Análise por Vendedor
- [x] Performance individual por vendedor
- [x] Crescimento mês a mês por vendedor
- [x] Carteira de clientes por vendedor
- [x] Drill-down completo por vendedor

## Backend - Análise por Cliente
- [x] Histórico de compras por cliente
- [x] Frequência de compra por produto
- [x] Evolução de mix de produtos
- [x] Ticket médio e volume médio
- [x] Status automático: ativo (<6m), em risco (6-12m), inativo (>12m)
- [x] Score dinâmico por cliente

## Backend - Análise por Produto
- [x] Volume e faturamento por produto
- [x] Crescimento por produto
- [x] Penetração em clientes

## Backend - Análise por Segmento
- [x] Crescimento por segmento (perfil do parceiro)
- [x] Identificação de segmentos em expansão/retração

## Backend - Pipeline Comercial
- [x] Funil: Novos Projetos → Forecast → Vendas Firmes
- [x] Volume e valor por etapa
- [x] Taxa de conversão entre etapas

## Backend - Motor de IA
- [x] Clientes com potencial não explorado
- [x] Clientes com risco de queda de consumo
- [x] Produtos com crescimento acelerado
- [x] Oportunidades de aumento de volume
- [x] Oportunidades de expansão de mix
- [x] Segmentos em crescimento/retração

## Frontend - Layout e Navegação
- [x] DashboardLayout com sidebar para navegação
- [x] Tema visual profissional (azul corporativo + cinza)
- [x] Responsivo para desktop e tablet

## Frontend - Dashboard Executivo
- [x] Cards de KPIs principais com variação
- [x] Gráfico de evolução mensal (faturamento + volume)
- [x] Gráfico de comparação YoY
- [x] Filtros globais funcionais
- [x] Tabela de top clientes/produtos

## Frontend - Análise por Vendedor
- [x] Ranking de vendedores com KPIs
- [x] Gráfico de performance individual
- [x] Carteira de clientes por vendedor
- [x] Drill-down com histórico

## Frontend - Análise por Cliente
- [x] Lista de clientes com status e score
- [x] Perfil detalhado do cliente
- [x] Gráfico de evolução de compras
- [x] Mix de produtos comprados

## Frontend - Análise por Produto
- [x] Ranking de produtos
- [x] Gráfico de crescimento
- [x] Penetração em clientes

## Frontend - Análise por Segmento
- [x] Visão por segmento com crescimento
- [x] Mapa de calor de segmentos

## Frontend - Pipeline Comercial
- [x] Funil visual de conversão
- [x] Tabela de projetos/forecast/vendas

## Frontend - Importação de Dados
- [x] Tela de upload de Excel
- [x] Feedback de progresso
- [x] Histórico de importações

## Frontend - Insights de IA
- [x] Painel de insights acionáveis
- [x] Cards por tipo de oportunidade
- [x] Filtro por prioridade/impacto

## Testes
- [x] Testes unitários para routers principais (14 testes passando)
- [x] Validação de importação de dados (1031 registros importados com 0 erros)

## Correção de Data de Referência
- [x] Adicionar coluna prevEntregaEmbarque (dt_prev_entrega_embarque) no schema e migrar banco
- [x] Atualizar script de importação para mapear "Previsão de Entrega (Embarque)" para nova coluna
- [x] Reimportar base nacional com nova coluna populada
- [x] Substituir dtMov por dtPrevEntregaEmbarque em todas as queries do db.ts
- [x] Atualizar índice do banco para nova coluna de data
- [x] Verificar testes e ajustar referências de data

## Correção de Cálculos de Volume e Faturamento
- [x] Verificar valores reais na base Excel para validar totais esperados
- [x] Corrigir todas as queries no db.ts: faturamento = SUM(valor_pendente), volume = SUM(qtd_pendente_kg) sem lógica de subtração de devoluções
- [x] Corrigir KPIs globais, evolução mensal, performance por vendedor/cliente/produto/segmento e pipeline
- [x] Validar totais do dashboard contra a base Excel

## Melhorias de Dashboard e Cálculos
- [x] Verificar TOPs de devolução na base e confirmar campo tipo_receita = DEVOLUCAO
- [x] Corrigir getKpisGlobais: faturamento líquido = SUM(valor_pendente) - SUM(devoluções), volume líquido igual
- [x] Adicionar card de devoluções separado no Dashboard (valor e volume)
- [x] Corrigir layout dos KPI cards para não truncar valores grandes (ajustar font-size responsivo)
- [x] Corrigir label do filtro de data para indicar "Previsão de Entrega (Embarque)"
- [x] Testar filtros de data início/fim e validar totais filtrados

## Redesign Moderno Dark Theme
- [x] Atualizar CSS global: tema escuro, paleta de cores, fontes Inter/Geist
- [x] Redesenhar DashboardLayout: sidebar dark, ícones coloridos, logo, perfil
- [x] Redesenhar KPI cards: ícones com gradiente colorido, tipografia grande, bordas sutis
- [x] Redesenhar FiltrosGlobais com estilo dark moderno
- [x] Aplicar estilo consistente em todas as páginas de análise

## Correção de Layout - Cards e Filtros
- [x] Corrigir KPI cards: fonte responsiva que não corta valores longos (ex: R$ 9.910.000,00)
- [x] Padronizar altura dos KPI cards (todos iguais, sem variação por conteúdo)
- [x] Corrigir filtros: alinhar campos de data com os selects na mesma linha e altura
- [x] Garantir que os labels "ENTREGA DE" e "ENTREGA ATÉ" fiquem alinhados com os outros filtros

## Drill-down nos Cards de Receita
- [x] Criar endpoint backend: drill-down por tipo de receita com clientes, produtos, faturamento e volume KG
- [x] Implementar modal de drill-down clicável nos cards Venda Firme, Forecast e Novo Projeto
- [x] Tabela com colunas: Cliente, Produto, Faturamento (R$), Volume (KG), Previsão de Entrega
- [x] Suporte a filtros globais no drill-down (herdar filtros ativos)
- [x] Ordenação por faturamento decrescente como padrão

## Interatividade e Navegação por Clique
- [x] Endpoint getDrillDownTipoReceita: detalhe por cliente+produto para cada tipo de receita
- [x] Modal de drill-down nos cards Venda Firme, Forecast e Novo Projeto com tabela cliente/produto/faturamento/volume
- [x] Clique em barra do gráfico de evolução mensal → filtra dashboard pelo mês clicado
- [x] Clique em vendedor na tabela/gráfico → navega para página Por Vendedor com filtro aplicado
- [x] Clique em cliente na tabela → navega para página Por Cliente com filtro aplicado
- [x] Clique em produto na tabela → navega para página Por Produto com filtro aplicado
- [x] Clique em segmento → navega para página Por Segmento com filtro aplicado
- [x] Propagação de filtros via URL params entre páginas

## Gaps de Navegação por Clique
- [x] Dashboard: clique em vendedor no gráfico comparativo navega para /vendedores com ?vendedor=...
- [x] Produtos e Segmentos: leitura de URL params para aplicar filtro inicial ao entrar na página
- [x] Segmentos: clique em linha da tabela navega para /segmentos com ?segmento=...

## Gráfico de Evolução Mensal
- [x] Converter gráfico de área para colunas agrupadas (BarChart) com Venda Firme, Forecast e Novo Projeto lado a lado por mês

## Remoção de Módulos
- [x] Remover visão Pipeline Comercial: menu lateral, rota App.tsx, arquivo Pipeline.tsx e router backend

## Paleta de Cores por Tipo de Receita
- [x] Verde = Venda Firme, Amarelo = Forecast, Azul = Novo Projeto, Vermelho = Devoluções em todos os gráficos, cards e badges

## Atalhos de Período nos Filtros
- [x] Adicionar botões "Este mês", "Próximos 3 meses" e "Este ano" no FiltrosGlobais com destaque visual quando ativo

## Gráfico Empilhado por Mês
- [x] Converter gráfico de colunas agrupadas para barras empilhadas (stacked): uma coluna por mês com verde=Venda Firme, amarelo=Forecast, azul=Novo Projeto

## Tooltip Detalhado no Gráfico
- [x] Atualizar CustomTooltip do gráfico de evolução mensal: exibir Venda Firme, Forecast, Novo Projeto individualmente com cor e total do mês

## Segmentos no Dashboard
- [x] Remover página Por Segmento do menu lateral, App.tsx e arquivo Segmentos.tsx
- [x] Adicionar bloco de representatividade por segmento no Dashboard abaixo dos cards de receita (faturamento e % do total por segmento)

## Gráfico de Vendedores e Reordenação do Dashboard
- [x] Adicionar endpoint dashboard.vendedores para retornar faturamento por vendedor com filtros globais
- [x] Adicionar gráfico de barras horizontais "Faturamento por Vendedor" no Dashboard, acima do bloco de segmentos (removido a pedido do usuário)
- [x] Mover bloco de Representatividade por Segmento para o final da página (após gráfico de volume mensal)

## Página de Chatbot com IA
- [x] Criar procedure tRPC chatbot.send com invokeLLM e contexto comercial (KPIs, vendedores, segmentos)
- [x] Criar página Chatbot.tsx com interface de chat (histórico de mensagens, input, envio)
- [x] Suporte a streaming de resposta com indicador de digitação
- [x] Adicionar Chatbot ao menu lateral e rota /chatbot

## Página de Gerenciador de Tarefas
- [x] Criar tabela tasks no banco (id, titulo, descricao, status, prioridade, responsavel, prazo, criado_em, atualizado_em)
- [x] Criar procedures tRPC: tasks.list, tasks.create, tasks.update, tasks.delete
- [x] Criar página Tarefas.tsx com lista de tarefas, filtros por status/prioridade e formulário de criação
- [x] Suporte a status: A Fazer, Em Andamento, Concluiía, Cancelada
- [x] Suporte a prioridade: Baixa, Média, Alta, Urgente
- [x] Adicionar Tarefas ao menu lateral e rota /tarefas

## Ajustes Dashboard
- [x] Remover gráfico Faturamento por Vendedor do Dashboard

## Resultado Vendedores (Por Vendedor)
- [x] Renomear título "Ranking de Vendedores" para "Resultado Vendedores"
- [x] Remover número de colocação (#1, #2...) de cada vendedor
- [x] Barra de progresso segmentada em 3 cores: Venda Firme (verde), Forecast (amarelo), Novo Projeto (azul)
- [x] Adicionar bloco de representatividade Novos Projetos vs Recorrentes (coluna Projeto)

## Tela Por Vendedor — Dados sempre visíveis
- [x] Criar endpoint evolucaoConsolidada (todos os vendedores, agrupado por mês) no backend
- [x] Criar endpoint clientesConsolidados (top clientes de todos os vendedores) no backend
- [x] Exibir evolução e carteira consolidadas quando nenhum vendedor selecionado
- [x] Ao selecionar vendedor, filtrar evolução e carteira para o vendedor específico
- [x] Indicar visualmente "Todos os vendedores" vs nome do vendedor selecionado no título

## Dashboard — Representatividade por Projeto
- [x] Adicionar endpoint dashboard.projetoRepresentatividade retornando faturamento/volume de Novos Projetos vs Recorrentes
- [x] Adicionar bloco visual no Dashboard (ao lado ou abaixo do bloco de segmentos) com barras e % de Novos Projetos vs Recorrentes

## Tela Por Vendedor — Bloco de Projeto
- [x] Adicionar endpoint vendedores.projetoRepresentatividade retornando dados de projeto filtrados por vendedor (ou consolidado)
- [x] Adicionar bloco ProjetosBlock na tela Por Vendedor com cores sutis (menos chamativas que no Dashboard)
- [x] Ao clicar em uma barra do bloco, filtrar toda a tela Por Vendedor pelo projeto selecionado (Novo Projeto ou Recorrente)
- [x] Indicar visualmente o filtro de projeto ativo com badge e botão para limpar

## Tela Por Vendedor — Bloco de Projeto filtrado por vendedor
- [x] Atualizar endpoint vendedores.projetos para aceitar nomeVendedor opcional
- [x] Quando vendedor selecionado, bloco de Representatividade por Projeto exibe dados do vendedor (não consolidado)

## Dashboard — Cards de Tipo de Receita
- [x] Adicionar link "Detalhar" abaixo de cada card (Venda Firme, Forecast, Novo Projeto) que abre o modal de detalhamento
- [x] Clicar no card (fora do link Detalhar) filtra todos os gráficos do Dashboard pelo tipo de receita
- [x] Indicar visualmente o filtro ativo no card com destaque e badge para limpar
- [x] Adicionar colunas Volume (kg) e Faturamento no modal de detalhamento (já existiam no backend)

## Modal Detalhamento — Colunas Visíveis
- [x] Garantir que Faturamento e Volume (kg) apareçam visivelmente na tabela (ao lado de Grupo), removendo colunas menos prioritárias se necessário para caber na tela

## Melhorias Multi-tela (Sprint 2)

### Dashboard Executivo
- [x] Filtros com multi-seleção: mercado, vendedor, projeto, grupo, tipo de receita
- [x] Rótulos de dados nas colunas do gráfico Evolução Mensal de Faturamento
- [x] Reduzir comprimento da tabela Evolução de Volume (KG) e incluir rótulos de dados
- [x] Mover Representatividade por Segmento para ao lado de Evolução de Volume (KG)
- [x] Trocar cor da Representatividade por Projeto para cor mais neutra

### Análise por Vendedor
- [x] Filtros com multi-seleção em todos os campos
- [x] Reduzir largura das colunas do gráfico Comparativo de Faturamento por Vendedor
- [x] Incluir rótulos de dados no gráfico Comparativo de Faturamento por Vendedor

### Análise por Produto
- [x] Filtros com multi-seleção em todos os campos
- [x] Tela sempre preenchida: dados consolidados quando nenhum produto filtrado, dados do produto quando filtrado
- [x] Melhorar cores do gráfico Top 10 Produtos por Faturamento (cores mais visíveis)

## Dashboard — Substituir Representatividade por Segmento por Representatividade por Cliente
- [x] Criar endpoint dashboard.clientesTop retornando top 15 clientes por faturamento com volume e %
- [x] Substituir SegmentosBlock por ClientesTopBlock no Dashboard (ao lado do gráfico de Volume KG)

## Filtro de Período Customizado
- [x] Substituir campos de data livre (mm/dd/yyyy) por seletor de mês/ano de início e fim
- [x] Manter atalhos rápidos: 2026, 2025, 1º Sem 2026, 2º Sem 2026, Próximos 3 meses
- [x] Exibir label do período selecionado (ex: "Ano 2026", "Jan/2025 – Jun/2025")
- [x] Filtro de período propagado para todas as telas (Dashboard, Por Vendedor, Por Produto, Por Cliente)
- [x] Padrão inicial: Ano 2026 em todas as telas ao abrir o sistema

## Filtro de Período Customizado
- [x] Substituir campos de data livre por seletor de mês/ano de início e fim (dropdowns)
- [x] Atalhos rápidos: 2026, 2025, 1º Sem 2026, 2º Sem 2026, Próximos 3 meses
- [x] Padrão inicial: 2026-01-01 a 2026-12-31 em todas as telas
- [x] Label de período ativo exibido no cabeçalho dos filtros
- [x] Botão "Limpar filtros" restaura o padrão 2026 (não limpa completamente)
- [x] Filtro propagado para Dashboard, Por Vendedor, Por Produto, Por Cliente

## Comparativo Ano Anterior nos Gráficos
- [x] Criar endpoint dashboard.evolucaoMensalAnoAnterior retornando totais mensais do ano anterior aos filtros ativos
- [x] Adicionar linha pontilhada "Ano Anterior" no gráfico Evolução Mensal de Faturamento
- [x] Adicionar linha pontilhada "Ano Anterior" no gráfico Evolução de Volume (kg)
- [x] Tooltip atualizado para exibir valor do ano atual e do ano anterior lado a lado

## Comparativo YoY nos Cards de KPI
- [x] Criar endpoint dashboard.kpisAnoAnterior retornando os mesmos KPIs para o período -1 ano
- [x] Exibir seta (↑↓) e percentual de variação em cada card de KPI (Faturamento, Volume, Preço Médio, Clientes, Produtos)
- [x] Verde para variação positiva, vermelho para negativa

## Orçamento 2026
- [x] Inspecionar planilha Orçamento2026 e mapear colunas (1050 registros, Jan-Dez/2026)
- [x] Criar tabela orcamento_2026 no banco (schema + migração)
- [x] Importar dados da planilha para o banco (R$ 15.750.000 | 157.500 kg)
- [x] Criar endpoint dashboard.orcamentoKpis (total faturamento e volume orçados)
- [x] Criar endpoint dashboard.orcamentoMensal (evolução mensal orçada)
- [x] Criar card de Orçamento no Dashboard com valor total orçado
- [x] Adicionar linha pontilhada "Orçamento" no gráfico Evolução Mensal de Faturamento
- [x] Adicionar linha pontilhada "Orçamento" no gráfico Evolução de Volume (kg)

## Filtros no Card de Orçamento 2026
- [x] Atualizar getOrcamentoKpis para aceitar filtros (projeto, grupo, mercado, vendedor, período)
- [x] Atualizar getOrcamentoMensal para aceitar os mesmos filtros
- [x] Mapear coluna PROJETO do orçamento para o filtro de projetos dos filtros globais
- [x] Passar filtrosCombinados para as queries orcamentoKpis e orcamentoMensal no Dashboard
- [x] Card de Orçamento reage a todos os filtros globais (projeto, grupo, mercado, período)

## Correção Filtro Projetos no Orçamento
- [x] Verificar valores distintos de projeto (fato_vendas: 'Novo Projeto','Recorrente' vs orcamento: 'NOVOS PROJETOS','RECORRENTES')
- [x] Corrigir mapeamento/normalização dos valores de projeto no buildOrcamentoWhere via PROJETO_ORC_MAP

## Score de Saúde da Carteira
- [x] Criar endpoint clientes.saudeCarteira retornando: novos clientes, ativos (≤6m), em risco (6-12m), inativos (>12m)
- [x] Calcular "novos clientes" como clientes que compraram no período filtrado mas NÃO compraram no período anterior equivalente
- [x] Calcular última compra de cada cliente para classificar Ativo/Em Risco/Inativo com base na data de referência (fim do período filtrado)
- [x] Criar bloco visual ScoreSaudeCarteira na tela Por Cliente com cards de cada categoria e barra de progresso
- [x] Exibir lista de clientes por categoria ao clicar em cada card (drill-down)
- [x] Score geral da carteira (0-100) baseado no mix de ativos/em risco/inativos

## Painel Direito Global na Tela Por Cliente
- [x] Reutilizar endpoints existentes (dashboard.kpis, vendedores.evolucaoConsolidada, produtos.performance) para visão global
- [x] Exibir KPIs globais (faturamento, volume, clientes ativos) no painel direito quando nenhum cliente selecionado
- [x] Exibir histórico mensal consolidado no painel direito quando nenhum cliente selecionado
- [x] Exibir top produtos global no painel direito quando nenhum cliente selecionado
- [x] Ao selecionar cliente, substituir visão global pela visão individual do cliente

## Logo da Empresa
- [x] Upload da logo Polpabrasil para CDN
- [x] Substituir ícone/texto na sidebar pelo logotipo da empresa
- [x] Remover fundo branco da logo e usar versão PNG transparente na sidebar

## Tooltip e Cards por Tipo na Tela Por Vendedor
- [x] Adicionar tooltip detalhado no gráfico Resultado Vendedores com Venda Firme, Forecast e Novo Projeto
- [x] Criar cards de resumo por tipo (Venda Firme, Forecast, Novo Projeto) no topo da tela Por Vendedor

## Cards de Tipo Filtrados por Vendedor
- [x] Cards de Venda Firme/Forecast/Novo Projeto exibem valores do vendedor selecionado quando filtrado
- [x] Cards voltam ao total global quando nenhum vendedor está selecionado

## Coluna Estado na Tabela Top Clientes
- [x] Adicionar campo estado (UF) no endpoint de top clientes por vendedor
- [x] Adicionar coluna Estado na tabela Top Clientes da tela Por Vendedor

## Gráfico de Vendas por Estado
- [x] Criar endpoint clientes.vendasPorEstado retornando faturamento e volume agrupados por UF
- [x] Adicionar gráfico de barras horizontais de representatividade por estado na tela Por Cliente
- [x] Gráfico responde aos filtros globais e ao cliente selecionado
- [x] Adicionar coluna Estado (UF) na tabela Top Clientes da tela Por Vendedor

## Filtros Dinâmicos Cruzados nos Gráficos
- [x] Dashboard: clique nas barras do gráfico de mercados filtra os demais componentes por mercado
- [x] Dashboard: clique no gráfico de Representatividade por Projeto filtra por projeto
- [x] Por Vendedor: clique nas barras do gráfico de evolução mensal filtra o período
- [x] Por Vendedor: clique nas barras do gráfico de comparativo de vendedores seleciona o vendedor
- [x] Por Cliente: clique nas barras do histórico global/individual filtra por mês
- [x] Por Cliente: clique nas barras de Representatividade por Estado filtra por UF
- [x] Por Produto: clique nas barras do gráfico de evolução filtra por mês
- [x] Por Produto: clique nas barras de top produtos seleciona o produto

## Correção de Layout - Tela Por Cliente
- [x] Corrigir painel direito (visão consolidada): gráfico de evolução sobrepondo card Top Produtos
- [x] Garantir espaçamento correto entre os blocos do painel direito

## Paginação na Lista de Clientes
- [x] Adicionar parâmetros limit/offset no endpoint clientes.lista no backend
- [x] Exibir os primeiros 30 clientes na lista da tela Por Cliente
- [x] Adicionar botão "Carregar mais" que acrescenta mais 30 ao clicar
- [x] Exibir contador "X de Y clientes" na lista

## Filtro de Status na Lista de Clientes
- [x] Adicionar botões de filtro Ativo / Em Risco / Inativo / Todos na lista de clientes
- [x] Filtro de status combina com busca por texto e reseta a paginação
- [x] Exibir contador de clientes por status nos botões
