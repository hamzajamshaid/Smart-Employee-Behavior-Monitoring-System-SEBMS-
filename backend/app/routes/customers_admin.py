from flask import Blueprint, jsonify, current_app, request
from flask_jwt_extended import jwt_required, get_jwt_identity
from sqlalchemy import text
import secrets
import string

from app.routes.auth import hash_password

customers_admin_bp = Blueprint('customers_admin', __name__)


def _is_admin(session):
    from app.models import User
    user = session.query(User).filter_by(id=int(get_jwt_identity())).first()
    return bool(user and user.role == 'Admin')


def _generate_password(length=8):
    alphabet = string.ascii_letters + string.digits
    return ''.join(secrets.choice(alphabet) for _ in range(length))


@customers_admin_bp.route('/customers', methods=['GET'])
@jwt_required()
def list_customers():
    session = current_app.SessionLocal()
    try:
        if not _is_admin(session):
            return jsonify({'error': 'Only admins can view customers'}), 403
        rows = session.execute(text(
            "SELECT id, full_name, phone, email, is_active, created_at FROM customers ORDER BY id DESC"
        )).mappings().all()
        out = []
        for r in rows:
            d = dict(r)
            d['created_at'] = d['created_at'].isoformat() if d['created_at'] else None
            out.append(d)
        return jsonify(out), 200
    finally:
        session.close()


@customers_admin_bp.route('/customers/<int:customer_id>/reset-password', methods=['PUT'])
@jwt_required()
def reset_customer_password(customer_id):
    body = request.get_json(silent=True) or {}
    custom_pw = (body.get('password') or '').strip()
    if custom_pw and len(custom_pw) < 6:
        return jsonify({'error': 'Password must be at least 6 characters'}), 400
    new_password = custom_pw or _generate_password()
    session = current_app.SessionLocal()
    try:
        if not _is_admin(session):
            return jsonify({'error': 'Only admins can reset passwords'}), 403
        exists = session.execute(text("SELECT id FROM customers WHERE id = :id"), {'id': customer_id}).first()
        if not exists:
            return jsonify({'error': 'Customer not found'}), 404
        session.execute(text("UPDATE customers SET password_hash = :h WHERE id = :id"),
                        {'h': hash_password(new_password), 'id': customer_id})
        session.commit()
        return jsonify({'id': customer_id, 'new_password': new_password}), 200
    finally:
        session.close()
