import datetime
import os
import uuid
from pathlib import Path

import jwt
from flask import Blueprint, current_app, jsonify, request, send_file, url_for
from app.auth import JWT_SECRET, token_requerido
from app.db import get_db_connection

curriculos_bp = Blueprint('curriculos', __name__)

TAMANHO_MAXIMO = 5 * 1024 * 1024
VALIDADE_LINK_DOWNLOAD = datetime.timedelta(minutes=15)


def _caminho_armazenamento(caminho_relativo):
    if not isinstance(caminho_relativo, str) or not caminho_relativo:
        return None

    raiz = Path(current_app.config['CURRICULOS_UPLOAD_DIR']).resolve()
    caminho = Path(caminho_relativo)
    if caminho.is_absolute():
        return None

    caminho_absoluto = (raiz / caminho).resolve()
    try:
        caminho_absoluto.relative_to(raiz)
    except ValueError:
        return None

    return caminho_absoluto


def _remover_arquivo_antigo(caminho_relativo, usuario_id):
    caminho = _caminho_armazenamento(caminho_relativo)
    if not caminho or not caminho.is_file():
        return

    pasta_usuario = Path(current_app.config['CURRICULOS_UPLOAD_DIR']).resolve() / 'curriculos' / str(usuario_id)
    try:
        caminho.relative_to(pasta_usuario)
    except ValueError:
        return

    try:
        caminho.unlink()
    except OSError:
        pass


def gerar_url_download_curriculo(candidatura_id, empresa_id):
    token = jwt.encode(
        {
            'purpose': 'curriculo_download',
            'candidatura_id': candidatura_id,
            'empresa_id': empresa_id,
            'exp': datetime.datetime.now(datetime.timezone.utc) + VALIDADE_LINK_DOWNLOAD,
        },
        JWT_SECRET,
        algorithm='HS256',
    )
    return url_for('curriculos.baixar_curriculo', token=token)


@curriculos_bp.route('/curriculos', methods=['GET'])
@token_requerido
def consultar_curriculo():
    usuario = request.usuario_logado
    if usuario.get('perfil') != 'candidato':
        return jsonify({'erro': 'Apenas candidatos podem consultar seus currículos.'}), 403

    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    'SELECT curriculo_path FROM candidatos WHERE usuario_id = %s;',
                    (usuario['id'],),
                )
                candidato = cur.fetchone()

        if not candidato:
            return jsonify({'erro': 'Candidato não encontrado.'}), 404

        return jsonify({
            'temCurriculo': bool(candidato['curriculo_path']),
            'nomeArquivo': 'curriculo.pdf' if candidato['curriculo_path'] else None,
        }), 200
    except Exception:
        return jsonify({'erro': 'Erro interno ao consultar currículo.'}), 500


@curriculos_bp.route('/curriculos', methods=['POST'])
@token_requerido
def enviar_curriculo():
    usuario = request.usuario_logado
    if usuario.get('perfil') != 'candidato':
        return jsonify({'erro': 'Apenas candidatos podem enviar currículos.'}), 403

    arquivo = request.files.get('arquivo')
    if not arquivo or not arquivo.filename:
        return jsonify({'erro': 'Envie um arquivo PDF no campo "arquivo".'}), 400

    if Path(arquivo.filename).suffix.lower() != '.pdf':
        return jsonify({'erro': 'O arquivo deve ter extensão PDF.'}), 400

    conteudo = arquivo.stream.read(TAMANHO_MAXIMO + 1)
    if len(conteudo) > TAMANHO_MAXIMO:
        return jsonify({'erro': 'O arquivo deve ter no máximo 5 MB.'}), 413
    if not conteudo.startswith(b'%PDF-') or b'%%EOF' not in conteudo[-1024:]:
        return jsonify({'erro': 'O arquivo enviado não é um PDF válido.'}), 400

    try:
        usuario_id = int(usuario['id'])
    except (KeyError, TypeError, ValueError):
        return jsonify({'erro': 'Token de candidato inválido.'}), 401

    nome_arquivo = f'{uuid.uuid4().hex}.pdf'
    caminho_relativo = Path('curriculos') / str(usuario_id) / nome_arquivo
    caminho_absoluto = _caminho_armazenamento(str(caminho_relativo))
    caminho_antigo = None

    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    'SELECT curriculo_path FROM candidatos WHERE usuario_id = %s FOR UPDATE;',
                    (usuario_id,),
                )
                candidato = cur.fetchone()
                if not candidato:
                    return jsonify({'erro': 'Candidato não encontrado.'}), 404

                caminho_antigo = candidato['curriculo_path']
                caminho_absoluto.parent.mkdir(parents=True, exist_ok=True)
                with caminho_absoluto.open('xb') as arquivo_destino:
                    arquivo_destino.write(conteudo)

                cur.execute(
                    'UPDATE candidatos SET curriculo_path = %s WHERE usuario_id = %s;',
                    (str(caminho_relativo), usuario_id),
                )
                conn.commit()
    except Exception:
        try:
            if caminho_absoluto.exists():
                caminho_absoluto.unlink()
        except OSError:
            pass
        return jsonify({'erro': 'Erro interno ao salvar currículo.'}), 500

    if caminho_antigo and caminho_antigo != str(caminho_relativo):
        _remover_arquivo_antigo(caminho_antigo, usuario_id)

    return jsonify({
        'mensagem': 'Currículo enviado com sucesso.',
        'nomeArquivo': os.path.basename(arquivo.filename),
    }), 201


@curriculos_bp.route('/curriculos/download/<token>', methods=['GET'])
def baixar_curriculo(token):
    try:
        dados = jwt.decode(token, JWT_SECRET, algorithms=['HS256'])
    except jwt.ExpiredSignatureError:
        return jsonify({'erro': 'O link para o currículo expirou.'}), 401
    except jwt.InvalidTokenError:
        return jsonify({'erro': 'Link para currículo inválido.'}), 401

    if dados.get('purpose') != 'curriculo_download':
        return jsonify({'erro': 'Link para currículo inválido.'}), 401

    candidatura_id = dados.get('candidatura_id')
    empresa_id = dados.get('empresa_id')
    if not isinstance(candidatura_id, int) or not isinstance(empresa_id, int):
        return jsonify({'erro': 'Link para currículo inválido.'}), 401

    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    '''
                    SELECT cand.curriculo_path
                    FROM candidaturas c
                    JOIN vagas v ON c.vaga_id = v.id
                    JOIN candidatos cand ON c.candidato_id = cand.usuario_id
                    WHERE c.id = %s AND v.empresa_id = %s;
                    ''',
                    (candidatura_id, empresa_id),
                )
                candidatura = cur.fetchone()

        if not candidatura or not candidatura['curriculo_path']:
            return jsonify({'erro': 'Currículo não encontrado para esta candidatura.'}), 404

        caminho = _caminho_armazenamento(candidatura['curriculo_path'])
        if not caminho or not caminho.is_file():
            return jsonify({'erro': 'Currículo não encontrado.'}), 404

        return send_file(
            caminho,
            mimetype='application/pdf',
            as_attachment=True,
            download_name='curriculo.pdf',
            max_age=0,
        )
    except Exception:
        return jsonify({'erro': 'Erro interno ao buscar currículo.'}), 500