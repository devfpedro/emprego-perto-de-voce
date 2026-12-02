import os
from flask import Flask
from flask_cors import CORS
from werkzeug.exceptions import RequestEntityTooLarge

def create_app():
    app = Flask(__name__)
    CORS(app)
    app.config['MAX_CONTENT_LENGTH'] = 5 * 1024 * 1024 + 64 * 1024
    app.config['CURRICULOS_UPLOAD_DIR'] = os.path.abspath(
        os.path.join(app.root_path, '..', 'uploads')
    )

    from app.routes.auth_routes import auth_bp
    from app.routes.localidades import localidades_bp
    from app.routes.vagas import vagas_bp
    from app.routes.empresas import empresas_bp
    from app.routes.candidaturas import candidaturas_bp
    from app.routes.curriculos import curriculos_bp

    app.register_blueprint(auth_bp)
    app.register_blueprint(localidades_bp)
    app.register_blueprint(vagas_bp)
    app.register_blueprint(empresas_bp)
    app.register_blueprint(candidaturas_bp)
    app.register_blueprint(curriculos_bp)

    @app.errorhandler(RequestEntityTooLarge)
    def requisicao_muito_grande(_erro):
        return {'erro': 'O arquivo deve ter no máximo 5 MB.'}, 413

    @app.route('/saude', methods=['GET'])
    def saude():
        return {"ok": True}, 200

    return app