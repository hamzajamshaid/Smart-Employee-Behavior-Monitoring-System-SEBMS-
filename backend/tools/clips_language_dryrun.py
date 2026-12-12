"""DRY RUN: list clips whose language is not English or Urdu. Deletes nothing."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from collections import Counter
from app import create_app
from app.models import BehavioralScore, Interaction

ALLOWED = {'en', 'ur'}
app = create_app()
session = app.SessionLocal()
scores = {s.interaction_id: s for s in session.query(BehavioralScore).all()}
counts, targets = Counter(), []
for it in session.query(Interaction).all():
    bs = scores.get(it.id)
    lang = (bs.transcript_language if bs else None) or 'none'
    counts[lang] += 1
    if lang not in ALLOWED:
        path = it.video_file_path or ''
        targets.append((it.id, lang, os.path.exists(path), path))
print('languages:', dict(counts))
print('to delete:', len(targets), '| video files present:', sum(1 for t in targets if t[2]))
for t in targets:
    print(t)
session.close()
