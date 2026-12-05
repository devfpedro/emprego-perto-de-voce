from decimal import Decimal

import pytest

CORPO = {
    'titulo': 'Auxiliar de Cozinha',
    'descricao': 'Auxilio na preparacao de alimentos e limpeza geral.',
    'requisitos': 'Disponibilidade pela manha.',
    'area': 'alimentacao', 'contrato': 'clt', 'regime': 'presencial',
    'turno': 'manha', 'bairroId': 1, 'status': 'aberta',
}
POSICAO_SALARIO = 8


@pytest.fixture
def gravado(monkeypatch):
    dados = {}

    class Cursor:
        def __enter__(self):
            return self

        def __exit__(self, *_):
            return False

        def execute(self, consulta, parametros=None):
            if ' '.join(consulta.split()).startswith('UPDATE vagas'):
                dados['salario'] = parametros[POSICAO_SALARIO]

        def fetchone(self):
            return {'empresa_id': 17, 'salario': Decimal('1500.00')}

    class Conexao:
        def __enter__(self):
            return self

        def __exit__(self, *_):
            return False

        def cursor(self):
            return Cursor()

        def commit(self):
            pass

    monkeypatch.setattr('app.routes.vagas.get_db_connection', lambda: Conexao())
    return dados


def _atualizar(client, token, **campos):
    return client.put(
        '/vagas/12',
        headers={'Authorization': f'Bearer {token}'},
        json=dict(CORPO, **campos),
    )


def test_put_sem_salario_mantem_o_valor_gravado(client, token_empresa, gravado):
    resposta = _atualizar(client, token_empresa)

    assert resposta.status_code == 200
    assert gravado['salario'] == Decimal('1500.00')


def test_put_com_salario_nulo_remove_o_salario(client, token_empresa, gravado):
    resposta = _atualizar(client, token_empresa, salario=None)

    assert resposta.status_code == 200
    assert gravado['salario'] is None


@pytest.mark.parametrize('salario, esperado', [
    (1600, 1600.0), (1600.5, 1600.5), ('1700', 1700.0),
    (0.01, 0.01), (99999999.99, 99999999.99),
])
def test_put_aceita_salario_valido(client, token_empresa, gravado, salario, esperado):
    resposta = _atualizar(client, token_empresa, salario=salario)

    assert resposta.status_code == 200
    assert gravado['salario'] == esperado


@pytest.mark.parametrize('salario', [
    0, -1, 0.001, 100000000, 1e12, 10 ** 400, 'nan', 'inf', '-inf',
    'abc', '', True, False, [], {},
])
def test_put_rejeita_salario_invalido(client, token_empresa, gravado, salario):
    resposta = _atualizar(client, token_empresa, salario=salario)

    assert resposta.status_code == 400
    assert 'salário' in resposta.json['erro']
    assert 'salario' not in gravado
