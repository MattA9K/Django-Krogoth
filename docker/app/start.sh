#!/bin/sh
# Container entry point.
#
# Plain HTTP on port 80 is the default, so a fresh install works out of the box.
# To serve HTTPS, put your certificate and key next to this file as ssl.crt and
# ssl.key (docker/app/ssl.crt, docker/app/ssl.key) before building the image, or
# mount them at /usr/src/ssl.crt and /usr/src/ssl.key. When both exist, nginx
# serves the site on 443 and redirects port 80 to HTTPS.
set -e

if [ -f /usr/src/ssl.crt ] && [ -f /usr/src/ssl.key ]; then
    echo "Krogoth: SSL certificate found, enabling HTTPS on port 443."
    ln -sf /usr/src/nginx-app-ssl.conf /etc/nginx/sites-enabled/krogoth
else
    echo "Krogoth: no SSL certificate found, serving plain HTTP on port 80."
    ln -sf /usr/src/nginx-app.conf /etc/nginx/sites-enabled/krogoth
fi

exec supervisord -n
