#!/bin/sh
# Downloads the brand dataset (junioralive/Indian-Medicine-Dataset, MIT). Prices are old listing prices.
set -e
dest="$(dirname "$0")/../data/external"
mkdir -p "$dest"
curl -fL -o "$dest/updated_indian_medicine_data.csv" https://raw.githubusercontent.com/junioralive/Indian-Medicine-Dataset/main/DATA/updated_indian_medicine_data.csv
echo "Saved. Now run: npm run import:medicines -- data/external/updated_indian_medicine_data.csv"
