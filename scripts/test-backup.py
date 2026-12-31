"""Run only inside the isolated test-restore.mjs drill."""
import hashlib
import io
import json
import os
import re
import secrets
import subprocess
import sys
import tempfile
import zipfile

from backup import archive, backup

source = sys.argv[1]
if not re.fullmatch("chit_v2_source_[0-9a-f]{12}", source):
    sys.exit("Expected a disposable source database")
sample = b"synthetic image bytes"
rows = [dict(bucket=b, name="test/avatar.jpg", size=len(sample))
        for b in ("avatars", "chat-images")]

if len(sys.argv) > 2:
    dump = ["docker", "exec", "supabase_db_ChitkaraConnect",
            "pg_dump", "-U", "postgres", "-Fc", source]
    inventory = iter([rows, rows if sys.argv[2] == "ok" else []])
    archive(sys.stdout.buffer, lambda: next(inventory), dump, lambda _: io.BytesIO(sample))
    sys.exit(0)

with tempfile.TemporaryDirectory() as repo:
    for key in list(os.environ):
        if key.startswith("RESTIC_"):
            del os.environ[key]
    os.environ["RESTIC_PASSWORD"] = secrets.token_urlsafe(40)
    cli = ["restic", "--no-cache", "-r", repo]
    producer = [sys.executable, "-B", os.path.abspath(__file__), source]
    subprocess.run(cli + ["init"], stdout=subprocess.DEVNULL, check=True)
    failed = subprocess.run(cli + ["backup", "--stdin-from-command", "--", *producer, "changed"],
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    assert failed.returncode != 0
    assert not json.loads(subprocess.check_output(cli + ["snapshots", "--json"]))
    # Reserve stdout exclusively for pg_restore in the parent process.
    backup(repo, producer + ["ok"])
    read = cli + ["dump", "latest", "/chitconnect.zip"]
    denied = subprocess.run(read, env={**os.environ, "RESTIC_PASSWORD": "wrong"},
                            stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    assert denied.returncode != 0 and not denied.stdout
    with zipfile.ZipFile(io.BytesIO(subprocess.check_output(read))) as bundle:
        manifest = json.loads(bundle.read("manifest.json"))
        assert len(manifest) == len(rows)
        for expected, obj in zip(rows, manifest):
            assert obj["bucket"] == expected["bucket"]
            assert bundle.read(obj["file"]) == sample
            assert obj["sha256"] == hashlib.sha256(sample).hexdigest()
        sys.stdout.buffer.write(bundle.read("database.dump"))
