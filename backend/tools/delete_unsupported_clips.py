"""Delete video files for unsupported-language clips. Keeps records, marks scores red-excluded."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from app import create_app
from app.models import BehavioralScore, Interaction

DELETE_IDS = [1337, 1339, 1354]
app = create_app()
session = app.SessionLocal()
for iid in DELETE_IDS:
    it = session.get(Interaction, iid)
    if it and it.video_file_path and os.path.exists(it.video_file_path):
        os.remove(it.video_file_path)
        print(f"deleted video {iid}")
    s = session.query(BehavioralScore).filter(BehavioralScore.interaction_id == iid).first()
    if s:
        s.score_status = 'unsupported_language'
        s.unified_score = None
        s.voice_score = None
        s.score_breakdown = None
        s.error_details = json.dumps({'language': s.transcript_language, 'reason': 'unsupported language'})
    session.commit()
    print(f"marked {iid}")
session.close()
