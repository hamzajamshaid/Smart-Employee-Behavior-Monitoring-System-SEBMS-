import os
from sqlalchemy import text

SEED_FILE = os.path.join(os.path.dirname(__file__), '..', '..', 'receipts_seed.txt')


def ensure_receipts_table(session):
    session.execute(text("""CREATE TABLE IF NOT EXISTS sale_receipts (
        id INT AUTO_INCREMENT PRIMARY KEY,
        receipt_no VARCHAR(40) NOT NULL UNIQUE,
        status VARCHAR(10) NOT NULL DEFAULT 'unused',
        customer_id INT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP)"""))
    count = session.execute(text("SELECT COUNT(*) FROM sale_receipts")).scalar()
    if count == 0 and os.path.exists(SEED_FILE):
        with open(SEED_FILE) as f:
            for line in f:
                no = line.strip()
                if no:
                    session.execute(text("INSERT IGNORE INTO sale_receipts (receipt_no) VALUES (:n)"), {'n': no})
    session.commit()


def find_unused_receipt(session, receipt_no):
    row = session.execute(
        text("SELECT id, receipt_no, status FROM sale_receipts WHERE receipt_no=:n AND status='unused'"),
        {'n': receipt_no}).mappings().first()
    return dict(row) if row else None
