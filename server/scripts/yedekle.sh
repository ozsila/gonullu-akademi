#!/bin/sh
# Gönüllü Akademi – PostgreSQL yedeği (pg_dump özel biçim) + isteğe bağlı GPG şifreleme + rotasyon.
# Bağlantı bilgileri standart PG* değişkenlerinden okunur (PGHOST, PGUSER, PGPASSWORD, PGDATABASE)
# veya DATABASE_URL kullanılır.  Örnek cron (her gece 03:15):
#   15 3 * * * cd /opt/gonullu-akademi && docker compose exec -T api npm run yedekle >> yedek.log 2>&1
# Geri yükleme:
#   pg_restore --clean --if-exists -d "$DATABASE_URL" yedek-YYYYMMDD-HHMMSS.dump
set -eu
DIZIN="${YEDEK_DIZINI:-./yedekler}"
SAKLA_GUN="${YEDEK_SAKLAMA_GUN:-14}"
ZAMAN="$(date +%Y%m%d-%H%M%S)"
mkdir -p "$DIZIN"
HEDEF="$DIZIN/yedek-$ZAMAN.dump"

if [ -n "${DATABASE_URL:-}" ] && [ -z "${PGHOST:-}" ]; then
  pg_dump --format=custom --no-owner --file="$HEDEF" "$DATABASE_URL"
else
  pg_dump --format=custom --no-owner --file="$HEDEF"
fi

# Yedek kişisel veri içerir: GPG alıcısı tanımlıysa şifrele ve düz dosyayı sil
if [ -n "${YEDEK_GPG_ALICI:-}" ]; then
  gpg --batch --yes --encrypt --recipient "$YEDEK_GPG_ALICI" --output "$HEDEF.gpg" "$HEDEF"
  rm -f "$HEDEF"
  HEDEF="$HEDEF.gpg"
fi
chmod 600 "$HEDEF"

# Doğrulama: yedek okunabilir mi?
case "$HEDEF" in
  *.dump) pg_restore --list "$HEDEF" > /dev/null ;;
esac

find "$DIZIN" -name 'yedek-*.dump*' -type f -mtime +"$SAKLA_GUN" -delete
echo "[yedek] $(date -Iseconds) tamam: $HEDEF ($(du -h "$HEDEF" | cut -f1)); ${SAKLA_GUN} günden eski yedekler silindi."
