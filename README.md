
# ROOMA

**Find your room. Find your people.**

A multilingual student housing and roommate discovery platform developed as a collaborative Software Engineering graduation project at Kırklareli University.

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?logo=supabase&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)

## Overview

Finding suitable accommodation and compatible roommates can be challenging, particularly for university students and international exchange participants.

ROOMA explores a unified approach to housing discovery by combining room listings, interactive maps, lifestyle preferences, roommate compatibility and personalized discovery tools.

## Core Features

- Room and accommodation discovery
- Interactive map-based exploration
- Roommate profiles and compatibility scoring
- Rule-based natural language search
- Room comparison and favorites
- User accounts and listing management
- Supabase authentication and storage integration
- Responsive user interfaces
- 19 selectable interface languages
- Right-to-left layout support
- Local demonstration messaging

## Matching Algorithm

ROOMA uses a deterministic, weighted compatibility algorithm based on six lifestyle criteria.

| Criterion | Weight |
|---|---:|
| Cleanliness | 25% |
| Sleep schedule | 20% |
| Smoking habits | 20% |
| Social habits | 15% |
| Guest frequency | 10% |
| Cooking habits | 10% |

The algorithm calculates similarity across these criteria and evaluates hard constraints related to smoking and pet preferences.

This approach provides an interpretable compatibility score without relying on a trained machine learning model.

## Smart Search

The rule-based search engine extracts structured filters from natural language queries.

Supported filters include:

- Neighborhood
- Maximum budget
- Rent or total cost
- Furnishing preferences
- Minimum room size

The current implementation is independent of external AI providers.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js, React |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Backend integration | Supabase |
| Database platform | PostgreSQL |
| Authentication | Supabase Auth |
| Media storage | Supabase Storage |
| Maps | Leaflet, React Leaflet |
| Code quality | ESLint |
| Version control | Git, GitHub |

## Project Structure

```text
ROOMA/
├── public/
├── src/
│   ├── app/
│   ├── components/
│   ├── data/
│   ├── lib/
│   │   └── supabase/
│   └── messages/
├── package.json
├── next.config.ts
├── tsconfig.json
└── README.md
```

## Getting Started

### Installation

```bash
git clone https://github.com/rooma-project/ROOMA.git
cd ROOMA
npm ci
```

### Environment Configuration

Create a `.env.local` file in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_publishable_key
```

A compatible Supabase project with the required database schema, storage buckets and access policies is necessary for backend-connected features.

### Development

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

### Code Quality and Production Build

```bash
npm run lint
npm run build
```

## Development Status

ROOMA is an active university graduation project.

The main branch includes the core frontend experience and initial Supabase integration. Some features still use demonstration or locally stored data.

Extended features are being developed in separate frontend and backend integration branches, including:

- Exchange student housing
- Group housing discovery
- Rental management
- Household planning
- Extended messaging
- Safety and trust tools
- Moderation and reviews

These extended features are subject to further integration and testing.

## Team and Contributions

ROOMA is developed collaboratively, with responsibilities distributed across frontend development, backend and database development, planning, integration and testing.

### Frontend Development

**Kerem Can Kuru**

- Frontend architecture and implementation
- User interface and interaction design
- Responsive layouts
- Multilingual interface development
- Housing and roommate discovery experiences
- Collaborative Git and pull request workflows

[GitHub Profile](https://github.com/keremckuru)

### Backend and Database Development

**Abdullah Baltürk**

- Database table planning
- Supabase connection and PostgreSQL tables
- User registration and sign-in system
- Room listings and listing creation
- Listing photo uploads with Supabase Storage
- Real-time messaging with Supabase Realtime

[GitHub Profile](https://github.com/Abdullahbalturrkk)

### Planning, Integration and Testing

**Ertuğrul Öztürk**

- Project requirements and test scenarios
- Frontend and backend integration
- Region selection across Erasmus cities
- Room search and listing tests
- Matching algorithm tests
- Project documentation and presentation

[GitHub Profile](https://github.com/ertugrulozturk-yazilim)

### Shared Work

| Task | Contributors |
|---|---|
| Authentication integration, favorites and messaging integration | Kerem, Abdullah |
| Interactive map, mobile compatibility and bug fixes | Kerem, Ertuğrul |
| Row Level Security, weighted matching algorithm, authorization and privacy tests | Abdullah, Ertuğrul |
| Repository setup, final system tests and delivery | All members |

## Academic Context

Kırklareli University

Department of Software Engineering

Graduation Project

---

ROOMA — Rethinking student housing through software engineering and design.
