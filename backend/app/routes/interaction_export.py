import csv
import io

from flask import Blueprint, Response, current_app, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from sqlalchemy import text

from app.config.constants import FRAME_SAMPLING_RATE, VIDEO_FRAME_RATE

interaction_export_bp = Blueprint('interaction_export', __name__)

COLUMNS = ['interaction_id', 'employee_code', 'employee_name', 'session_start',
           'presence_score', 'arrival_at', 'first_speak_at', 'response_seconds',
           'response_status', 'frame_sampling_rate', 'video_fps']


def _is_admin(session):
    from app.models import User
    user = session.query(User).filter_by(id=int(get_jwt_identity())).first()
    return bool(user and user.role == 'Admin')


def _fmt(value):
    if value is None:
        return ''
    if hasattr(value, 'isoformat'):
        return value.isoformat()
    return value


@interaction_export_bp.route('/export/interactions.csv', methods=['GET'])
@jwt_required()
def export_interactions_csv():
    session = current_app.SessionLocal()
    try:
        if not _is_admin(session):
            return jsonify({'error': 'Only admins can export'}), 403
        rows = session.execute(text("""
            SELECT i.id AS interaction_id, e.employee_code, e.name AS employee_name,
                   i.start_timestamp AS session_start, bs.presence_score,
                   rt.arrival_at, rt.response_at AS first_speak_at,
                   rt.response_seconds, rt.status AS response_status
            FROM interactions i
            LEFT JOIN employees e ON e.id = i.employee_id
            LEFT JOIN behavioral_scores bs ON bs.interaction_id = i.id
            LEFT JOIN response_time_records rt ON rt.interaction_id = i.id
            ORDER BY i.id
        """)).mappings().all()

        buf = io.StringIO()
        writer = csv.DictWriter(buf, fieldnames=COLUMNS)
        writer.writeheader()
        for r in rows:
            record = {k: _fmt(r.get(k)) for k in COLUMNS}
            record['frame_sampling_rate'] = FRAME_SAMPLING_RATE
            record['video_fps'] = VIDEO_FRAME_RATE
            writer.writerow(record)

        return Response(buf.getvalue(), mimetype='text/csv',
                        headers={'Content-Disposition': 'attachment; filename=interactions_export.csv'})
    finally:
        session.close()
