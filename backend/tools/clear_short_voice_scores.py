"""Clear voice scores for transcripts too short to score, then recompute their unified score."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app import create_app
from app.models import BehavioralScore
from app.services.scoring_weights import scoring_weights_fraction, build_breakdown
from app.pipelines.behavioral_processor import _fuse
from app.services.sentiment_analyzer import MIN_WORDS

app = create_app()
session = app.SessionLocal()
weights = scoring_weights_fraction(session)
rows = session.query(BehavioralScore).filter(BehavioralScore.transcript.isnot(None)).all()
cleared = 0
for r in rows:
    if len((r.transcript or '').split()) >= MIN_WORDS:
        continue
    r.voice_score = None
    if r.unified_score is not None:
        signals = {k: v for k, v in {
            'presence': r.presence_score, 'emotion': r.emotion_score,
            'response': r.response_score, 'feedback': r.feedback_score}.items() if v is not None}
        if signals:
            r.unified_score = round(_fuse(signals, weights), 2)
            r.score_breakdown = json.dumps(build_breakdown(signals, weights))
    session.commit()
    cleared += 1
    print(f"cleared {r.id}: {r.transcript!r}")
print(f"done: {cleared} short transcripts cleared")
session.close()
