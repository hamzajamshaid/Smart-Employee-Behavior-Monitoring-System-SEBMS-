"""Raw recording retention. Deletes video and derived audio; keeps scores and records."""
import logging
import os
import shutil
from datetime import datetime, time, timedelta

from app.models import Interaction
from app.services.file_manager import get_file_manager

logger = logging.getLogger(__name__)

# Stored timestamps are UTC. on_date is a Pakistan calendar day (UTC+5, no DST).
PKT_OFFSET = timedelta(hours=5)


def _remove(path, removed):
    if path and os.path.exists(path):
        try:
            os.remove(path)
            removed.append(path)
        except OSError as e:
            logger.warning(f"Could not delete {path}: {e}")


def delete_videos(session, on_date=None, before_date=None):
    """Delete recordings for one calendar day (on_date) or everything started before a datetime
    (before_date). Sets video_file_path to None. Scores and records are not touched."""
    if (on_date is None) == (before_date is None):
        raise ValueError('pass exactly one of on_date or before_date')
    q = session.query(Interaction).filter(Interaction.video_file_path.isnot(None))
    if on_date is not None:
        start = datetime.combine(on_date, time.min) - PKT_OFFSET
        q = q.filter(Interaction.start_timestamp >= start,
                     Interaction.start_timestamp < start + timedelta(days=1))
    else:
        q = q.filter(Interaction.start_timestamp < before_date)

    fm = get_file_manager()
    removed = []
    interactions = q.all()
    for it in interactions:
        _remove(it.video_file_path, removed)
        _remove(fm.get_audio_path(it.id), removed)
        frames_path = os.path.join(fm.frames_dir, str(it.id))
        if os.path.isdir(frames_path):
            shutil.rmtree(frames_path, ignore_errors=True)
            removed.append(frames_path)
        it.video_file_path = None
    session.commit()
    return {'interactions_cleared': len(interactions), 'files_removed': len(removed)}
