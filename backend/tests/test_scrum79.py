import pytest

from app.auth import gerar_token

JA_CANDIDATADO = 'Você já se candidatou a esta vaga.'
VAGA_INDISPONIVEL = 'Esta vaga não está aberta para candidaturas.'
ATIVOS = ['enviada', 'em_analise', 'curriculo_visto', 'entrevista']


def _conexao(monkeypatch, respostas, consultas, erro_no_insert=None):
    class Cursor:
        consulta = ''

        def __enter__(self):
            return self

        def __exit__(self, *_):
            return False

        def execute(self, consulta, parametros=None):
            self.consulta = ' '.join(consulta.split())
            consultas.append(self.consulta)
            if erro_no_insert and self.consulta.startswith('INSERT'):
                raise RuntimeError(erro_no_insert)

        def fetchone(self):
            for inicio, linha in respostas.items():
                if self.consulta.startswith(inicio):
                    return linha
            return None

    class Conexao:
        def __enter__(self):
            return self

        def __exit__(self, *_):
            return False

        def cursor(self):
            return Cursor()

        def commit(self):
            consultas.append('COMMIT')

    monkeypatch.setattr('app.routes.candidaturas.get_db_connection', lambda: Conexao())


def _candidatar(client):
    return client.post(
        '/vagas/12/candidaturas',
        headers={'Authorization': f"Bearer {gerar_token(7, 'candidato')}"},
    )


@pytest.mark.parametrize('status_vaga', ['pausada', 'encerrada', 'cancelada'])
def test_vaga_indisponivel_tem_mensagem_propria(client, monkeypatch, status_vaga):
    consultas = []
    _conexao(monkeypatch, {'SELECT status FROM vagas': {'status': status_vaga}}, consultas)

    resposta = _candidatar(client)

    assert resposta.status_code == 409
    assert resposta.json == {'erro': VAGA_INDISPONIVEL}
    assert not any(c.startswith('INSERT') for c in consultas)


def test_candidatura_repetida_tem_mensagem_propria(client, monkeypatch):
    _conexao(monkeypatch, {
        'SELECT status FROM vagas': {'status': 'aberta'},
        'SELECT id FROM candidaturas': {'id': 42},
    }, [])

    resposta = _candidatar(client)

    assert resposta.status_code == 409
    assert resposta.json == {'erro': JA_CANDIDATADO}


def test_candidatura_simultanea_barrada_pelo_indice_unico(client, monkeypatch):
    _conexao(
        monkeypatch, {'SELECT status FROM vagas': {'status': 'aberta'}}, [],
        erro_no_insert='violates unique constraint "uq_candidaturas_vaga_candidato"',
    )

    resposta = _candidatar(client)

    assert resposta.status_code == 409
    assert resposta.json == {'erro': JA_CANDIDATADO}


def _alterar(client, monkeypatch, token, atual, novo):
    consultas = []
    _conexao(monkeypatch, {'SELECT v.empresa_id': {'empresa_id': 17, 'status': atual}}, consultas)
    resposta = client.patch(
        '/candidaturas/51/status',
        headers={'Authorization': f'Bearer {token}'},
        json={'status': novo},
    )
    return resposta, any(c.startswith('UPDATE candidaturas') for c in consultas)


@pytest.mark.parametrize('atual', ATIVOS)
@pytest.mark.parametrize('novo', ATIVOS + ['rejeitada', 'encerrada'])
def test_candidatura_em_andamento_aceita_mudanca(
    client, monkeypatch, token_empresa, atual, novo
):
    resposta, atualizou = _alterar(client, monkeypatch, token_empresa, atual, novo)

    assert resposta.status_code == 200
    assert atualizou


@pytest.mark.parametrize('atual, mensagem', [
    ('rejeitada', 'Esta candidatura foi rejeitada e não pode mudar de status.'),
    ('encerrada', 'Esta candidatura foi encerrada e não pode mudar de status.'),
    ('cancelada', 'Esta candidatura foi cancelada pelo candidato e não pode ser reaberta.'),
])
@pytest.mark.parametrize('novo', ATIVOS + ['rejeitada', 'encerrada'])
def test_status_final_nao_muda(client, monkeypatch, token_empresa, atual, mensagem, novo):
    resposta, atualizou = _alterar(client, monkeypatch, token_empresa, atual, novo)

    if novo == atual:
        assert resposta.status_code == 200
    else:
        assert resposta.status_code == 409
        assert resposta.json == {'erro': mensagem}
        assert not atualizou


def test_empresa_nao_pode_marcar_como_cancelada(client, monkeypatch, token_empresa):
    resposta, atualizou = _alterar(client, monkeypatch, token_empresa, 'enviada', 'cancelada')

    assert resposta.status_code == 400
    assert not atualizou
