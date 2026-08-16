#!/bin/bash

REALM="QuickDeskIT_REALM"
EXPORT_DIR="/tmp/export"
LOCAL_DIR="./${REALM}_export"

echo "🔍 A procurar container do Keycloak..."
CONTAINER=$(docker ps --format '{{.Names}}' | grep -i "keycloak" | head -n 1)

if [ -z "$CONTAINER" ]; then
  echo "❌ Nenhum container Keycloak encontrado!"
  exit 1
fi

echo "✅ Container encontrado: $CONTAINER"
echo "📦 A exportar realm '$REALM'..."

docker exec "$CONTAINER" bash -c "
  rm -rf $EXPORT_DIR &&
  mkdir -p $EXPORT_DIR &&
  /opt/keycloak/bin/kc.sh export \
      --dir=$EXPORT_DIR \
      --realm=$REALM \
      --users=realm_file \
      --optimized
"

echo "📤 A copiar diretório exportado..."
rm -rf "$LOCAL_DIR"
docker cp "$CONTAINER:$EXPORT_DIR" "$LOCAL_DIR"

if [ -d "$LOCAL_DIR" ]; then
  echo "🎉 Exportação concluída!"
  echo "➡  Ficheiros exportados disponíveis em: $LOCAL_DIR"
else
  echo "❌ Falha ao copiar a pasta exportada."
  exit 1
fi
