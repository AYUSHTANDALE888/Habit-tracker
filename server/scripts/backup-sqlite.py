"""
Consistent SQLite Online Backup utility for HabitFlow.

Uses Python's sqlite3.Connection.backup() (SQLite C Online Backup API) so backups
remain transactionally consistent even while the Express server is active.
Never logs emails, names, password hashes, or tokens.
"""

import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import sqlite3
import subprocess


REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_SOURCE = REPO_ROOT / "server" / "prisma" / "dev.db"
DEFAULT_BACKUP_DIR = Path(
    os.environ.get("HABITFLOW_BACKUP_DIR")
    or (
        Path(os.environ.get("LOCALAPPDATA", str(Path.home()))) / "HabitFlow" / "backups"
        if os.name == "nt"
        else Path.home() / ".local" / "share" / "habitflow" / "backups"
    )
)
BACKUP_NAME_RE = re.compile(r"^habitflow-dev-\d{8}-\d{6}Z(?:-\d+(?:-\d+)?)?\.sqlite3$")


def restrict_permissions(target: Path, is_dir: bool) -> bool:
    """Restrict backup directory/files to the current OS user where possible."""
    if os.name == "nt":
        username = os.environ.get("USERNAME")
        if not username:
            return False
        grant = f"{username}:(OI)(CI)F" if is_dir else f"{username}:F"
        res = subprocess.run(
            ["icacls", str(target), "/inheritance:r", "/grant:r", grant],
            capture_output=True,
            text=True,
            check=False,
        )
        return res.returncode == 0
    os.chmod(target, 0o700 if is_dir else 0o600)
    return True


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        while True:
            chunk = f.read(65536)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


def allocate_unique_backup_path(dest_dir: Path, timestamp: str) -> Path:
    candidate = dest_dir / f"habitflow-dev-{timestamp}.sqlite3"
    if not candidate.exists():
        return candidate
    pid = os.getpid()
    pid_candidate = dest_dir / f"habitflow-dev-{timestamp}-{pid}.sqlite3"
    if not pid_candidate.exists():
        return pid_candidate
    seq = 1
    while True:
        seq_candidate = dest_dir / f"habitflow-dev-{timestamp}-{pid}-{seq}.sqlite3"
        if not seq_candidate.exists():
            return seq_candidate
        seq += 1


def run_backup(source: Path, dest_dir: Path, keep: int) -> dict:
    if keep < 0:
        raise ValueError("--keep must be >= 0.")
    if not source.exists() or not source.is_file():
        raise FileNotFoundError(f"Source SQLite file not found: {source}")

    resolved_source = source.resolve()
    resolved_dest_dir = dest_dir.resolve()
    try:
        resolved_dest_dir.relative_to(REPO_ROOT.resolve())
        raise ValueError("Refusing to store backups inside the Git repository directory.")
    except ValueError as exc:
        if "Refusing" in str(exc):
            raise

    resolved_dest_dir.mkdir(parents=True, exist_ok=True)
    dir_acl_ok = restrict_permissions(resolved_dest_dir, is_dir=True)

    timestamp = datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%SZ")
    backup_path = allocate_unique_backup_path(resolved_dest_dir, timestamp)
    if backup_path.resolve() == resolved_source:
        raise ValueError("Backup destination path cannot match the source database path.")

    try:
        src_conn = sqlite3.connect(f"file:{resolved_source}?mode=ro", uri=True, timeout=30.0)
        dst_conn = sqlite3.connect(str(backup_path), timeout=30.0)
        try:
            src_conn.backup(dst_conn)
            dst_conn.commit()
        finally:
            dst_conn.close()
            src_conn.close()

        file_acl_ok = restrict_permissions(backup_path, is_dir=False)

        verify_conn = sqlite3.connect(f"file:{backup_path}?mode=ro", uri=True)
        try:
            integrity_rows = verify_conn.execute("PRAGMA integrity_check;").fetchall()
            integrity = integrity_rows[0][0] if integrity_rows else "unknown"
            if integrity != "ok":
                raise RuntimeError(f"Backup failed PRAGMA integrity_check: {integrity}")
            tables = [
                row[0]
                for row in verify_conn.execute(
                    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name;"
                ).fetchall()
            ]
        finally:
            verify_conn.close()
    except Exception:
        backup_path.unlink(missing_ok=True)
        raise

    pruned_count = 0
    if keep > 0:
        existing_backups = sorted(
            (p for p in resolved_dest_dir.iterdir() if p.is_file() and BACKUP_NAME_RE.match(p.name)),
            key=lambda p: (p.stat().st_mtime, p.name),
            reverse=True,
        )
        for old_file in existing_backups[keep:]:
            old_file.unlink(missing_ok=True)
            pruned_count += 1

    return {
        "status": "ok",
        "backupFile": str(backup_path),
        "sizeBytes": backup_path.stat().st_size,
        "sha256": sha256_file(backup_path),
        "integrityCheck": integrity,
        "aclRestricted": bool(dir_acl_ok and file_acl_ok),
        "tables": tables,
        "retentionKeep": keep,
        "prunedCount": pruned_count,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="HabitFlow SQLite online backup")
    parser.add_argument("--source", type=Path, default=DEFAULT_SOURCE)
    parser.add_argument("--dest-dir", type=Path, default=DEFAULT_BACKUP_DIR)
    parser.add_argument("--keep", type=int, default=14)
    args = parser.parse_args()

    result = run_backup(args.source, args.dest_dir, args.keep)
    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        print(json.dumps({"status": "error", "error": str(exc)}))
        raise SystemExit(1)
