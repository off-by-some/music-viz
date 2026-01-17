#!/bin/bash

# Deploy script for GitHub Pages
# This script creates/updates the gh-pages branch with dist/music-viz.html as index.html

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}🚀 Deploying to GitHub Pages...${NC}"

# Check if dist/music-viz.html exists
if [ ! -f "dist/music-viz.html" ]; then
    echo -e "${RED}❌ Error: dist/music-viz.html not found. Please run 'npm run build' first.${NC}"
    exit 1
fi

# Get current branch name
CURRENT_BRANCH=$(git branch --show-current)

# Check if we're in a git repository
if ! git rev-parse --git-dir > /dev/null 2>&1; then
    echo -e "${RED}❌ Error: Not in a git repository${NC}"
    exit 1
fi

# Check for uncommitted changes (except dist/)
if ! git diff --quiet HEAD -- . ':!dist/'; then
    echo -e "${YELLOW}⚠️  Warning: You have uncommitted changes. Consider committing them first.${NC}"
    read -p "Continue anyway? (y/N) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
fi

# Stash any changes in dist/ if they exist
if ! git diff --quiet HEAD -- dist/; then
    echo -e "${YELLOW}📦 Stashing changes in dist/...${NC}"
    git stash push -m "Stash dist changes before gh-pages deploy" -- dist/ || true
fi

# Create or checkout gh-pages branch
if git show-ref --verify --quiet refs/heads/gh-pages; then
    echo -e "${GREEN}📝 Checking out existing gh-pages branch...${NC}"
    git checkout gh-pages
else
    echo -e "${GREEN}🌿 Creating new gh-pages branch...${NC}"
    git checkout --orphan gh-pages
    git rm -rf . 2>/dev/null || true
fi

# Copy dist/music-viz.html to index.html in root
echo -e "${GREEN}📋 Copying dist/music-viz.html to index.html...${NC}"
cp dist/music-viz.html index.html

# Stage the file
git add index.html

# Check if there are changes to commit
if git diff --cached --quiet; then
    echo -e "${YELLOW}ℹ️  No changes to commit. Already up to date.${NC}"
else
    # Commit the changes
    echo -e "${GREEN}💾 Committing changes...${NC}"
    git commit -m "Deploy to GitHub Pages: $(date +'%Y-%m-%d %H:%M:%S')"
    echo -e "${GREEN}✅ Committed to gh-pages branch${NC}"
fi

# Ask if user wants to push
read -p "Push to remote? (y/N) " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo -e "${GREEN}📤 Pushing to origin/gh-pages...${NC}"
    git push origin gh-pages --force-with-lease || git push origin gh-pages
    echo -e "${GREEN}✅ Pushed to GitHub Pages!${NC}"
    echo -e "${GREEN}🌐 Your site should be available at: https://<username>.github.io/<repo>/${NC}"
else
    echo -e "${YELLOW}ℹ️  Skipped push. Run 'git push origin gh-pages' manually when ready.${NC}"
fi

# Return to original branch
echo -e "${GREEN}🔄 Returning to ${CURRENT_BRANCH} branch...${NC}"
git checkout "$CURRENT_BRANCH" 2>/dev/null || git checkout main 2>/dev/null || git checkout master 2>/dev/null

# Restore stashed changes if any
if git stash list | grep -q "Stash dist changes before gh-pages deploy"; then
    echo -e "${YELLOW}📦 Restoring stashed changes...${NC}"
    git stash pop || true
fi

echo -e "${GREEN}✨ Deployment complete!${NC}"
