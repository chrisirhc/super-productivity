#!/usr/bin/env bash
set -euo pipefail
umask 077

# Interactive by design: passphrases never enter argv, environment or logs.
# The encrypted private key stays outside Git and outside the app test profile.
directory="$HOME/.config/super-productivity-updater-e2e/signing"
mkdir -p "$directory"
chmod 700 "$directory"
key="$directory/developer-id-application.key.pem"
csr="$directory/developer-id-application.csr"
if [[ -e "$key" || -e "$csr" ]]; then
  echo 'Signing request/key already exists; refusing to overwrite it.' >&2
  exit 1
fi
if [[ ! -t 0 ]]; then
  echo 'Run this in an interactive terminal to enter the private-key passphrase.' >&2
  exit 1
fi
openssl genrsa -aes256 -out "$key" 2048
openssl req -new -sha256 -key "$key" -out "$csr" -subj '/CN=Super Productivity Updater E2E/'
echo "Upload ONLY this public CSR to Apple: $csr"
echo 'Choose Developer ID Application. Do not upload the .key.pem file.'
