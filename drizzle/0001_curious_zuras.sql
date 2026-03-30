CREATE TABLE `dim_cliente` (
	`id` int AUTO_INCREMENT NOT NULL,
	`cod_parc` int NOT NULL,
	`razao_social` varchar(255) NOT NULL,
	`perfil_parceiro` varchar(100),
	`cidade` varchar(100),
	`uf` varchar(2),
	`pais` varchar(100),
	`tippessoa` varchar(50),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `dim_cliente_id` PRIMARY KEY(`id`),
	CONSTRAINT `dim_cliente_cod_parc_unique` UNIQUE(`cod_parc`)
);
--> statement-breakpoint
CREATE TABLE `dim_produto` (
	`id` int AUTO_INCREMENT NOT NULL,
	`cod_produto` bigint NOT NULL,
	`nome_produto` varchar(255) NOT NULL,
	`grupo_produto` varchar(100),
	`ncm` varchar(20),
	`descricao` varchar(255),
	`descricao_sabor` varchar(255),
	`formato_produto` varchar(255),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `dim_produto_id` PRIMARY KEY(`id`),
	CONSTRAINT `dim_produto_cod_produto_unique` UNIQUE(`cod_produto`)
);
--> statement-breakpoint
CREATE TABLE `dim_vendedor` (
	`id` int AUTO_INCREMENT NOT NULL,
	`nome_vendedor` varchar(100) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `dim_vendedor_id` PRIMARY KEY(`id`),
	CONSTRAINT `dim_vendedor_nome_vendedor_unique` UNIQUE(`nome_vendedor`)
);
--> statement-breakpoint
CREATE TABLE `fato_vendas` (
	`id` int AUTO_INCREMENT NOT NULL,
	`upload_id` int,
	`nro_unico` bigint NOT NULL,
	`nro_nota` bigint,
	`tipmov` enum('V','D','P') NOT NULL,
	`tipo_receita` enum('VENDA_FIRME','FORECAST','NOVO_PROJETO','DEVOLUCAO') NOT NULL,
	`dt_neg` date,
	`dt_entrega_cliente` date,
	`dt_embarque_original` date,
	`dt_mov` date,
	`cod_parc` int NOT NULL,
	`cod_produto` bigint NOT NULL,
	`nome_vendedor` varchar(100),
	`cod_top` int,
	`top` varchar(150),
	`projeto` varchar(100),
	`mercado_vendas` varchar(100),
	`grupo_produto` varchar(100),
	`perfil_parceiro` varchar(100),
	`uf` varchar(2),
	`qtd_negociada` decimal(15,3),
	`qtd_pendente_kg` decimal(15,3),
	`valor_pendente` decimal(15,2),
	`valor_icms` decimal(15,2),
	`valor_pis` decimal(15,2),
	`valor_cofins` decimal(15,2),
	`vlr_st` decimal(15,2),
	`perc_desc_bonificado` decimal(5,2),
	`flag_devolucao` boolean DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `fato_vendas_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `insights` (
	`id` int AUTO_INCREMENT NOT NULL,
	`tipo_insight` enum('POTENCIAL_NAO_EXPLORADO','RISCO_QUEDA','PRODUTO_CRESCIMENTO','OPORTUNIDADE_VOLUME','EXPANSAO_MIX','SEGMENTO_EXPANSAO','SEGMENTO_RETRACAO','CLIENTE_INATIVO') NOT NULL,
	`cod_parc` int,
	`nome_cliente` varchar(255),
	`nome_vendedor` varchar(100),
	`cod_produto` bigint,
	`nome_produto` varchar(255),
	`segmento` varchar(100),
	`descricao` text NOT NULL,
	`impacto_estimado_r` decimal(15,2),
	`impacto_estimado_kg` decimal(15,3),
	`prioridade` enum('ALTA','MEDIA','BAIXA') DEFAULT 'MEDIA',
	`status` enum('ABERTO','EM_ANDAMENTO','CONCLUIDO','DESCARTADO') DEFAULT 'ABERTO',
	`gerado_em` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `insights_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `uploads` (
	`id` int AUTO_INCREMENT NOT NULL,
	`nome_arquivo` varchar(255) NOT NULL,
	`status` enum('processando','concluido','erro') NOT NULL DEFAULT 'processando',
	`total_registros` int DEFAULT 0,
	`registros_importados` int DEFAULT 0,
	`registros_erro` int DEFAULT 0,
	`erro_mensagem` text,
	`uploaded_by` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `uploads_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `idx_fato_vendas_cod_parc` ON `fato_vendas` (`cod_parc`);--> statement-breakpoint
CREATE INDEX `idx_fato_vendas_cod_produto` ON `fato_vendas` (`cod_produto`);--> statement-breakpoint
CREATE INDEX `idx_fato_vendas_vendedor` ON `fato_vendas` (`nome_vendedor`);--> statement-breakpoint
CREATE INDEX `idx_fato_vendas_dt_mov` ON `fato_vendas` (`dt_mov`);--> statement-breakpoint
CREATE INDEX `idx_fato_vendas_tipo_receita` ON `fato_vendas` (`tipo_receita`);--> statement-breakpoint
CREATE INDEX `idx_fato_vendas_mercado` ON `fato_vendas` (`mercado_vendas`);--> statement-breakpoint
CREATE INDEX `idx_fato_vendas_projeto` ON `fato_vendas` (`projeto`);