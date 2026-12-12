from flask import Flask, request, make_response
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from dotenv import load_dotenv
import os
from datetime import timedelta
import logging

load_dotenv()

Base = declarative_base()
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def create_app():
    app = Flask(__name__)
    
    secret_key = os.getenv('SECRET_KEY', 'dev-secret-key-change-in-production')
    jwt_secret = os.getenv('JWT_SECRET_KEY', 'dev-jwt-secret-change-in-production')
    
    app.config['SECRET_KEY'] = secret_key
    app.config['JWT_SECRET_KEY'] = jwt_secret
    app.config['JWT_ACCESS_TOKEN_EXPIRES'] = timedelta(days=30)
    
    database_url = os.getenv('DATABASE_URL')
    if not database_url:
        raise ValueError("DATABASE_URL not set")
    
    app.config['SQLALCHEMY_DATABASE_URI'] = database_url
    app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
    
    CORS(app, 
         origins=["http://localhost:5173", "http://localhost:5174", "http://127.0.0.1:5173", "http://127.0.0.1:5174"],
         allow_headers=["Content-Type", "Authorization"],
         methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"]
    )
    
    @app.before_request
    def handle_preflight():
        if request.method == "OPTIONS":
            return make_response('', 200)
    
    JWTManager(app)
    logger.info("✅ JWT initialized")
    
    try:
        engine = create_engine(database_url, echo=False)
        SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)
        app.engine = engine
        app.SessionLocal = SessionLocal
        logger.info("✅ Database connection configured")
    except Exception as e:
        logger.error(f"❌ DB error: {str(e)}")
        raise
    
    try:
        from app.routes.auth import auth_bp
        from app.routes.employees import employees_bp
        from app.routes.dashboard import dashboard_bp
        from app.routes.alerts import alerts_bp
        from app.routes.tickets import tickets_bp
        from app.routes.appointments import appointments_bp
        from app.routes.meetings import meetings_bp
        from app.routes.attendance import attendance_bp
        from app.routes.interactions import interactions_bp
        from app.routes.batch import batch_bp
        from app.routes.simulate import simulate_bp
        
        app.register_blueprint(auth_bp)
        app.register_blueprint(employees_bp, url_prefix='/api')
        app.register_blueprint(dashboard_bp, url_prefix='/api')
        app.register_blueprint(alerts_bp, url_prefix='/api')
        app.register_blueprint(tickets_bp, url_prefix='/api')
        app.register_blueprint(appointments_bp, url_prefix='/api')
        app.register_blueprint(meetings_bp, url_prefix='/api')
        app.register_blueprint(attendance_bp, url_prefix='/api')
        app.register_blueprint(interactions_bp, url_prefix='/api')
        app.register_blueprint(batch_bp, url_prefix='/api')
        app.register_blueprint(simulate_bp, url_prefix='/api')
        from app.routes.sensor import sensor_bp
        app.register_blueprint(sensor_bp, url_prefix='/api')
        from app.routes.counter import counter_bp
        app.register_blueprint(counter_bp, url_prefix='/api')
        from app.routes.feedback import feedback_api_bp
        app.register_blueprint(feedback_api_bp, url_prefix='/api')
        from app.routes.settings import settings_bp
        from app.routes.score_breakdown import score_breakdown_bp
        app.register_blueprint(settings_bp, url_prefix='/api')
        app.register_blueprint(score_breakdown_bp, url_prefix='/api')
        from app.routes.reports import reports_bp
        app.register_blueprint(reports_bp, url_prefix='/api')
        from app.routes.interaction_export import interaction_export_bp
        app.register_blueprint(interaction_export_bp, url_prefix='/api')
        from app.routes.customers_admin import customers_admin_bp
        app.register_blueprint(customers_admin_bp, url_prefix='/api')
        
        logger.info("✅ All routes registered")
    except ImportError as e:
        logger.error(f"❌ Routes error: {str(e)}")
        raise
    
    return app
