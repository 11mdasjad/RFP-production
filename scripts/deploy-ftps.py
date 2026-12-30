"""Upload a static build with verified explicit TLS; never delete remote files."""
import ftplib
import os
from pathlib import Path, PurePosixPath
import ssl


def main():
    required = ["PLESK_FTP_HOST", "PLESK_FTP_USER", "PLESK_FTP_PASSWORD", "PLESK_FTP_DIRECTORY"]
    missing = [key for key in required if not os.environ.get(key)]
    if missing:
        raise SystemExit("Missing deployment settings: " + ", ".join(missing))
    destination = os.environ["PLESK_FTP_DIRECTORY"]
    if destination in ("", ".", "/") or ".." in PurePosixPath(destination).parts:
        raise SystemExit("Set an explicit website directory, never the account root.")
    root = Path("out")
    if not (root / "index.html").is_file() or not (root / "web.config").is_file():
        raise SystemExit("Run npm run build:plesk before deployment.")

    with ftplib.FTP_TLS(context=ssl.create_default_context(), timeout=120) as ftp:
        ftp.connect(os.environ["PLESK_FTP_HOST"], int(os.environ.get("PLESK_FTP_PORT", "21")))
        ftp.login(os.environ["PLESK_FTP_USER"], os.environ["PLESK_FTP_PASSWORD"])
        ftp.prot_p()
        # The destination must be provisioned and verified in Plesk first.
        ftp.cwd(destination)
        base = ftp.pwd()
        for directory in sorted(path for path in root.rglob("*") if path.is_dir()):
            relative = directory.relative_to(root).as_posix()
            try:
                ftp.mkd(relative)
            except ftplib.error_perm:
                # Accept only an existing directory, not an arbitrary server error.
                ftp.cwd(relative)
                ftp.cwd(base)
        files = sorted(path for path in root.rglob("*") if path.is_file())
        # Upload versioned assets before HTML; publish the marker only on success.
        files.sort(key=lambda path: (path.name == "deployment.json", path.suffix == ".html", path.as_posix()))
        for path in files:
            relative = path.relative_to(root).as_posix()
            if "\r" in relative or "\n" in relative:
                raise SystemExit("Unsupported filename in build.")
            # Next's hashed assets are immutable; avoid uploading them again.
            if relative.startswith("_next/static/"):
                try:
                    ftp.voidcmd("TYPE I")
                    if ftp.size(relative) == path.stat().st_size:
                        continue
                except ftplib.error_perm:
                    pass
            temporary = relative + ".uploading"
            with path.open("rb") as content:
                ftp.storbinary("STOR " + temporary, content, blocksize=256 * 1024)
            ftp.rename(temporary, relative)
        print("Website uploaded successfully. Verify HTTPS and deployment.json before DNS cutover.")


if __name__ == "__main__":
    main()
