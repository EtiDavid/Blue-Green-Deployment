#!/bin/sh

set -e

if [ -z "$ACTIVE_POOL" ]; then
    echo "ERROR: ACTIVE_POOL is not set"
    exit 1
fi

if [ -z "$BACKUP_POOL" ]; then
    echo "ERROR: BACKUP_POOL is not set"
    exit 1
fi

echo "Generating nginx.conf..."

envsubst '${ACTIVE_POOL} ${BACKUP_POOL}' \
    < /etc/nginx/nginx.conf.template \
    > /etc/nginx/nginx.conf

echo "Generated configuration:"
cat /etc/nginx/nginx.conf

exec "$@"