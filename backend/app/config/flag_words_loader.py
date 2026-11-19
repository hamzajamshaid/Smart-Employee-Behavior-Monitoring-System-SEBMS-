import re
from pathlib import Path

_FILE = Path(__file__).with_name('flag_words.txt')
_SECTIONS = ('ENGLISH', 'ROMAN', 'URDU')


def _load():
    words, phrases = set(), set()
    section = None
    for raw in _FILE.read_text(encoding='utf-8').splitlines():
        line = raw.strip()
        if not line:
            continue
        if line.startswith('==='):
            name = line.strip('= ').split()[0]
            section = name if name in _SECTIONS else None
            continue
        if section is None:
            continue
        if section == 'URDU':
            line = line.split(' - ')[0].replace('(spaced)', '')
        term = ' '.join(line.lower().split())
        if term:
            (phrases if ' ' in term else words).add(term)
    return words, phrases


_WORDS, _PHRASES = _load()
RED_FLAG_WORDS = _WORDS
RED_FLAG_PHRASES = sorted(_PHRASES, key=len, reverse=True)
_PHRASE_PATTERNS = [
    (p, re.compile(r'(?<!\w)' + re.escape(p) + r'(?!\w)')) for p in RED_FLAG_PHRASES
]


def find_red_flags(text):
    """Return the flagged words and phrases found in a transcript."""
    if not text:
        return []
    lowered = ' '.join(text.lower().split())
    found = [p for p, pat in _PHRASE_PATTERNS if pat.search(lowered)]
    tokens = re.findall(r"[^\s.,!?;:\"'()\-]+", lowered)
    found += [t for t in tokens if t in RED_FLAG_WORDS and t not in found]
    return found
