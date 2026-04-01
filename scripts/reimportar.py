#!/usr/bin/env python3
"""
Script de reimportação completa da base de dados.
Uso: python3 scripts/reimportar.py <caminho-do-arquivo.xls>

1. Limpa fato_vendas, dim_cliente, dim_produto, dim_vendedor, uploads
2. Lê a aba "Base Nacional" do arquivo XLS
3. Reimporta todos os registros usando a mesma lógica do excel-processor
"""
import sys
import os
import xlrd
import pymysql
from urllib.parse import urlparse
from datetime import datetime, timedelta

XLS_PATH = sys.argv[1] if len(sys.argv) > 1 else "/home/ubuntu/upload/BaseIA.xls"
SHEET_NAME = "Base Nacional"

def classify_tipo_receita(top, tipmov):
    t = (top or "").upper()
    m = (tipmov or "").upper()
    if m == "D":
        return "DEVOLUCAO"
    if t.find("NOVOS PROJETOS") >= 0 or t.find("NOVO PROJETO") >= 0:
        return "NOVO_PROJETO"
    if m == "P":
        return "FORECAST"
    return "VENDA_FIRME"

def normalize_projeto(p):
    if not p:
        return None
    u = p.upper()
    if "NOVO" in u or "PROJETO" in u:
        return "Novo Projeto"
    if "RECORR" in u:
        return "Recorrente"
    if "TESTE" in u:
        return "Teste Industrial"
    return p

def excel_date_to_str(val):
    """Converte número serial do Excel para string YYYY-MM-DD"""
    if val is None or val == "":
        return None
    try:
        n = float(val)
        if n == 0:
            return None
        # Excel serial: dias desde 1899-12-30
        d = datetime(1899, 12, 30) + timedelta(days=n)
        return d.strftime("%Y-%m-%d")
    except (ValueError, TypeError):
        return None

def safe_str(val, max_len=255):
    if val is None or val == "":
        return None
    s = str(val).strip()
    if not s:
        return None
    return s[:max_len]

def safe_num(val):
    if val is None or val == "":
        return None
    try:
        return float(val)
    except (ValueError, TypeError):
        return None

def safe_int(val):
    if val is None or val == "":
        return None
    try:
        return int(float(val))
    except (ValueError, TypeError):
        return None

def parse_db_url(url):
    """Parseia DATABASE_URL no formato mysql://user:pass@host:port/db"""
    # Remove query string antes de parsear
    base = url.split("?")[0]
    p = urlparse(base)
    return {
        "host": p.hostname,
        "port": p.port or 4000,
        "user": p.username,
        "password": p.password,
        "database": p.path.lstrip("/"),
        "charset": "utf8mb4",
        "ssl": {"ca": None},  # TiDB Cloud requer SSL
        "ssl_verify_cert": False,
        "ssl_verify_identity": False,
    }

def main():
    print(f"\n📂 Lendo planilha: {XLS_PATH}")
    wb = xlrd.open_workbook(XLS_PATH)
    sh = wb.sheet_by_name(SHEET_NAME)
    headers = [sh.cell_value(0, c) for c in range(sh.ncols)]
    print(f"✅ Aba '{SHEET_NAME}' encontrada: {sh.nrows - 1} registros")
    print(f"   Colunas: {headers}")

    # Mapeamento de colunas por nome
    col = {h: i for i, h in enumerate(headers)}
    print(f"\n   Mapeamento: {col}")

    # Conectar ao banco
    db_url = os.environ.get("DATABASE_URL")
    if not db_url:
        print("❌ DATABASE_URL não definida")
        sys.exit(1)

    db_conf = parse_db_url(db_url)
    conn = pymysql.connect(**db_conf, autocommit=False)
    cursor = conn.cursor()
    print("✅ Conexão com banco estabelecida")

    # 1. Limpar dados anteriores
    print("\n🗑️  Limpando dados anteriores...")
    cursor.execute("SET FOREIGN_KEY_CHECKS = 0")
    cursor.execute("TRUNCATE TABLE fato_vendas")
    cursor.execute("TRUNCATE TABLE dim_cliente")
    cursor.execute("TRUNCATE TABLE dim_produto")
    cursor.execute("TRUNCATE TABLE dim_vendedor")
    cursor.execute("TRUNCATE TABLE uploads")
    cursor.execute("SET FOREIGN_KEY_CHECKS = 1")
    conn.commit()
    print("✅ Tabelas limpas")

    # 2. Criar registro de upload
    cursor.execute(
        "INSERT INTO uploads (nome_arquivo, status) VALUES (%s, %s)",
        ("BaseIA.xls", "processando")
    )
    conn.commit()
    upload_id = cursor.lastrowid
    print(f"✅ Upload registrado (id={upload_id})")

    # 3. Processar linhas
    clientes = {}
    produtos = {}
    vendedores = set()
    registros = []
    erros = 0

    def get(row_idx, col_name, default=None):
        c = col.get(col_name)
        if c is None:
            return default
        v = sh.cell_value(row_idx, c)
        return v if v != "" else default

    for r in range(1, sh.nrows):
        try:
            tipmov = safe_str(get(r, "TIPMOV"), 1)
            if not tipmov or tipmov not in ("V", "D", "P"):
                continue

            top = safe_str(get(r, "TOP"), 150) or ""
            tipo_receita = classify_tipo_receita(top, tipmov)

            cod_parc = safe_int(get(r, "Cód. Parc"))
            if not cod_parc:
                continue

            cod_produto = safe_str(get(r, "Cód. Produto"), 50)
            if not cod_produto:
                continue

            nro_unico = safe_int(get(r, "Nro. Único"))
            if not nro_unico:
                continue

            # Datas
            dt_neg = excel_date_to_str(get(r, "Dt. Neg"))
            dt_entrega_cliente = excel_date_to_str(get(r, "Dt Entrega Cliente"))
            dt_prev_entrega_embarque = excel_date_to_str(get(r, "Previsão de Entrega (Embarque)"))
            dt_embarque_original = excel_date_to_str(get(r, "Dt Embarque Original"))
            dtmov_raw = get(r, "DTMOV")
            dt_mov = excel_date_to_str(dtmov_raw) if dtmov_raw else dt_neg

            nome_vendedor = safe_str(get(r, "Vendedor"), 100)
            razao_social = safe_str(get(r, "Razão Social"), 255) or "Sem nome"
            nome_produto = safe_str(get(r, "Produto"), 255) or "Sem nome"
            grupo_produto = safe_str(get(r, "Grupo do Produto"), 100)
            perfil_parceiro = safe_str(get(r, "Perfil do parceiro"), 100)
            mercado_vendas = safe_str(get(r, "Mercado de Vendas"), 100)
            projeto_raw = safe_str(get(r, "PROJETO"), 100)
            projeto = normalize_projeto(projeto_raw)
            uf = safe_str(get(r, "UF"), 2)
            cidade = safe_str(get(r, "NOMECID"), 100)
            ncm = safe_str(get(r, "NCM"), 20)
            descricao = safe_str(get(r, "DESCRICAO"), 255)
            descricao_sabor = safe_str(get(r, "DESCRICAO_SABOR"), 255)
            formato_produto = safe_str(get(r, "FORMATO_PRODUTO"), 255)
            tippessoa = safe_str(get(r, "TIPPESSOA"), 50)
            representante = safe_str(get(r, "REPRESENTANTE"), 100)
            confirmada = safe_str(get(r, "Confirmada"), 10)

            qtd_negociada = safe_num(get(r, "Qtd. Negociada"))
            qtd_pendente = safe_num(get(r, "Qtd. Pendente"))
            qtd_pendente_kg = safe_num(get(r, "Qtd. Pendente KG"))
            valor_pendente = safe_num(get(r, "Valor Pendente"))
            valor_icms = safe_num(get(r, "Valor ICMS"))
            valor_pis = safe_num(get(r, "Valor PIS"))
            valor_cofins = safe_num(get(r, "Valor COFINS"))
            vlr_st = safe_num(get(r, "VLR ST"))
            perc_desc = safe_num(get(r, "% Desc Bonificado"))
            cod_top = safe_int(get(r, "Cód. TOP"))
            nro_nota = safe_int(get(r, "Nro. Nota"))
            controle = safe_str(get(r, "CONTROLE"), 50)
            qtd_entregue = safe_num(get(r, "QTDENTREGUE"))

            # Acumular dimensões
            if cod_parc not in clientes:
                clientes[cod_parc] = (cod_parc, razao_social, perfil_parceiro, mercado_vendas, cidade, uf, tippessoa)
            if cod_produto not in produtos:
                produtos[cod_produto] = (cod_produto, nome_produto, grupo_produto, ncm, descricao, descricao_sabor, formato_produto)
            if nome_vendedor:
                vendedores.add(nome_vendedor)

            registros.append((
                upload_id, nro_unico, nro_nota, tipmov, tipo_receita,
                dt_neg, dt_entrega_cliente, dt_prev_entrega_embarque, dt_embarque_original, dt_mov,
                cod_parc, cod_produto, nome_vendedor, cod_top, top,
                projeto, mercado_vendas, grupo_produto, perfil_parceiro, uf,
                qtd_negociada, qtd_pendente_kg,
                valor_pendente, valor_icms, valor_pis, valor_cofins, vlr_st,
                perc_desc, 1 if tipmov == "D" else 0
            ))
        except Exception as e:
            erros += 1
            if erros <= 5:
                print(f"\n  Erro na linha {r}: {e}")

    print(f"\n   Registros válidos: {len(registros)}, Erros: {erros}")

    # 4. Inserir dimensões
    print(f"\n📊 Inserindo {len(clientes)} clientes...")
    for c in clientes.values():
        # c = (cod_parc, razao_social, perfil_parceiro, mercado_vendas, cidade, uf, tippessoa)
        cod_parc, razao_social, perfil_parceiro, mercado_vendas, cidade, uf, tippessoa = c
        cursor.execute(
            """INSERT INTO dim_cliente (cod_parc, razao_social, perfil_parceiro, cidade, uf, tippessoa)
               VALUES (%s, %s, %s, %s, %s, %s)
               ON DUPLICATE KEY UPDATE razao_social=VALUES(razao_social),
               perfil_parceiro=VALUES(perfil_parceiro)""",
            (cod_parc, razao_social, perfil_parceiro, cidade, uf, tippessoa)
        )
    conn.commit()

    print(f"📦 Inserindo {len(produtos)} produtos...")
    for p in produtos.values():
        cursor.execute(
            """INSERT INTO dim_produto (cod_produto, nome_produto, grupo_produto, ncm, descricao, descricao_sabor, formato_produto)
               VALUES (%s, %s, %s, %s, %s, %s, %s)
               ON DUPLICATE KEY UPDATE nome_produto=VALUES(nome_produto), grupo_produto=VALUES(grupo_produto)""",
            p
        )
    conn.commit()

    print(f"👤 Inserindo {len(vendedores)} vendedores...")
    for v in vendedores:
        cursor.execute(
            "INSERT INTO dim_vendedor (nome_vendedor) VALUES (%s) ON DUPLICATE KEY UPDATE nome_vendedor=VALUES(nome_vendedor)",
            (v,)
        )
    conn.commit()

    # 5. Inserir fato_vendas em lotes
    print(f"\n📈 Inserindo {len(registros)} registros em fato_vendas...")
    BATCH = 200
    inserted = 0

    # Colunas existentes no schema de fato_vendas (sem campos extras que não existem)
    sql_insert = """INSERT INTO fato_vendas (
        upload_id, nro_unico, nro_nota, tipmov, tipo_receita,
        dt_neg, dt_entrega_cliente, dt_prev_entrega_embarque, dt_embarque_original, dt_mov,
        cod_parc, cod_produto, nome_vendedor, cod_top, top,
        projeto, mercado_vendas, grupo_produto, perfil_parceiro, uf,
        qtd_negociada, qtd_pendente_kg,
        valor_pendente, valor_icms, valor_pis, valor_cofins, vlr_st,
        perc_desc_bonificado, flag_devolucao
    ) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)"""

    for start in range(0, len(registros), BATCH):
        batch = registros[start:start + BATCH]
        try:
            cursor.executemany(sql_insert, batch)
            conn.commit()
            inserted += len(batch)
            pct = int(inserted / len(registros) * 100)
            print(f"\r  Progresso: {inserted}/{len(registros)} ({pct}%)", end="", flush=True)
        except Exception as e:
            conn.rollback()
            print(f"\n  Erro no lote {start}-{start+len(batch)}: {e}")
            # Tentar um a um
            for reg in batch:
                try:
                    cursor.execute(sql_insert, reg)
                    conn.commit()
                    inserted += 1
                except Exception as e2:
                    conn.rollback()
                    erros += 1

    # 6. Atualizar upload como concluído
    cursor.execute(
        "UPDATE uploads SET status=%s, registros_importados=%s, registros_erro=%s WHERE id=%s",
        ("concluido", inserted, erros, upload_id)
    )
    conn.commit()

    print(f"\n\n✅ Importação concluída!")
    print(f"   Registros inseridos: {inserted}")
    print(f"   Erros: {erros}")

    cursor.close()
    conn.close()

if __name__ == "__main__":
    main()
