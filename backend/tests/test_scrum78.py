import pytest
from werkzeug.security import generate_password_hash

from app import create_app, limite_login
from app.routes import auth_routes

SENHA = 'Teste@1234'
EMAIL = 'candidato@teste.com'
ERRO_CREDENCIAIS = {'erro': 'E-mail ou senha inválidos.'}
ERRO_LIMITE = {'erro': 'Muitas tentativas de login. Aguarde alguns minutos e tente novamente.'}
HASH = generate_password_hash(SENHA)


@pytest.fixture
def banco(monkeypatch):
    estado = {'fora_do_ar': False}

    class Cursor:
        consulta = ''
        parametros = ()

        def __enter__(self):
            return self

        def __exit__(self, *_):
            return False

        def execute(self, consulta, parametros=None):
            self.consulta = ' '.join(consulta.split())
            self.parametros = parametros

        def fetchone(self):
            if 'FROM usuarios' in self.consulta:
                if self.parametros[0] != EMAIL:
                    return None
                return {'id': 1, 'perfil': 'candidato', 'email': EMAIL, 'senha_hash': HASH}
            return {'nome': 'Candidato'}

    class Conexao:
        def __enter__(self):
            return self

        def __exit__(self, *_):
            return False

        def cursor(self):
            return Cursor()

    def conectar():
        if estado['fora_do_ar']:
            raise RuntimeError('banco fora do ar')
        return Conexao()

    monkeypatch.setattr('app.routes.auth_routes.get_db_connection', conectar)
    return estado


def _login(client, email=EMAIL, senha=SENHA, ip='10.0.0.1'):
    return client.post(
        '/auth/login',
        json={'email': email, 'senha': senha},
        environ_base={'REMOTE_ADDR': ip},
    )


def _falhar(client, vezes, **dados):
    for _ in range(vezes):
        assert _login(client, senha='errada123', **dados).status_code == 401


def test_sexta_tentativa_apos_cinco_falhas_responde_429(client, banco):
    _falhar(client, 5)

    resposta = _login(client)

    assert resposta.status_code == 429
    assert resposta.json == ERRO_LIMITE
    assert 0 < int(resposta.headers['Retry-After']) <= 300


def test_limite_vale_por_email_e_ip(client, banco):
    _falhar(client, 5)

    assert _login(client, ip='10.0.0.2').status_code == 200
    assert _login(client, email='outro@teste.com').status_code == 401
    assert _login(client, email=EMAIL.upper()).status_code == 429


def test_login_correto_zera_a_contagem(client, banco):
    _falhar(client, 4)
    assert _login(client).status_code == 200
    _falhar(client, 5)


def test_logins_corretos_nao_sao_limitados(client, banco):
    for _ in range(12):
        assert _login(client).status_code == 200


def test_erro_interno_nao_conta_como_tentativa(client, banco):
    banco['fora_do_ar'] = True
    for _ in range(8):
        assert _login(client).status_code == 500

    banco['fora_do_ar'] = False
    assert _login(client).status_code == 200


def test_bloqueio_termina_depois_da_janela():
    agora = [0.0]
    limite = limite_login.LimiteLogin(relogio=lambda: agora[0])
    for _ in range(limite_login.MAX_FALHAS):
        assert limite.registrar('a') is None

    agora[0] = 299.0
    assert limite.registrar('a') == 1
    agora[0] = 300.0
    assert limite.registrar('a') is None


@pytest.mark.parametrize('email', [EMAIL, 'ninguem@teste.com'])
def test_hash_e_comparado_exista_ou_nao_o_email(client, banco, monkeypatch, email):
    comparados = []
    original = auth_routes.check_password_hash

    def registrar(hash_senha, senha):
        comparados.append(hash_senha)
        return original(hash_senha, senha)

    monkeypatch.setattr(auth_routes, 'check_password_hash', registrar)

    resposta = _login(client, email=email, senha='errada123')

    assert resposta.status_code == 401
    assert resposta.json == ERRO_CREDENCIAIS
    assert len(comparados) == 1
    assert comparados[0].split('$')[0] == HASH.split('$')[0]


def _origem_liberada(cliente, origem):
    resposta = cliente.get('/saude', headers={'Origin': origem})
    assert resposta.status_code == 200
    return resposta.headers.get('Access-Control-Allow-Origin')


def test_cors_padrao_libera_so_o_desenvolvimento(monkeypatch):
    monkeypatch.delenv('CORS_ORIGINS', raising=False)
    cliente = create_app().test_client()

    assert _origem_liberada(cliente, 'http://localhost:8081') == 'http://localhost:8081'
    assert _origem_liberada(cliente, 'http://site-qualquer.com') is None


def test_cors_usa_as_origens_da_variavel_de_ambiente(monkeypatch):
    monkeypatch.setenv('CORS_ORIGINS', 'https://app.exemplo.com, http://192.168.0.10:8081')
    cliente = create_app().test_client()

    assert _origem_liberada(cliente, 'https://app.exemplo.com') == 'https://app.exemplo.com'
    assert _origem_liberada(cliente, 'http://192.168.0.10:8081') == 'http://192.168.0.10:8081'
    assert _origem_liberada(cliente, 'http://localhost:8081') is None
