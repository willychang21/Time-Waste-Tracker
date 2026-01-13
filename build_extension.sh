#!/bin/bash

# Time Waste Tracker Build Script
# Creates a clean zip file for Chrome Web Store submission

OUTPUT_FILE="extension.zip"

echo "🚧 Starting build process..."

# 1. Build the dashboard (React)
echo "📦 Building Dashboard..."
cd dashboard
npm run build
if [ $? -ne 0 ]; then
    echo "❌ Dashboard build failed!"
    exit 1
fi
cd ..

# 2. Update icons if needed (Optional step for user to implement resizing)
# echo "🎨 Checking icons..."

# 3. Create zip file
echo "🗜️  Creating $OUTPUT_FILE..."

# Remove old zip if exists
rm -f "$OUTPUT_FILE"

# Zip command with exclusions
zip -r "$OUTPUT_FILE" . \
  -x "*.git*" \
  -x "node_modules/*" \
  -x "*.test.js" \
  -x "*.DS_Store" \
  -x "dashboard/node_modules/*" \
  -x "dashboard/src/*" \
  -x "dashboard/public/*" \
  -x "dashboard/index.html" \
  -x "dashboard/vite.config.js" \
  -x "dashboard/package.json" \
  -x "dashboard/package-lock.json" \
  -x "dashboard/README.md" \
  -x "dashboard/.gitignore" \
  -x "dashboard/.eslintrc.cjs" \
  -x ".kiro/*" \
  -x ".vscode/*" \
  -x "icons/placeholder*" \
  -x "store_review_report.md" \
  -x "PRIVACY_POLICY.md" \
  -x "build_extension.sh"

if [ $? -eq 0 ]; then
    echo "✅ Build successful! Ready for upload: $OUTPUT_FILE"
else
    echo "❌ Zip creation failed!"
    exit 1
fi
