ALTER TABLE `fato_vendas` ADD `dt_prev_entrega_embarque` date;--> statement-breakpoint
CREATE INDEX `idx_fato_vendas_dt_prev_entrega` ON `fato_vendas` (`dt_prev_entrega_embarque`);