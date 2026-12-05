from flask import Blueprint, request, jsonify, current_app
from app.auth import token_requerido
from app.db import get_db_connection
from app.utils import iso_utc
from app.routes.curriculos import gerar_url_download_curriculo
from app.validators import (
    STATUS_CANDIDATURA_CANCELAVEIS,
    STATUS_CANDIDATURA_EMPRESA_VALIDOS,
    STATUS_CANDIDATURA_FINAIS,
)

candidaturas_bp = Blueprint('candidaturas', __name__)

ERRO_JA_CANDIDATADO = 'Você já se candidatou a esta vaga.'
ERRO_VAGA_INDISPONIVEL = 'Esta vaga não está aberta para candidaturas.'
ERROS_STATUS_FINAL = {
    'cancelada': 'Esta candidatura foi cancelada pelo candidato e não pode ser reaberta.',
    'rejeitada': 'Esta candidatura foi rejeitada e não pode mudar de status.',
    'encerrada': 'Esta candidatura foi encerrada e não pode mudar de status.',
}

@candidaturas_bp.route('/vagas/<int:vaga_id>/candidaturas', methods=['POST'])
@token_requerido
def candidatar(vaga_id):
    usuario = request.usuario_logado
    if usuario['perfil'] != 'candidato':
        return jsonify({'erro': 'Apenas candidatos podem se candidatar a vagas.'}), 403

    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT status FROM vagas WHERE id = %s FOR UPDATE;", (vaga_id,))
                vaga = cur.fetchone()
                
                if not vaga:
                    return jsonify({'erro': 'Vaga não encontrada.'}), 404
                if vaga['status'] != 'aberta':
                    return jsonify({'erro': ERRO_VAGA_INDISPONIVEL}), 409

                cur.execute("""
                    SELECT id
                    FROM candidaturas
                    WHERE vaga_id = %s AND candidato_id = %s
                      AND status <> 'cancelada'
                    ORDER BY criado_em DESC, id DESC
                    LIMIT 1;
                """, (vaga_id, usuario['id']))
                candidatura_existente = cur.fetchone()
                if candidatura_existente:
                    return jsonify({'erro': ERRO_JA_CANDIDATADO}), 409

                cur.execute("""
                    INSERT INTO candidaturas (vaga_id, candidato_id, status)
                    VALUES (%s, %s, 'enviada')
                    RETURNING id;
                """, (vaga_id, usuario['id']))
                candidatura_id = cur.fetchone()['id']
                conn.commit()

        return jsonify({
            'id': candidatura_id,
            'vagaId': vaga_id,
            'status': 'enviada'
        }), 201
    except Exception as e:
        if 'uq_candidaturas_vaga_candidato' in str(e):
            return jsonify({'erro': ERRO_JA_CANDIDATADO}), 409
        return jsonify({'erro': 'Erro interno ao registrar candidatura.'}), 500


@candidaturas_bp.route('/candidaturas/<int:candidatura_id>/cancelar', methods=['POST'])
@token_requerido
def cancelar_candidatura(candidatura_id):
    usuario = request.usuario_logado
    if usuario['perfil'] != 'candidato':
        return jsonify({'erro': 'Apenas candidatos podem cancelar candidaturas.'}), 403

    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                status_cancelaveis = tuple(STATUS_CANDIDATURA_CANCELAVEIS)
                marcadores = ', '.join(['%s'] * len(status_cancelaveis))
                cur.execute(f"""
                    UPDATE candidaturas
                    SET status = 'cancelada', atualizado_em = CURRENT_TIMESTAMP
                    WHERE id = %s AND candidato_id = %s
                      AND status IN ({marcadores})
                    RETURNING id;
                """, (candidatura_id, usuario['id'], *status_cancelaveis))
                candidatura = cur.fetchone()

                if not candidatura:
                    cur.execute("""
                        SELECT status
                        FROM candidaturas
                        WHERE id = %s AND candidato_id = %s;
                    """, (candidatura_id, usuario['id']))
                    existente = cur.fetchone()

                    if not existente:
                        return jsonify({'erro': 'Candidatura não encontrada.'}), 404
                    return jsonify({'erro': 'Esta candidatura não pode mais ser cancelada.'}), 409

                conn.commit()

        return jsonify({
            'id': candidatura_id,
            'status': 'cancelada',
            'mensagem': 'Candidatura cancelada com sucesso.'
        }), 200
    except Exception:
        return jsonify({'erro': 'Erro interno ao cancelar candidatura.'}), 500


@candidaturas_bp.route('/candidaturas/minhas', methods=['GET'])
@token_requerido
def minhas_candidaturas():
    usuario = request.usuario_logado
    if usuario['perfil'] != 'candidato':
        return jsonify({'erro': 'Acesso negado.'}), 403

    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("""
                    SELECT *
                    FROM (
                        SELECT DISTINCT ON (c.vaga_id)
                               c.id, c.status, c.criado_em,
                               v.id AS vaga_id, v.titulo,
                               e.nome AS empresa_nome,
                               b.nome AS bairro_nome
                        FROM candidaturas c
                        JOIN vagas v ON c.vaga_id = v.id
                        JOIN empresas e ON v.empresa_id = e.usuario_id
                        JOIN bairros b ON v.bairro_id = b.id
                        WHERE c.candidato_id = %s
                        ORDER BY c.vaga_id, c.criado_em DESC, c.id DESC
                    ) candidatura_atual
                    WHERE status <> 'cancelada'
                    ORDER BY criado_em DESC;
                """, (usuario['id'],))
                registros = cur.fetchall()

        minhas = []
        for reg in registros:
            minhas.append({
                "id": reg['id'],
                "vaga": {"id": reg['vaga_id'], "titulo": reg['titulo']},
                "empresa": reg['empresa_nome'],
                "bairro": reg['bairro_nome'],
                "data": iso_utc(reg['criado_em']),
                "status": reg['status']
            })

        return jsonify(minhas), 200
    except Exception:
        return jsonify({'erro': 'Erro interno ao buscar inscrições.'}), 500


@candidaturas_bp.route('/empresa/candidaturas', methods=['GET'])
@token_requerido
def listar_candidaturas_empresa():
    usuario = request.usuario_logado
    if usuario['perfil'] != 'empresa':
        return jsonify({'erro': 'Acesso negado.'}), 403

    vaga_id = request.args.get('vagaId', type=int)
    status_filtro = request.args.get('status', '').lower()

    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                if status_filtro == 'rejeitada':
                    query = """
                        SELECT c.id, c.vaga_id, c.status, c.criado_em,
                               cand.nome AS candidato_nome, cand.curriculo_path,
                               v.titulo AS cargo,
                               b.nome AS bairro_nome
                        FROM candidaturas c
                        JOIN candidatos cand ON c.candidato_id = cand.usuario_id
                        JOIN vagas v ON c.vaga_id = v.id
                        JOIN bairros b ON cand.bairro_id = b.id
                        WHERE v.empresa_id = %s
                          AND c.status = 'rejeitada'
                    """
                    params = [usuario['id']]

                    if vaga_id:
                        query += " AND c.vaga_id = %s"
                        params.append(vaga_id)

                    query += " ORDER BY c.criado_em DESC, c.id DESC;"
                else:
                    query = """
                        SELECT *
                        FROM (
                            SELECT DISTINCT ON (c.vaga_id, c.candidato_id)
                                   c.id, c.vaga_id, c.status, c.criado_em,
                                   cand.nome AS candidato_nome, cand.curriculo_path,
                                   v.titulo AS cargo,
                                   b.nome AS bairro_nome
                            FROM candidaturas c
                            JOIN candidatos cand ON c.candidato_id = cand.usuario_id
                            JOIN vagas v ON c.vaga_id = v.id
                            JOIN bairros b ON cand.bairro_id = b.id
                            WHERE v.empresa_id = %s
                            ORDER BY c.vaga_id, c.candidato_id, c.criado_em DESC, c.id DESC
                        ) candidaturas_atuais
                        WHERE status <> 'cancelada'
                          AND status <> 'rejeitada'
                    """
                    params = [usuario['id']]

                    if vaga_id:
                        query += " AND vaga_id = %s"
                        params.append(vaga_id)
                    if status_filtro:
                        query += " AND status = %s"
                        params.append(status_filtro)

                    query += " ORDER BY criado_em DESC;"

                cur.execute(query, params)
                registros = cur.fetchall()

        resultado = []
        for reg in registros:
            resultado.append({
                "id": reg['id'],
                "vagaId": reg['vaga_id'],
                "candidatoNome": reg['candidato_nome'],
                "cargoPretendido": reg['cargo'],
                "bairro": reg['bairro_nome'],
                "dataCandidatura": iso_utc(reg['criado_em']),
                "status": reg['status'],
                "urlCurriculoPdf": (
                    gerar_url_download_curriculo(reg['id'], usuario['id'])
                    if reg['curriculo_path'] else None
                )
            })

        return jsonify(resultado), 200
    except Exception:
        current_app.logger.exception(
            'Erro ao listar candidaturas da empresa (status=%s, vaga_id=%s)',
            status_filtro,
            vaga_id,
        )
        return jsonify({'erro': 'Erro interno ao listar candidatos.'}), 500


@candidaturas_bp.route('/candidaturas/<int:candidatura_id>/status', methods=['PATCH'])
@token_requerido
def alterar_status_candidatura(candidatura_id):
    usuario = request.usuario_logado
    if usuario['perfil'] != 'empresa':
        return jsonify({'erro': 'Acesso negado.'}), 403

    data = request.get_json() or {}
    novo_status = str(data.get('status', '')).lower()

    if novo_status not in STATUS_CANDIDATURA_EMPRESA_VALIDOS:
        return jsonify({'erro': 'Status inválido fornecido.'}), 400

    try:
        with get_db_connection() as conn:
            with conn.cursor() as cur:
                cur.execute("""
                    SELECT v.empresa_id, c.status
                    FROM candidaturas c
                    JOIN vagas v ON c.vaga_id = v.id
                    WHERE c.id = %s
                    FOR UPDATE;
                """, (candidatura_id,))
                vinculo = cur.fetchone()

                if not vinculo:
                    return jsonify({'erro': 'Candidatura não encontrada.'}), 404
                if vinculo['empresa_id'] != usuario['id']:
                    return jsonify({'erro': 'Sua empresa não possui permissão para alterar esta candidatura.'}), 403
                status_atual = vinculo['status']
                # Repetir o status final atual é aceito; sair dele, não.
                if status_atual in STATUS_CANDIDATURA_FINAIS and novo_status != status_atual:
                    return jsonify({'erro': ERROS_STATUS_FINAL[status_atual]}), 409

                cur.execute("""
                    UPDATE candidaturas 
                    SET status = %s 
                    WHERE id = %s;
                """, (novo_status, candidatura_id))
                conn.commit()

        return jsonify({"mensagem": "Status da candidatura atualizado."}), 200
    except Exception:
        return jsonify({'erro': 'Erro interno ao atualizar status.'}), 500
    