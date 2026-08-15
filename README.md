# AI_REALESTATE_ARCHITECT_PLATFORM

Module 1: AI Floor Plan Generator

## Overview

A simple web application for generating three valid floor-plan options from plot dimensions and room requirements.

## Tech stack

- Frontend: React + Vite + TypeScript
- Backend: FastAPI
- Database: SQLite (for shortlist storage)

## Run locally

1. Backend
   - `cd backend`
   - `python -m venv .venv`
   - Activate the environment
   - `pip install -r requirements.txt`
   - `uvicorn main:app --reload --port 8000`

2. Frontend
   - `cd frontend`
   - `npm install`
   - `npm run dev`

3. Open the app in browser at `http://localhost:5173`

## Notes

- This repository implements only Module 1: floor-plan generation.
- The backend generates three constraint-based layout options and scores them.
- The frontend displays plan previews, comparison, and shortlist functionality.
