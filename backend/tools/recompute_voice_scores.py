"""Re-score stored transcripts with the new sentiment rule. Does not touch audio."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app import create_app
from app.models import BehavioralScore
from app.services.sentiment_analyzer import analyze_sentiment
from app.services.scoring_weights import scoring_weights_fraction, build_breakdown
from app.pipelines.behavioral_processor import _fuse

app = create_app()
session = app.SessionLocal()
weights = scoring_weights_fraction(session)
rows = session.query(BehavioralScore).filter(BehavioralScore.transcript.isnot(None)).all()
done = skipped = 0
for r in rows:
    sent = analyze_sentiment(r.transcript)
    if sent['status'] != 'ok' or sent['sentiment_score'] is None:
        skipped += 1
        print(f"skip {r.id}: {sent['status']}")
        continue
    r.voice_score = sent['sentiment_score']
    if r.unified_score is not None:
        signals = {k: v for k, v in {
            'presence': r.presence_score, 'emotion': r.emotion_score,
            'response': r.response_score, 'feedback': r.feedback_score,
            'voice': r.voice_score}.items() if v is not None}
        r.unified_score = round(_fuse(signals, weights), 2)
        r.score_breakdown = json.dumps(build_breakdown(signals, weights))
    session.commit()
    done += 1
    print(f"rescored {r.id}: voice={r.voice_score}")
print(f"done: {done} rescored, {skipped} skipped")
session.close()
