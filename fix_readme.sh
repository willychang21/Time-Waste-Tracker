#!/bin/bash
# Fix MD022: Headers should be surrounded by blank lines
sed -i '' '/^#/i\
' README.md
sed -i '' '/^#/a\
' README.md

# Fix MD031: Fenced code blocks should be surrounded by blank lines
# (This is a simplified fix, adding newlines around ```)
sed -i '' '/^```/i\
' README.md
sed -i '' '/^```/a\
' README.md

echo "Modified README.md to attempt fixes for lint errors."
