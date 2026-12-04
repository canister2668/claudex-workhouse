#!/usr/bin/env python3
"""Remove per-turn copies from tasks.metadata_json (2026-11-06 structure change).

Rules match the runtime since that change:
  * imageOutputs keeps only entries produced by the row itself
    (sourceTaskId is the row id, its host task id, or absent).
  * characterSnapshot stays on the earliest row of each native session
    (provider, execution host, thread); later rows drop their copies.
  * gitAttribution.dirtyFilesAtCapture keeps only the row's observed files.

Dry run by default. Back up the database through the snapshot/maintenance
path and verify it before running with --apply. Writes go in small
transactions with pauses so a live server keeps getting the write lock.
"""
import argparse, json, sqlite3, sys, time


def own_images(row_id, host_task_id, value):
    if not isinstance(value, list):
        return value
    keep = []
    for item in value:
        source = item.get("sourceTaskId") if isinstance(item, dict) else None
        if source is None or source == row_id or (host_task_id and source == host_task_id):
            keep.append(item)
    return keep


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("database")
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--batch", type=int, default=100)
    parser.add_argument("--pause", type=float, default=0.25)
    args = parser.parse_args()

    db = sqlite3.connect(args.database, timeout=30, isolation_level=None)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA busy_timeout=30000")

    first_snapshot = {}
    for row in db.execute("""SELECT id, provider, COALESCE(execution_host_id,'local') AS host, thread_id
                               FROM tasks
                              WHERE thread_id IS NOT NULL AND json_type(metadata_json,'$.characterSnapshot') IS NOT NULL
                              ORDER BY created_at, id"""):
        first_snapshot.setdefault((row["provider"], row["host"], row["thread_id"]), row["id"])

    candidates = [row["id"] for row in db.execute("""SELECT id FROM tasks
        WHERE json_type(metadata_json,'$.characterSnapshot') IS NOT NULL
           OR json_array_length(metadata_json,'$.imageOutputs') > 0
           OR json_array_length(metadata_json,'$.gitAttribution.dirtyFilesAtCapture') > 0""")]

    stats = {"rows": 0, "bytes_before": 0, "bytes_after": 0, "images_removed": 0, "snapshots_removed": 0, "dirty_removed": 0}
    pending = []

    def flush():
        if not pending or not args.apply:
            pending.clear()
            return
        db.execute("BEGIN IMMEDIATE")
        try:
            for row_id, before, after in pending:
                # Only rewrite a row that still holds what was read.
                db.execute("UPDATE tasks SET metadata_json=? WHERE id=? AND metadata_json=?", (after, row_id, before))
            db.execute("COMMIT")
        except Exception:
            db.execute("ROLLBACK")
            raise
        pending.clear()
        time.sleep(args.pause)

    for row_id in candidates:
        row = db.execute("""SELECT id, provider, COALESCE(execution_host_id,'local') AS host, thread_id, host_task_id, metadata_json
                              FROM tasks WHERE id=?""", (row_id,)).fetchone()
        if row is None:
            continue
        before = row["metadata_json"]
        try:
            metadata = json.loads(before or "{}")
        except ValueError:
            continue
        if not isinstance(metadata, dict):
            continue
        changed = False
        images = metadata.get("imageOutputs")
        if isinstance(images, list):
            kept = own_images(row["id"], row["host_task_id"], images)
            if len(kept) != len(images):
                stats["images_removed"] += len(images) - len(kept)
                metadata["imageOutputs"] = kept
                changed = True
        if "characterSnapshot" in metadata and row["thread_id"] is not None:
            owner = first_snapshot.get((row["provider"], row["host"], row["thread_id"]))
            if owner is not None and owner != row["id"]:
                del metadata["characterSnapshot"]
                stats["snapshots_removed"] += 1
                changed = True
        attribution = metadata.get("gitAttribution")
        if isinstance(attribution, dict) and isinstance(attribution.get("dirtyFilesAtCapture"), list):
            observed = set(attribution.get("observedFiles") or [])
            dirty = attribution["dirtyFilesAtCapture"]
            kept = [path for path in dirty if path in observed]
            if len(kept) != len(dirty):
                stats["dirty_removed"] += len(dirty) - len(kept)
                metadata["gitAttribution"] = {**attribution, "dirtyFilesAtCapture": kept}
                changed = True
        if not changed:
            continue
        after = json.dumps(metadata, ensure_ascii=False)
        stats["rows"] += 1
        stats["bytes_before"] += len(before.encode("utf-8"))
        stats["bytes_after"] += len(after.encode("utf-8"))
        pending.append((row["id"], before, after))
        if len(pending) >= args.batch:
            flush()
    flush()
    stats["mode"] = "apply" if args.apply else "dry-run"
    json.dump(stats, sys.stdout)
    sys.stdout.write("\n")


if __name__ == "__main__":
    main()
