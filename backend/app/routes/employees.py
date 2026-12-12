from flask import Blueprint, jsonify, current_app, request
from flask_jwt_extended import jwt_required, get_jwt_identity
from sqlalchemy import func
from datetime import datetime, timedelta
import hashlib
import random
import string

employees_bp = Blueprint('employees', __name__)


def _r1(v):
    """Round to 1 dp, passing None through (gated or missing scores are not zero)."""
    return None if v is None else round(v, 1)

def _admin_only():
    """Refuse unless the token carries the Admin role (checked before any DB access)."""
    from flask_jwt_extended import get_jwt
    if get_jwt().get('role') != 'Admin':
        return jsonify({'error': 'Admin role required'}), 403
    return None


def generate_employee_code():
    return 'EMP' + ''.join(random.choices(string.digits, k=3))

def generate_password(length=8):
    chars = string.ascii_letters + string.digits
    return ''.join(random.choices(chars, k=length))

def hash_pw(pw):
    from werkzeug.security import generate_password_hash
    return generate_password_hash(pw)

# ============================================================================
# ADD EMPLOYEE
# ============================================================================

@employees_bp.route('/employees', methods=['POST'])
@jwt_required()
def add_employee():
    denied = _admin_only()
    if denied:
        return denied
    try:
        identity = get_jwt_identity()
        user_id = int(identity)
        
        from app.models import User, Employee
        session = current_app.SessionLocal()
        
        try:
            user = session.query(User).filter_by(id=user_id).first()
            if not user or user.role != 'Admin':
                return jsonify({'error': 'Only admins can add employees'}), 403
            
            data = request.get_json()
            if not data:
                return jsonify({'error': 'Request body required'}), 400
            
            name = data.get('name', '').strip()
            counter_id = data.get('counter_id')
            
            if not name:
                return jsonify({'error': 'Name required'}), 400
            
            if counter_id is None:
                return jsonify({'error': 'counter_id required'}), 400
            
            email = data.get('email', '').strip() if data.get('email') else None
            phone = data.get('phone', '').strip() if data.get('phone') else None
            
            employee_code = generate_employee_code()
            while session.query(Employee).filter_by(employee_code=employee_code).first():
                employee_code = generate_employee_code()
            
            custom_pw = (data.get('password') or '').strip()
            if custom_pw and len(custom_pw) < 6:
                return jsonify({'error': 'Password must be at least 6 characters'}), 400
            password = custom_pw or generate_password()
            
            employee = Employee(
                name=name,
                counter_id=counter_id,
                status='Active',
                employee_code=employee_code,
                password_hash=hash_pw(password),
                email=email,
                phone=phone
            )
            
            session.add(employee)
            session.commit()
            
            return jsonify({
                'id': employee.id,
                'name': employee.name,
                'employee_code': employee_code,
                'password': password,
                'counter_id': employee.counter_id,
                'status': employee.status,
                'message': 'Employee created successfully. Save credentials!'
            }), 201
        
        finally:
            session.close()
    
    except Exception as e:
        return jsonify({'error': f'Server error: {str(e)}'}), 500

# ============================================================================
# GET ALL EMPLOYEES
# ============================================================================

@employees_bp.route('/employees', methods=['GET'])
@jwt_required()
def get_employees():
    denied = _admin_only()
    if denied:
        return denied
    try:
        identity = get_jwt_identity()
        user_id = int(identity)
        
        session = current_app.SessionLocal()
        
        try:
            from app.models import Employee, BehavioralScore, Interaction, User
            
            user = session.query(User).filter_by(id=user_id).first()
            if not user or user.role != 'Admin':
                return jsonify({'error': 'Only admins can view employees'}), 403
            
            employees = session.query(Employee).filter(Employee.status != 'Deleted').all()
            
            employees_data = []
            for e in employees:
                thirty_days_ago = datetime.utcnow() - timedelta(days=30)
                avg_score = session.query(func.avg(BehavioralScore.unified_score)).filter(
                    BehavioralScore.employee_id == e.id,
                    BehavioralScore.date >= thirty_days_ago
                ).scalar()
                
                total_interactions = session.query(func.count(Interaction.id)).filter_by(
                    employee_id=e.id
                ).scalar() or 0
                
                employees_data.append({
                    'id': e.id,
                    'name': e.name,
                    'counter_id': e.counter_id,
                    'status': e.status,
                    'employee_code': e.employee_code,
                    'email': e.email,
                    'phone': e.phone,
                    'hire_date': e.hire_date.isoformat() if e.hire_date else None,
                    'unified_score': _r1(float(avg_score)) if avg_score is not None else None,
                    'total_interactions': total_interactions
                })
            
            return jsonify(employees_data), 200
        
        finally:
            session.close()
    
    except Exception as e:
        return jsonify({'error': f'Server error: {str(e)}'}), 500

# ============================================================================
# GET EMPLOYEE DETAIL
# ============================================================================

@employees_bp.route('/employees/<int:employee_id>', methods=['GET'])
@jwt_required()
def get_employee_detail(employee_id):
    denied = _admin_only()
    if denied:
        return denied
    try:
        identity = get_jwt_identity()
        user_id = int(identity)
        
        session = current_app.SessionLocal()
        
        try:
            from app.models import Employee, BehavioralScore, Interaction, User
            
            user = session.query(User).filter_by(id=user_id).first()
            if not user or user.role != 'Admin':
                return jsonify({'error': 'Only admins can view employee details'}), 403
            
            employee = session.query(Employee).filter_by(id=employee_id).first()
            
            if not employee:
                return jsonify({'error': 'Employee not found'}), 404
            
            sixty_days_ago = datetime.utcnow() - timedelta(days=60)
            scores = session.query(BehavioralScore).filter(
                BehavioralScore.employee_id == employee_id,
                BehavioralScore.date >= sixty_days_ago
            ).order_by(BehavioralScore.date.asc()).all()
            
            trend = []
            for s in scores:
                trend.append({
                    'date': s.date.strftime('%Y-%m-%d') if s.date else None,
                    'score': _r1(s.unified_score)
                })
            
            thirty_days_ago = datetime.utcnow() - timedelta(days=30)
            recent = [s.unified_score for s in scores
                      if s.date and s.date >= thirty_days_ago and s.unified_score is not None]
            latest_score = _r1(sum(recent) / len(recent)) if recent else None
            def _avg_of(vals):
                vals = [v for v in vals if v is not None]
                return _r1(sum(vals) / len(vals)) if vals else None
            avg_presence = _avg_of([s.presence_score for s in scores])
            avg_emotion = _avg_of([s.emotion_score for s in scores])
            avg_response = _avg_of([s.response_score for s in scores])
            avg_feedback = _avg_of([s.feedback_score / 20 if s.feedback_score is not None else None for s in scores])
            
            return jsonify({
                'id': employee.id,
                'name': employee.name,
                'counter_id': employee.counter_id,
                'status': employee.status,
                'employee_code': employee.employee_code,
                'email': employee.email,
                'phone': employee.phone,
                'hire_date': employee.hire_date.isoformat() if employee.hire_date else None,
                'unified_score': latest_score,
                'avg_presence': avg_presence,
                'avg_emotion': avg_emotion,
                'avg_response': avg_response,
                'avg_feedback': avg_feedback,
                'trend': trend
            }), 200
        
        finally:
            session.close()
    
    except Exception as e:
        return jsonify({'error': f'Server error: {str(e)}'}), 500

# ============================================================================
# UPDATE EMPLOYEE STATUS
# ============================================================================

@employees_bp.route('/employees/<int:employee_id>/status', methods=['PUT'])
@jwt_required()
def update_employee_status(employee_id):
    denied = _admin_only()
    if denied:
        return denied
    try:
        identity = get_jwt_identity()
        user_id = int(identity)
        
        session = current_app.SessionLocal()
        
        try:
            from app.models import Employee, User
            
            user = session.query(User).filter_by(id=user_id).first()
            if not user or user.role != 'Admin':
                return jsonify({'error': 'Only admins can update status'}), 403
            
            data = request.get_json()
            if not data:
                return jsonify({'error': 'Request body required'}), 400
            
            status = data.get('status', '').strip()
            
            if not status:
                return jsonify({'error': 'Status required'}), 400
            
            valid_statuses = ['Active', 'Inactive', 'On Leave']
            if status not in valid_statuses:
                return jsonify({'error': f'Invalid status'}), 400
            
            employee = session.query(Employee).filter_by(id=employee_id).first()
            
            if not employee:
                return jsonify({'error': 'Employee not found'}), 404
            
            employee.status = status
            session.commit()
            
            return jsonify({
                'id': employee.id,
                'name': employee.name,
                'status': employee.status,
                'message': f'Status updated to {status}'
            }), 200
        
        finally:
            session.close()
    
    except Exception as e:
        return jsonify({'error': f'Server error: {str(e)}'}), 500

# ============================================================================
# RESET PASSWORD
# ============================================================================

@employees_bp.route('/employees/<int:employee_id>/reset-password', methods=['PUT'])
@jwt_required()
def reset_employee_password(employee_id):
    denied = _admin_only()
    if denied:
        return denied
    try:
        identity = get_jwt_identity()
        user_id = int(identity)
        
        session = current_app.SessionLocal()
        
        try:
            from app.models import Employee, User
            
            user = session.query(User).filter_by(id=user_id).first()
            if not user or user.role != 'Admin':
                return jsonify({'error': 'Only admins can reset passwords'}), 403
            
            employee = session.query(Employee).filter_by(id=employee_id).first()
            
            if not employee:
                return jsonify({'error': 'Employee not found'}), 404
            
            body = request.get_json(silent=True) or {}
            custom_pw = (body.get('password') or '').strip()
            if custom_pw and len(custom_pw) < 6:
                return jsonify({'error': 'Password must be at least 6 characters'}), 400
            new_password = custom_pw or generate_password()
            new_code = (body.get('employee_code') or '').strip()
            if new_code and new_code != employee.employee_code:
                taken = session.query(Employee).filter(Employee.employee_code == new_code, Employee.id != employee.id).first()
                if taken:
                    return jsonify({'error': 'Employee code already in use'}), 409
                employee.employee_code = new_code
            new_status = (body.get('status') or '').strip()
            if new_status:
                if new_status not in ('Active', 'Inactive', 'On Leave'):
                    return jsonify({'error': 'Invalid status'}), 400
                employee.status = new_status
            employee.password_hash = hash_pw(new_password)
            session.commit()
            
            return jsonify({
                'id': employee.id,
                'name': employee.name,
                'new_password': new_password,
                'employee_code': employee.employee_code,
                'status': employee.status,
                'message': 'Password reset successfully!'
            }), 200
        
        finally:
            session.close()
    
    except Exception as e:
        return jsonify({'error': f'Server error: {str(e)}'}), 500

# ============================================================================
# DELETE EMPLOYEE
# ============================================================================

@employees_bp.route('/employees/<int:employee_id>', methods=['PUT'])
@jwt_required()
def update_employee(employee_id):
    denied = _admin_only()
    if denied:
        return denied
    try:
        data = request.get_json(silent=True) or {}
        session = current_app.SessionLocal()
        try:
            from app.models import Employee
            employee = session.query(Employee).filter_by(id=employee_id).first()
            if not employee:
                return jsonify({'error': 'Employee not found'}), 404
            name = (data.get('name') or '').strip()
            if not name:
                return jsonify({'error': 'Name is required'}), 400
            employee.name = name
            employee.counter_id = int(data.get('counter_id') or employee.counter_id)
            employee.email = (data.get('email') or '').strip() or None
            employee.phone = (data.get('phone') or '').strip() or None
            session.commit()
            return jsonify({'id': employee.id, 'name': employee.name, 'message': 'Employee updated'}), 200
        finally:
            session.close()
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@employees_bp.route('/employees/<int:employee_id>', methods=['DELETE'])
@jwt_required()
def delete_employee(employee_id):
    denied = _admin_only()
    if denied:
        return denied
    try:
        identity = get_jwt_identity()
        user_id = int(identity)
        
        session = current_app.SessionLocal()
        
        try:
            from app.models import Employee, User
            
            user = session.query(User).filter_by(id=user_id).first()
            if not user or user.role != 'Admin':
                return jsonify({'error': 'Only admins can delete employees'}), 403
            
            employee = session.query(Employee).filter_by(id=employee_id).first()
            
            if not employee:
                return jsonify({'error': 'Employee not found'}), 404
            
            employee.status = 'Deleted'
            session.commit()
            
            return jsonify({
                'id': employee.id,
                'name': employee.name,
                'message': 'Employee marked as inactive'
            }), 200
        
        finally:
            session.close()
    
    except Exception as e:
        return jsonify({'error': f'Server error: {str(e)}'}), 500