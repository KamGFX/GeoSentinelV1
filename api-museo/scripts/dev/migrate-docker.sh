#!/usr/bin/env sh
CONTAINER="${MYSQL_CONTAINER:-mysql-museo}"
DATABASE="${MYSQL_DATABASE:-vitrinas_db}"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
MIGRATE="$SCRIPT_DIR/../migrate-vitrina-sesiones.sql"

echo "Aplicando migracion en $CONTAINER ..."
if docker exec -i "$CONTAINER" bash -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" '"$DATABASE" < "$MIGRATE"; then
  echo "Migracion OK."
  exit 0
fi

echo "Fallo con contrasena del contenedor. Prueba: MYSQL_ROOT_PASSWORD=tu_clave $0"
exit 1
