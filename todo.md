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
- [ ] Corrigir KPI cards: fonte responsiva que não corta valores longos (ex: R$ 9.910.000,00)
- [ ] Padronizar altura dos KPI cards (todos iguais, sem variação por conteúdo)
- [ ] Corrigir filtros: alinhar campos de data com os selects na mesma linha e altura
- [ ] Garantir que os labels "ENTREGA DE" e "ENTREGA ATÉ" fiquem alinhados com os outros filtros
