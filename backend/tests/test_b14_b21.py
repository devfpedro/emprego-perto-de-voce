from datetime import datetime
from decimal import Decimal

import pytest

from app.auth import gerar_token
from app.utils import iso_utc


@pytest.mark.parametrize("data, esperado", [
    # 00:30 UTC de 05/12 ainda é 21:30 de 04/12 em Brasília.
    (datetime(2026, 12, 5, 0, 30), "2026-12-05T00:30:00+00:00"),
    (datetime.fromisoformat("2026-12-05T00:30:00+00:00"), "2026-12-05T00:30:00+00:00"),
])
def test_b21_datas_saem_com_fuso(data, esperado):
    assert iso_utc(data) == esperado


def _conexao(vagas):
    class Cursor:
        consulta = ''

        def __enter__(self):
            return self

        def __exit__(self, *_):
            return False

        def execute(self, consulta, parametros=None):
            self.consulta = ' '.join(consulta.split())

        def fetchone(self):
            if 'AS abertas' in self.consulta:
                return {'abertas': 1}
            return {'total': 0}

        def fetchall(self):
            for coluna in ('v.area', 'v.contrato', 'v.regime', 'v.turno', 'v.salario'):
                assert coluna in self.consulta
            return vagas

    class Conexao:
        def __enter__(self):
            return self

        def __exit__(self, *_):
            return False

        def cursor(self):
            return Cursor()

    return Conexao()


def test_b14_painel_da_empresa_devolve_salario_e_dados_da_vaga(client, monkeypatch):
    base = {
        'status': 'aberta', 'area': 'comercio', 'contrato': 'clt',
        'regime': 'presencial', 'turno': 'integral', 'qtd_candidaturas': 0,
        'criado_em': datetime(2026, 12, 5, 0, 30),
    }
    vagas = [
        dict(base, id=1, titulo='Com salario', salario=Decimal('1500.00')),
        dict(base, id=2, titulo='Sem salario', salario=None),
    ]
    monkeypatch.setattr('app.routes.vagas.get_db_connection', lambda: _conexao(vagas))

    resposta = client.get(
        '/empresa/vagas',
        headers={'Authorization': f"Bearer {gerar_token(9, 'empresa')}"},
    )

    assert resposta.status_code == 200
    com, sem = resposta.json['itens']
    assert com['salario'] == 1500.0
    assert sem['salario'] is None
    assert (com['area'], com['contrato'], com['regime'], com['turno']) == (
        'comercio', 'clt', 'presencial', 'integral')
    assert com['dataCriacao'] == '2026-12-05T00:30:00+00:00'
