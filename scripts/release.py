"""Bundle the production build, with no machine-specific files."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

assets = Path("dist")
required = ["index.html", "mark.svg", "THIRD_PARTY.txt"]
if not all((assets / name).is_file() for name in required):
    raise SystemExit("Run npm run build first")
with ZipFile("raceglass-1.0.0.zip", "w", ZIP_DEFLATED) as archive:
    for source in sorted(assets.rglob("*")):
        if source.is_file() and not source.name.startswith("."):
            archive.write(source, "raceglass/site/" + str(source.relative_to(assets)))
    for source in ["README.md", "AGENTS.md", ".github/workflows/verify.yml",
                   "package.json", "package-lock.json", "tsconfig.json", "index.html",
                   "vite.config.ts", "playwright.config.ts", "public/mark.svg"]:
        archive.write(source, "raceglass/" + source)
    for folder in ["docs", "src", "tests", "scripts"]:
        for source in sorted(Path(folder).iterdir()):
            if source.is_file() and source.suffix in {".md", ".ts", ".tsx", ".css", ".py", ".mjs", ".json", ".png"}:
                archive.write(source, "raceglass/" + str(source))
    archive.writestr("raceglass/START.txt", """Raceglass 1.0.0

From this extracted folder, run

    python3 -m http.server 8080 --bind 127.0.0.1 --directory site

On Windows, use py -3 in place of python3.
Open http://127.0.0.1:8080/ in a modern browser. Press Ctrl+C to stop.
All assets are bundled. Do not double click index.html. The browser
needs a local web server to load JavaScript modules and WebAssembly.

For a replay link usable on another computer, replace the local address
before the # with https://unrolldev.github.io/raceglass/ or use Share
replay on the hosted site.
""")
