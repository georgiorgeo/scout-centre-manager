# Scout Centre Manager

A management app for scout centres, covering equipment inventory, bookings, finances and yearly planning. It is being built for, and first used at, the Flambourari scout centre «Αρκουδόρεμα» (Scouts of Greece, Region of Northwestern Greece).

> **Status:** alpha, in active development

## Features

- **Inventory:** equipment items, stock counts, spreadsheet import
- **Bookings:** calendar view, booking forms, rosters, payments, equipment loans, printable sheets, statistics
- **Finance:** the centre's financial records
- **Yearly planning:** the centre's plan for the season
- **Members & access:** sign-in with Google (OAuth2), with role-based access for each centre (e.g. leader vs. member)
- **Offline-ready:** installable PWA that keeps working with no connection, which matters on a mountain with weak signal

## Tech

| Layer | Stack |
|---|---|
| Backend | Java 25, Spring Boot (Web MVC, Security + OAuth2 client, Data JPA, Validation) |
| Database | PostgreSQL 18, Flyway migrations |
| Frontend | React 19, TypeScript, Vite, React Router, PWA (service worker, offline cache) |
| Tests | JUnit 5, Spring Security Test, Testcontainers (real PostgreSQL in tests) |
| Dev | Docker Compose |

## Structure

```
server/   Spring Boot API: booking, centre, finance, inventory, security
web/      React + TypeScript PWA
```

## Run (development)

Requirements: JDK 25, Node.js, Docker.

```bash
cd server
./mvnw spring-boot:run
```

Spring Boot's Docker Compose support starts PostgreSQL from `compose.yaml` automatically.

```bash
cd web
npm install
npm run dev
```

Run the backend tests (Testcontainers needs Docker running):

```bash
cd server
./mvnw test
```

## Data policy

The repository contains only made-up data. Real personal data (members, children, parents' contact details) and credentials are never committed.
