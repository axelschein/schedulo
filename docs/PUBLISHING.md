# Publishing as a separate repository

This archive is a snapshot adaptation rather than a Git clone with the original
history. The original repository is unchanged. The README links to its history.

After verifying the application, extract this archive and open the Schedulo
folder in your terminal. Create a **new empty** GitHub repository called
`schedulo`, then initialize and commit the local copy:

```bash
git init -b main
git add .
git commit -m "Create Schedulo English portfolio adaptation"
git remote add origin https://github.com/axelschein/schedulo.git
git push -u origin main
```

Do not run these commands from the original AgendaApp checkout. Inspect
`git status` before committing to ensure that local database files, .env and
node_modules are ignored. The verified destination is https://github.com/axelschein/schedulo.
