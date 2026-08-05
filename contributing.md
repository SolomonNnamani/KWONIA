# Contributing to KWONIA

Welcome to the KWONIA codebase.

This document explains how we collaborate as a team.

---

## Repository Structure

admin/
Administrative dashboard.

web/
Next.js frontend application.

api/
Go Fiber backend API.

---

## Branch Strategy

main
- Production-ready code only.

develop
- Main development branch.

feature/*
- Every new feature or task gets its own branch.

Examples:

feature/profile

feature/landing-page

feature/matchmaking

fix/socket-timeout

docs/readme

Never work directly on `main`.

---

## Starting a Task

Always begin from the latest develop branch.

git checkout develop

git pull

git checkout -b feature/your-feature

Example:

git checkout -b feature/profile-page

---

## Commits

Write meaningful commit messages.

Good:

Add queue status component

Implement OTP verification

Fix WebSocket reconnect bug

Bad:

update

fix

done

changes

---

## Pull Requests

When your feature is complete:

1. Push your branch.

2. Open a Pull Request into `develop`.

3. Wait for review before merging.

---

## Code Style

- Keep components small and reusable.
- Avoid unnecessary complexity.
- Follow existing folder structure.
- Keep files organized.
- Write readable code.

---

## Communication

If you're blocked for more than a few hours,
communicate it early.

If requirements are unclear,
ask questions before implementing.

Never assume.

---

## Repository Rules

Never force push.

Never rewrite shared history.

Never commit secrets or API keys.

Never commit directly to `main`.

Always pull before starting new work.

---

Happy building 🚀