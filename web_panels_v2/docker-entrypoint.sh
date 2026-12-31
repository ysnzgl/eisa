#!/bin/sh
set -eu
cat > /usr/share/nginx/html/config.js <<EOF
window.__APP_CONFIG__ = {
  API_BASE_URL: "",
  ESKI_PANEL_URL: "${ESKI_PANEL_URL:-}"
};
EOF
