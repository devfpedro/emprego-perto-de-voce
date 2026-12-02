import json
from datetime import datetime

from app.auth import gerar_token


def test_saude(client):
    resposta = client.get("/saude")
    assert resposta.status_code == 200
    assert resposta.json == {"ok": True}


def test_d3_corpo_texto_em_vez_de_json(client):
    resposta = client.post(
        "/auth/login",
        data="teste",
        content_type="text/plain"
    )
    assert resposta.status_code == 400
    assert "erro" in resposta.json


def test_put_perfil_atualiza_dados_do_candidato(client, monkeypatch):
    dados_atualizados = {}

    class Cursor:
        consulta = ''

        def __enter__(self):
            return self

        def __exit__(self, *_):
            return False

        def execute(self, consulta, parametros=None):
            self.consulta = ' '.join(consulta.split())
            if self.consulta.startswith('UPDATE usuarios'):
                dados_atualizados['usuario'] = parametros
            elif self.consulta.startswith('UPDATE candidatos'):
                dados_atualizados['candidato'] = parametros

        def fetchone(self):
            if 'FROM candidatos WHERE usuario_id' in self.consulta:
                return {'usuario_id': 7}
            if 'FROM bairros WHERE id' in self.consulta:
                return {'id': 10}
            if self.consulta.startswith('SELECT u.id, u.email'):
                email, telefone, usuario_id = dados_atualizados['usuario']
                nome, area, bairro_id, _ = dados_atualizados['candidato']
                return {
                    'id': usuario_id,
                    'nome': nome,
                    'email': email,
                    'telefone': telefone,
                    'area_interesse': area,
                    'cidade_id': 1,
                    'cidade': 'Guarabira',
                    'bairro_id': bairro_id,
                    'bairro': 'Centro',
                }
            return None

    class Connection:
        def __enter__(self):
            return self

        def __exit__(self, *_):
            return False

        def cursor(self):
            return Cursor()

    monkeypatch.setattr(
        'app.routes.auth_routes.get_db_connection',
        lambda: Connection(),
    )
    token = gerar_token(7, 'candidato')

    resposta = client.put(
        '/auth/perfil',
        headers={'Authorization': f'Bearer {token}'},
        json={
            'nome': 'Juan Nicolas',
            'email': 'juan.novo@email.com',
            'telefone': '(83) 98888-0000',
            'areaInteresse': 'comercio',
            'bairroId': 10,
        },
    )

    assert resposta.status_code == 200
    assert resposta.json['telefone'] == '83988880000'
    assert resposta.json['cidade'] == 'Guarabira'
    assert resposta.json['bairro'] == 'Centro'
    assert dados_atualizados['usuario'] == (
        'juan.novo@email.com', '83988880000', 7
    )
    assert dados_atualizados['candidato'] == (
        'Juan Nicolas', 'comercio', 10, 7
    )


def test_put_perfil_rejeita_telefone_invalido(client):
    token = gerar_token(7, 'candidato')

    resposta = client.put(
        '/auth/perfil',
        headers={'Authorization': f'Bearer {token}'},
        json={
            'nome': 'Juan Nicolas',
            'email': 'juan@email.com',
            'telefone': '123',
            'areaInteresse': 'comercio',
            'bairroId': 10,
        },
    )

    assert resposta.status_code == 400
    assert 'Telefone inválido' in resposta.json['erro']


def test_d21_json_raiz_lista(client):
    resposta = client.post(
        "/auth/login",
        data=json.dumps(["teste"]),
        content_type="application/json"
    )
    assert resposta.status_code == 400
    assert "erro" in resposta.json


def test_d21_json_malformado(client):
    resposta = client.post(
        "/auth/login",
        data='{"email":',
        content_type="application/json"
    )
    assert resposta.status_code == 400
    assert "erro" in resposta.json
def test_d5_put_titulo_com_tipo_invalido(client, token_empresa):
    resposta = client.put(
        "/vagas/999999",
        headers={"Authorization": f"Bearer {token_empresa}"},
        json={
            "titulo": 123,
            "descricao": "Descrição válida com mais de vinte caracteres",
            "requisitos": "Experiência",
            "area": "comercio",
            "contrato": "clt",
            "regime": "presencial",
            "turno": "integral",
            "bairroId": 1,
            "salario": None,
            "status": "aberta"
        }
    )

    assert resposta.status_code == 400
    assert "erro" in resposta.json


def test_d7_put_bairro_id_invalido(client, token_empresa):
    resposta = client.put(
        "/vagas/999999",
        headers={"Authorization": f"Bearer {token_empresa}"},
        json={
            "titulo": "Vaga de atendente",
            "descricao": "Descrição válida com mais de vinte caracteres",
            "requisitos": "Experiência",
            "area": "comercio",
            "contrato": "clt",
            "regime": "presencial",
            "turno": "integral",
            "bairroId": "abc",
            "salario": None,
            "status": "aberta"
        }
    )

    assert resposta.status_code == 400
    assert "erro" in resposta.json


def test_candidatar_nao_cria_candidatura_duplicada(client, monkeypatch):
    consultas = []

    class Cursor:
        consulta = ''

        def __enter__(self):
            return self

        def __exit__(self, *_):
            return False

        def execute(self, consulta, parametros=None):
            self.consulta = ' '.join(consulta.split())
            consultas.append(self.consulta)

        def fetchone(self):
            if self.consulta.startswith('SELECT status FROM vagas'):
                return {'status': 'aberta'}
            if self.consulta.startswith('SELECT id FROM candidaturas'):
                return {'id': 42}
            return None

    class Connection:
        def __enter__(self):
            return self

        def __exit__(self, *_):
            return False

        def cursor(self):
            return Cursor()

    monkeypatch.setattr(
        'app.routes.candidaturas.get_db_connection',
        lambda: Connection(),
    )
    token = gerar_token(7, 'candidato')

    resposta = client.post(
        '/vagas/12/candidaturas',
        headers={'Authorization': f'Bearer {token}'},
    )

    assert resposta.status_code == 409
    assert 'já se candidatou' in resposta.json['erro']
    assert not any(consulta.startswith('INSERT INTO candidaturas') for consulta in consultas)


def test_empresa_lista_apenas_uma_candidatura_ativa_por_vaga_e_candidato(
    client, monkeypatch, token_empresa
):
    consultas = []

    class Cursor:
        def __enter__(self):
            return self

        def __exit__(self, *_):
            return False

        def execute(self, consulta, parametros=None):
            consultas.append(' '.join(consulta.split()))

        def fetchall(self):
            return [{
                'id': 51,
                'vaga_id': 12,
                'status': 'enviada',
                'criado_em': datetime(2026, 12, 1, 10, 0),
                'candidato_nome': 'Candidato Teste',
                'curriculo_path': None,
                'cargo': 'Atendente',
                'bairro_nome': 'Centro',
            }]

    class Connection:
        def __enter__(self):
            return self

        def __exit__(self, *_):
            return False

        def cursor(self):
            return Cursor()

    monkeypatch.setattr(
        'app.routes.candidaturas.get_db_connection',
        lambda: Connection(),
    )

    resposta = client.get(
        '/empresa/candidaturas?vagaId=12&status=enviada',
        headers={'Authorization': f'Bearer {token_empresa}'},
    )

    assert resposta.status_code == 200
    assert len(resposta.json) == 1
    assert resposta.json[0]['status'] == 'enviada'
    assert 'DISTINCT ON (c.vaga_id, c.candidato_id)' in consultas[0]
    assert "status <> 'cancelada' AND status <> 'rejeitada'" in consultas[0]
    assert 'AND vaga_id = %s AND status = %s' in consultas[0]


def test_empresa_lista_todos_os_rejeitados_da_vaga_sem_deduplicar(
    client, monkeypatch, token_empresa
):
    consultas = []
    parametros_consulta = []

    class Cursor:
        def __enter__(self):
            return self

        def __exit__(self, *_):
            return False

        def execute(self, consulta, parametros=None):
            consultas.append(' '.join(consulta.split()))
            parametros_consulta.extend(parametros or [])

        def fetchall(self):
            return [
                {
                    'id': 51,
                    'vaga_id': 12,
                    'status': 'rejeitada',
                    'criado_em': datetime(2026, 12, 1, 10, 0),
                    'candidato_nome': 'Candidato Repetido',
                    'curriculo_path': None,
                    'cargo': 'Atendente',
                    'bairro_nome': 'Centro',
                },
                {
                    'id': 52,
                    'vaga_id': 12,
                    'status': 'rejeitada',
                    'criado_em': datetime(2026, 12, 2, 10, 0),
                    'candidato_nome': 'Candidato Repetido',
                    'curriculo_path': None,
                    'cargo': 'Atendente',
                    'bairro_nome': 'Centro',
                },
            ]

    class Connection:
        def __enter__(self):
            return self

        def __exit__(self, *_):
            return False

        def cursor(self):
            return Cursor()

    monkeypatch.setattr(
        'app.routes.candidaturas.get_db_connection',
        lambda: Connection(),
    )

    resposta = client.get(
        '/empresa/candidaturas?vagaId=12&status=rejeitada',
        headers={'Authorization': f'Bearer {token_empresa}'},
    )

    assert resposta.status_code == 200
    assert [item['id'] for item in resposta.json] == [51, 52]
    assert resposta.json[0]['candidatoNome'] == resposta.json[1]['candidatoNome']
    assert 'DISTINCT ON' not in consultas[0]
    assert "c.status = 'rejeitada'" in consultas[0]
    assert 'AND c.vaga_id = %s' in consultas[0]
    assert parametros_consulta[-1] == 12


def test_candidato_continua_vendo_rejeicao_sem_duplicar_vaga(client, monkeypatch):
    consultas = []

    class Cursor:
        def __enter__(self):
            return self

        def __exit__(self, *_):
            return False

        def execute(self, consulta, parametros=None):
            consultas.append(' '.join(consulta.split()))

        def fetchall(self):
            return [{
                'id': 51,
                'status': 'rejeitada',
                'criado_em': datetime(2026, 12, 1, 10, 0),
                'vaga_id': 12,
                'titulo': 'Atendente',
                'empresa_nome': 'Empresa Teste',
                'bairro_nome': 'Centro',
            }]

    class Connection:
        def __enter__(self):
            return self

        def __exit__(self, *_):
            return False

        def cursor(self):
            return Cursor()

    monkeypatch.setattr(
        'app.routes.candidaturas.get_db_connection',
        lambda: Connection(),
    )
    token = gerar_token(7, 'candidato')

    resposta = client.get(
        '/candidaturas/minhas',
        headers={'Authorization': f'Bearer {token}'},
    )

    assert resposta.status_code == 200
    assert len(resposta.json) == 1
    assert resposta.json[0]['status'] == 'rejeitada'
    assert 'DISTINCT ON (c.vaga_id)' in consultas[0]
    assert "WHERE status <> 'cancelada'" in consultas[0]


def test_detalhe_da_vaga_usa_status_mais_recente(client, monkeypatch):
    consultas = []
    vaga = {
        'id': 12,
        'titulo': 'Atendente',
        'descricao': 'Descrição da vaga',
        'requisitos': 'Experiência',
        'area': 'comercio',
        'contrato': 'clt',
        'regime': 'presencial',
        'turno': 'integral',
        'salario': 1500,
        'status': 'aberta',
        'empresa_id': 17,
        'empresa_nome': 'Empresa Teste',
        'bairro_id': 2,
        'bairro_nome': 'Centro',
    }

    class Cursor:
        consulta = ''

        def __enter__(self):
            return self

        def __exit__(self, *_):
            return False

        def execute(self, consulta, parametros=None):
            self.consulta = ' '.join(consulta.split())
            consultas.append(self.consulta)

        def fetchone(self):
            if self.consulta.startswith('SELECT v.id'):
                return vaga
            if self.consulta.startswith('SELECT id, status FROM candidaturas'):
                return {'id': 51, 'status': 'rejeitada'}
            return None

    class Connection:
        def __enter__(self):
            return self

        def __exit__(self, *_):
            return False

        def cursor(self):
            return Cursor()

    monkeypatch.setattr(
        'app.routes.vagas.get_db_connection',
        lambda: Connection(),
    )
    token = gerar_token(7, 'candidato')

    resposta = client.get(
        '/vagas/12',
        headers={'Authorization': f'Bearer {token}'},
    )

    assert resposta.status_code == 200
    assert resposta.json['minhaCandidatura'] == {
        'id': 51,
        'status': 'rejeitada',
    }
    assert 'ORDER BY criado_em DESC, id DESC LIMIT 1' in consultas[1]


def test_candidato_pode_cancelar_candidatura_rejeitada(client, monkeypatch):
    status_da_candidatura = 'rejeitada'

    class Cursor:
        consulta = ''
        parametros = ()

        def __enter__(self):
            return self

        def __exit__(self, *_):
            return False

        def execute(self, consulta, parametros=None):
            self.consulta = ' '.join(consulta.split())
            self.parametros = parametros or ()

        def fetchone(self):
            if self.consulta.startswith('UPDATE candidaturas'):
                if status_da_candidatura in self.parametros[2:]:
                    return {'id': 51}
                return None
            return {'status': status_da_candidatura}

    class Connection:
        def __enter__(self):
            return self

        def __exit__(self, *_):
            return False

        def cursor(self):
            return Cursor()

    monkeypatch.setattr(
        'app.routes.candidaturas.get_db_connection',
        lambda: Connection(),
    )
    token = gerar_token(7, 'candidato')

    resposta = client.post(
        '/candidaturas/51/cancelar',
        headers={'Authorization': f'Bearer {token}'},
    )

    assert resposta.status_code == 200
    assert resposta.json['status'] == 'cancelada'
