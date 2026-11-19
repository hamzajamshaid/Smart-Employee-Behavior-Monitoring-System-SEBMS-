# ============================================================================
# SEBMS BEHAVIORAL SCORING CONSTANTS
# ============================================================================

# Behavioral Module Thresholds

# Score Weights (must sum to 1.0)

# Alert Triggers

# Storage Paths
VIDEOS_DIR = 'backend/storage/videos'
AUDIO_DIR = 'backend/storage/audio'
FRAMES_DIR = 'backend/storage/frames'
LOGS_DIR = 'backend/storage/logs'

# Processing Settings
FRAME_SAMPLING_RATE = 2  # Process every 2nd frame
VIDEO_FRAME_RATE = 30  # Expected FPS

# Model Settings
DEEPFACE_MODEL = 'Facenet512'
DEEPFACE_DETECTOR = 'mediapipe'
MEDIAPIPE_CONFIDENCE = 0.5
WHISPER_MODEL = 'base'

# Trigger Modes
TRIGGER_MODE = 'manual'  # 'manual', 'simulated', 'arduino'



# Red-flag words highlighted in transcripts (admin Voice view). Lowercase, single words.
from app.config.flag_words_loader import RED_FLAG_WORDS, RED_FLAG_PHRASES, find_red_flags  # noqa: E402