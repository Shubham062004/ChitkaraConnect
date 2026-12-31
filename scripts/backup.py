"""Stream one PostgreSQL dump and both Storage buckets to restic."""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import urllib.parse
import urllib.request
import zipfile


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise ValueError("Unexpected redirect")


class ForwardOnly:
    # Windows pipes can return misleading seek offsets. Let ZipFile count bytes.
    def __init__(self, output):
        self.write = output.write
        self.flush = output.flush


def archive(output, inventory, dump_command, download):
    before = inventory()
    manifest = []
    with zipfile.ZipFile(ForwardOnly(output), "w") as bundle:
        with bundle.open("database.dump", "w", force_zip64=True) as target:
            with subprocess.Popen(dump_command, stdout=subprocess.PIPE,
                                  stderr=subprocess.DEVNULL) as proc:
                with proc.stdout:
                    magic = proc.stdout.read(5)
                    if magic != b"PGDMP":
                        raise ValueError("Invalid dump")
                    target.write(magic)
                    shutil.copyfileobj(proc.stdout, target)
                if proc.wait():
                    raise ValueError("Incomplete dump")
        for i, obj in enumerate(before):
            name = f"objects/{i}"
            digest = hashlib.sha256()
            size = 0
            with download(obj) as stream, bundle.open(name, "w") as target:
                while chunk := stream.read(65536):
                    size += len(chunk)
                    digest.update(chunk)
                    target.write(chunk)
            if size != int(obj["size"]):
                raise ValueError("Object size mismatch")
            manifest.append(dict(obj, file=name, sha256=digest.hexdigest()))
        if before != inventory():
            raise ValueError("Storage changed during backup")
        bundle.writestr("manifest.json", json.dumps(manifest))


def produce():
    ref = os.environ["BACKUP_PROJECT_REF"]
    if not re.fullmatch("[a-z]{20}", ref) or sys.stdout.isatty():
        raise ValueError("Invalid project or output")
    if os.environ.get("PGHOST") != f"db.{ref}.supabase.co":
        raise ValueError("Use the matching direct database endpoint")
    key = os.environ.pop("BACKUP_STORAGE_KEY")
    if not key.startswith("sb_secret_"):
        raise ValueError("Expected a server secret")
    os.environ.update(PGSSLMODE="verify-full", PGDATABASE="postgres", PGPORT="5432")
    opener = urllib.request.build_opener(NoRedirect)

    def inventory():
        query = """
        select coalesce(json_agg(json_build_object(
          'bucket',bucket_id,'name',name,'size',metadata->>'size',
          'type',metadata->>'mimetype','version',version,'owner',owner_id
        ) order by bucket_id,name),'[]')
        from storage.objects where bucket_id in ('avatars','chat-images')
        """
        return json.loads(subprocess.check_output(
            ["psql", "-XAtqw", "-v", "ON_ERROR_STOP=1", "-c", query],
            stderr=subprocess.DEVNULL))

    def download(obj):
        parts = obj["name"].split("/")
        if any(p in ("", ".", "..") for p in parts):
            raise ValueError("Invalid object name")
        path = urllib.parse.quote(obj["bucket"] + "/" + obj["name"])
        url = f"https://{ref}.supabase.co/storage/v1/object/authenticated/{path}"
        response = opener.open(urllib.request.Request(
            url, headers={"apikey": key}), timeout=60)
        if response.status != 200:
            raise ValueError("Object unavailable")
        return response

    archive(sys.stdout.buffer, inventory, [
        "pg_dump", "-w", "-Fc", "-n", "public", "-n", "private",
        "-n", "auth", "-n", "storage", "-n", "supabase_migrations",
    ], download)


def backup(repo, command):
    subprocess.run([
        "restic", "--no-cache", "-r", repo, "backup", "--tag", "chitconnect",
        "--stdin-filename", "chitconnect.zip", "--stdin-from-command", "--",
        *command,
    ], check=True, stdout=sys.stderr)
    subprocess.run(["restic", "--no-cache", "-r", repo, "check", "--read-data"],
                   check=True, stdout=sys.stderr)


if __name__ == "__main__":
    try:
        if sys.argv[1:] == ["--stream"] and os.environ.pop("CHIT_BACKUP_PIPE", "") == "1":
            produce()
        elif len(sys.argv) == 1:
            repo = os.path.realpath(os.environ["CHIT_BACKUP_DIR"])
            root = os.path.dirname(os.path.dirname(os.path.realpath(__file__)))
            if Path(repo).is_relative_to(root):
                raise ValueError("Use an external repository")
            os.environ["CHIT_BACKUP_PIPE"] = "1"
            backup(repo, [sys.executable, os.path.abspath(__file__), "--stream"])
        else:
            raise ValueError("Unexpected arguments")
    except Exception:
        sys.exit("Backup failed. Check the repository, database and Storage access.")
