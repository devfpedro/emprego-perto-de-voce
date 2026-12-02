import json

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
