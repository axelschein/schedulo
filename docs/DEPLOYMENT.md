# Deploying the real application

The included Dockerfile builds the Next.js and NestJS workspaces, serves the web
app on the host's PORT, and runs the API on loopback port 3011. Browser API
requests go through the same-origin Next.js proxy; the backend is not
independently exposed. Authentication uses signed HttpOnly, Secure session
cookies over HTTPS.

## Render (portfolio/demo)

1. Connect your GitHub account to Render, select the Schedulo repository, and
   create a Blueprint from `render.yaml`.
2. Review the plan and billing terms before creating the service. The proposed
   plan is free, with an ephemeral filesystem; availability and terms depend
   on the provider.
3. Set a strong, private DEMO_PASSWORD (16 or more characters); the blueprint
   generates the session secret. Do not commit either value or publish the
   password in the README. Share demo access only with the intended reviewer.
4. Wait for the health check to pass, open the assigned HTTPS address, and log
   in using one of the three demo accounts with that password.
5. Verify all three roles, book and confirm a fictional appointment, and check
   interception of unauthorized routes.

The demo seeds purely fictional records on first launch. Free instances can
sleep and lose the SQLite database across restarts; do not store real data.
For lasting storage attach a persistent volume and set SCHEDULO_DB_PATH to its
mount path. Any paid plan requires owner approval. Do not run multiple replicas
against separate SQLite databases. Production use would require further
security review, account lifecycle, backups and operational monitoring.

## Container on a local machine

```sh
docker build -t schedulo .
docker run --rm -p 8080:8080 --env-file /path/to/private-hosted.env schedulo
```

The environment file must contain AUTH_SESSION_SECRET, DEMO_PASSWORD and
SCHEDULO_SEED_DEMO=true. Hosted mode expects HTTPS for login; local HTTP uses the
documented development workflow. Never publish an instance with real data.
