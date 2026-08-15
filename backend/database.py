import sqlite3
from pathlib import Path
from datetime import datetime

DB_FILE = Path(__file__).parent / "floorplans.db"


def init_db() -> None:
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()
    cursor.execute(
        """
        CREATE TABLE IF NOT EXISTS shortlist (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            layout_id TEXT NOT NULL,
            user_note TEXT,
            created_at TEXT NOT NULL
        )
        """
    )
    conn.commit()
    conn.close()


def save_shortlist(layout_id: str, user_note: str | None = None) -> dict:
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()
    created_at = datetime.utcnow().isoformat()
    cursor.execute(
        "INSERT INTO shortlist (layout_id, user_note, created_at) VALUES (?, ?, ?)",
        (layout_id, user_note, created_at),
    )
    record_id = cursor.lastrowid
    conn.commit()
    conn.close()
    return {
        "id": record_id,
        "layout_id": layout_id,
        "user_note": user_note,
        "created_at": datetime.fromisoformat(created_at),
    }


def get_shortlists() -> list[dict]:
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()
    cursor.execute("SELECT id, layout_id, user_note, created_at FROM shortlist ORDER BY id DESC")
    rows = cursor.fetchall()
    conn.close()
    return [
        {
            "id": row[0],
            "layout_id": row[1],
            "user_note": row[2],
            "created_at": datetime.fromisoformat(row[3]),
        }
        for row in rows
    ]
