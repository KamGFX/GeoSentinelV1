# Lista usuarios en MySQL (por si el panel no los muestra)
param([string]$Container = "mysql-museo", [string]$Database = "vitrinas_db")

docker exec $Container bash -c "mysql -uroot -p`"`$MYSQL_ROOT_PASSWORD`" $Database -e `"SELECT id, nombre, uid_tarjeta, estado_habilitado FROM usuarios;`""
