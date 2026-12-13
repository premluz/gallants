# Sourced by up.sh and restore.sh: checks the settings and writes .env. Secrets are
# generated once and kept; settings are rewritten on every run.
: "${KEEP_ROOT:?set KEEP_ROOT to the Order's root public key}"
: "${KEEP_SITE:?set KEEP_SITE to the Keep's domain, or localhost:PORT}"
: "${BACKUP_RECIPIENT:?set BACKUP_RECIPIENT to an age public key; its secret stays off the Keep}"
KEEP_HTTPS_PORT="${KEEP_HTTPS_PORT:-443}"
BACKUP_AT_UTC="${BACKUP_AT_UTC:-02:30}"
BACKUP_KEEP_DAYS="${BACKUP_KEEP_DAYS:-30}"
for tool in docker openssl; do
  command -v "$tool" >/dev/null || { echo "the Keep scripts need $tool" >&2; exit 1; }
done

secret() { openssl rand -hex 32; }

if [ ! -f .env ]; then
  (
    umask 077
    printf 'POSTGRES_PASSWORD=%s\nGARAGE_RPC_SECRET=%s\nGARAGE_ADMIN_TOKEN=%s\n' \
      "$(secret)" "$(secret)" "$(secret)" > .env
  )
fi
grep -vE '^(KEEP_ROOT|KEEP_SITE|KEEP_HTTPS_PORT|BACKUP_RECIPIENT|BACKUP_AT_UTC|BACKUP_KEEP_DAYS)=' .env > .env.next || true
printf 'KEEP_ROOT=%s\nKEEP_SITE=%s\nKEEP_HTTPS_PORT=%s\nBACKUP_RECIPIENT=%s\nBACKUP_AT_UTC=%s\nBACKUP_KEEP_DAYS=%s\n' \
  "$KEEP_ROOT" "$KEEP_SITE" "$KEEP_HTTPS_PORT" "$BACKUP_RECIPIENT" "$BACKUP_AT_UTC" "$BACKUP_KEEP_DAYS" >> .env.next
mv .env.next .env
chmod 600 .env

# The key that seals restricted payloads (ADR-031): made once, kept beside the stack and
# out of .env, the database and its backups. The owner copies it apart, like the age
# secret; restore.sh takes it from outside. The Keep's container reads it as node.
KEEP_CONTAINER_UID=1000
if [ ! -f payload.key ]; then
  ( umask 077; secret > payload.key )
fi
chmod 600 payload.key
if [ "$(id -u)" = "0" ]; then chown "$KEEP_CONTAINER_UID" payload.key; fi
