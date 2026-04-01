"""
Script para criar a tabela orcamento_2026 e importar dados da planilha de orçamento.
Executa apenas o CREATE TABLE da nova tabela (sem recriar as já existentes).
"""
import os, sys, re, xlrd, datetime
from urllib.parse import urlparse
import pymysql

XLS_PATH = "/home/ubuntu/upload/Orçamento2026-B2B-Manus-V1.xls"
ABA = "Orçamento"

# ── Conexão ──────────────────────────────────────────────────────────────────
db_url = os.environ.get("DATABASE_URL", "")
if not db_url:
    print("DATABASE_URL não encontrada"); sys.exit(1)

u = urlparse(db_url)
conn = pymysql.connect(
    host=u.hostname, port=u.port or 3306,
    user=u.username, password=u.password,
    database=u.path.lstrip("/"),
    ssl={"ssl": {}}, charset="utf8mb4",
    autocommit=False,
)
cur = conn.cursor()
print("Conectado ao banco.")

# ── Criar tabela (se não existir) ────────────────────────────────────────────
cur.execute("""
CREATE TABLE IF NOT EXISTS `orcamento_2026` (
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
  PRIMARY KEY (`id`),
  INDEX `idx_orc_dt_prev` (`dt_prev_entrega_embarque`),
  INDEX `idx_orc_cod_parc` (`cod_parc`),
  INDEX `idx_orc_cod_produto` (`cod_produto`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
""")
conn.commit()
print("Tabela orcamento_2026 criada/verificada.")

# ── Limpar dados anteriores ──────────────────────────────────────────────────
cur.execute("DELETE FROM orcamento_2026")
conn.commit()
print("Dados anteriores removidos.")

# ── Ler planilha ─────────────────────────────────────────────────────────────
wb = xlrd.open_workbook(XLS_PATH)
sh = wb.sheet_by_name(ABA)
print(f"Planilha: {sh.nrows - 1} registros na aba '{ABA}'")

def safe_str(v, maxlen=255):
    if v is None or v == "": return None
    s = str(v).strip()
    return s[:maxlen] if s else None

def safe_int(v):
    try: return int(v) if v not in (None, "") else None
    except: return None

def safe_float(v):
    try: return float(v) if v not in (None, "") else None
    except: return None

def safe_date(v):
    if not isinstance(v, float): return None
    try:
        dt = xlrd.xldate_as_datetime(v, wb.datemode)
        return dt.strftime("%Y-%m-%d")
    except: return None

INSERT_SQL = """
INSERT INTO orcamento_2026 (
  grupo_produto, mercado_vendas, cod_parc, razao_social,
  cod_produto, nome_produto, cod_top, top, projeto,
  dt_prev_entrega_embarque,
  qtd_negociada, qtd_pendente, qtd_pendente_kg, valor_pendente,
  uf, cidade
) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
"""

batch = []
erros = 0
importados = 0
BATCH_SIZE = 200

for r in range(1, sh.nrows):
    try:
        row = [sh.cell_value(r, c) for c in range(sh.ncols)]
        rec = (
            safe_str(row[0], 100),   # grupo_produto
            safe_str(row[1], 100),   # mercado_vendas
            safe_int(row[2]),         # cod_parc
            safe_str(row[3], 255),   # razao_social
            safe_int(row[4]),         # cod_produto
            safe_str(row[5], 255),   # nome_produto
            safe_int(row[6]),         # cod_top
            safe_str(row[7], 150),   # top
            safe_str(row[8], 100),   # projeto
            safe_date(row[14]),       # dt_prev_entrega_embarque
            safe_float(row[10]),      # qtd_negociada
            safe_float(row[11]),      # qtd_pendente
            safe_float(row[12]),      # qtd_pendente_kg
            safe_float(row[13]),      # valor_pendente
            safe_str(row[18], 2),    # uf
            safe_str(row[19], 100),  # cidade
        )
        batch.append(rec)
        if len(batch) >= BATCH_SIZE:
            cur.executemany(INSERT_SQL, batch)
            conn.commit()
            importados += len(batch)
            print(f"  {importados} registros importados...")
            batch = []
    except Exception as e:
        erros += 1
        if erros <= 5:
            print(f"  Erro linha {r}: {e}")

if batch:
    cur.executemany(INSERT_SQL, batch)
    conn.commit()
    importados += len(batch)

print(f"\nImportação concluída: {importados} registros | {erros} erros")

# ── Validação ────────────────────────────────────────────────────────────────
cur.execute("SELECT COUNT(*), SUM(valor_pendente), SUM(qtd_pendente_kg) FROM orcamento_2026")
cnt, fat, vol = cur.fetchone()
print(f"Validação banco: {cnt} registros | R$ {fat:,.2f} | {vol:,.1f} kg")

cur.close()
conn.close()
