#!/usr/bin/env bash
set -e
npm run build
rm -rf android/app/src/main/assets/www
mkdir -p android/app/src/main/assets/www
cp -r dist/* android/app/src/main/assets/www/
echo "Synced fresh dist/ build into android/app/src/main/assets/www/"
