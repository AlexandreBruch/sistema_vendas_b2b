CREATE TABLE `chat_messages` (
	`id` int AUTO_INCREMENT NOT NULL,
	`session_id` varchar(64) NOT NULL,
	`user_id` int,
	`role` enum('user','assistant') NOT NULL,
	`content` text NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `chat_messages_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `orcamento_2026` (
	`id` int AUTO_INCREMENT NOT NULL,
	`grupo_produto` varchar(100),
	`mercado_vendas` varchar(100),
	`cod_parc` int,
	`razao_social` varchar(255),
	`cod_produto` bigint,
	`nome_produto` varchar(255),
	`cod_top` int,
	`top` varchar(150),
	`projeto` varchar(100),
	`dt_prev_entrega_embarque` date,
	`qtd_negociada` decimal(15,3),
	`qtd_pendente` decimal(15,3),
	`qtd_pendente_kg` decimal(15,3),
	`valor_pendente` decimal(15,2),
	`uf` varchar(2),
	`cidade` varchar(100),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `orcamento_2026_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `tasks` (
	`id` int AUTO_INCREMENT NOT NULL,
	`titulo` varchar(255) NOT NULL,
	`descricao` text,
	`status` enum('A_FAZER','EM_ANDAMENTO','CONCLUIDA','CANCELADA') NOT NULL DEFAULT 'A_FAZER',
	`prioridade` enum('BAIXA','MEDIA','ALTA','URGENTE') NOT NULL DEFAULT 'MEDIA',
	`responsavel` varchar(100),
	`prazo` date,
	`criado_por` varchar(100),
	`criado_por_id` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `tasks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `idx_orc_dt_prev` ON `orcamento_2026` (`dt_prev_entrega_embarque`);--> statement-breakpoint
CREATE INDEX `idx_orc_cod_parc` ON `orcamento_2026` (`cod_parc`);--> statement-breakpoint
CREATE INDEX `idx_orc_cod_produto` ON `orcamento_2026` (`cod_produto`);