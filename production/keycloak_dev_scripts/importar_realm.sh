#!/bin/bash

REALM="QuickDeskIT_REALM"
LOCAL_DIR="./${REALM}_export"
REMOTE_DIR="/tmp/${REALM}_export"

echo "🔍 A procurar container do Keycloak..."
CONTAINER=$(docker ps --format '{{.Names}}' | grep -i "keycloak" | head -n 1)

if [ -z "$CONTAINER" ]; then
  echo "❌ Nenhum container Keycloak encontrado!"
  exit 1
fi

echo "✅ Container encontrado: $CONTAINER"

if [ ! -d "$LOCAL_DIR" ]; then
  echo "❌ A pasta '$LOCAL_DIR' não existe!"
  echo "➡ Certifica-te que tens a pasta exportada do teu colega:"
  echo "   ${REALM}_export/"
  exit 1
fi

echo "📤 A copiar pasta de exportação para o container..."
docker cp "$LOCAL_DIR" "$CONTAINER:$REMOTE_DIR"

echo "📥 A importar o realm '$REALM'..."
docker exec "$CONTAINER" bash -c "
  /opt/keycloak/bin/kc.sh import --dir=$REMOTE_DIR
"

echo "🎉 Importação concluída!"
echo "➡ O realm '$REALM' deve agora aparecer no Keycloak."
