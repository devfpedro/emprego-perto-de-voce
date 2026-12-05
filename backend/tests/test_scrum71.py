import pytest

from app.auth import gerar_token

CENTRO = {
    'id': 1, 'titulo': 'Atendente', 'area': 'comercio', 'contrato': 'clt',
    'empresa_id': 9, 'empresa_nome': 'Empresa Teste', 'bairro_id': 1,
    'bairro_nome': 'Centro', 'latitude': -6.8548, 'longitude': -35.4902,
}
ERRO_PARAMETROS = 'Parâmetros de geolocalização ou raio inválidos.'
ERRO_SEM_VAGAS = 'Nenhuma vaga encontrada nas proximidades.'


@pytest.fixture
def vagas_no_banco(monkeypatch):
    vagas = [CENTRO]

    class Cursor:
        def __enter__(self):
            return self

        def __exit__(self, *_):
            return False

        def execute(self, consulta, parametros=None):
            pass

        def fetchone(self):
            # Bairro do candidato autenticado, longe de qualquer vaga.
            return {'latitude': -23.55, 'longitude': -46.63}

        def fetchall(self):
            return vagas

    class Conexao:
        def __enter__(self):
            return self

        def __exit__(self, *_):
            return False

        def cursor(self):
            return Cursor()

    monkeypatch.setattr('app.routes.vagas.get_db_connection', lambda: Conexao())
    return vagas


def test_busca_longe_de_qualquer_vaga_responde_404(client, vagas_no_banco):
    resposta = client.get('/vagas?lat=0&lng=0&raioKm=10')

    assert resposta.status_code == 404
    assert resposta.json == {'erro': ERRO_SEM_VAGAS}


def test_busca_proxima_continua_respondendo_200(client, vagas_no_banco):
    resposta = client.get('/vagas?lat=-6.8548&lng=-35.4902&raioKm=1')

    assert resposta.status_code == 200
    assert resposta.json['total'] == 1
    assert resposta.json['itens'][0]['distanciaKm'] == 0.0


def test_busca_pelo_bairro_do_candidato_sem_vagas_proximas(client, vagas_no_banco):
    resposta = client.get(
        '/vagas?raioKm=5',
        headers={'Authorization': f"Bearer {gerar_token(7, 'candidato')}"},
    )

    assert resposta.status_code == 404
    assert resposta.json == {'erro': ERRO_SEM_VAGAS}


def test_lista_vazia_sem_coordenadas_continua_200(client, vagas_no_banco):
    vagas_no_banco.clear()

    resposta = client.get('/vagas?q=inexistente')

    assert resposta.status_code == 200
    assert resposta.json == {'total': 0, 'itens': []}


@pytest.mark.parametrize('consulta', [
    'lat=inf&lng=0', 'lat=0&lng=-inf', 'lat=nan&lng=0', 'lat=abc&lng=0',
    'lat=91&lng=0', 'lat=0&lng=181', 'lat=0&lng=0&raioKm=nan',
    'lat=0&lng=0&raioKm=inf', 'raioKm=0', 'raioKm=-1', 'raioKm=1,5',
])
def test_parametros_de_localizacao_invalidos_respondem_400(client, vagas_no_banco, consulta):
    resposta = client.get(f'/vagas?{consulta}')

    assert resposta.status_code == 400
    assert resposta.json == {'erro': ERRO_PARAMETROS}
