# Library Management System

A full-stack library management application developed using React, NestJS, Prisma, and PostgreSQL. The system supports book discovery, user authentication, personal reading lists, borrowing requests, overdue fine calculations, and study-space reservations.

The application follows a client-server architecture, with a React frontend consuming RESTful APIs provided by a NestJS backend.

## 1. Project Objectives

The project aims to develop an integrated library management platform that allows patrons to discover and interact with library resources while enabling librarians to manage borrowing and reservation workflows.

The main objectives are:

- Build a responsive React frontend integrated with a backend REST API.
- Implement authentication and role-based authorization.
- Support book searching, genre filtering, and individual book details.
- Implement persistent personal reading lists.
- Develop a complete borrowing request workflow.
- Calculate overdue borrowing fines.
- Support study-space reservations and prevent conflicting bookings.
- Maintain reliable database operations using Prisma and PostgreSQL.
- Validate application functionality through unit and end-to-end testing.

## 2. Technology Stack

| Component | Technology |
|---|---|
| Frontend framework | React 19 |
| Frontend build tool | Vite |
| Routing | React Router 7 |
| Backend framework | NestJS |
| Backend language | TypeScript |
| ORM | Prisma 6 |
| Database | PostgreSQL |
| Database hosting | Neon |
| Authentication | JWT-based authentication |
| Password hashing | Node.js scrypt |
| Testing | Vitest |
| API communication | HTTP / REST |

## 3. Application Architecture

The application is divided into three principal layers:

1. **Frontend:** React components, pages, contexts, and API communication.
2. **Backend:** NestJS controllers, services, authentication, authorization, and business logic.
3. **Database:** PostgreSQL with Prisma ORM for data persistence and relational operations.

```text
                    PATRON / LIBRARIAN
                            |
                            v
                   REACT FRONTEND
                     Vite + React
                            |
                     React Router
                            |
                     API Requests
                            |
                            v
                    NESTJS REST API
                            |
              +-------------+-------------+
              |             |             |
              v             v             v
           Auth          Books        Borrowing
              |             |             |
              +-------------+-------------+
                            |
                       Bookings
                            |
                            v
                       PRISMA ORM
                            |
                            v
                       POSTGRESQL
                         (Neon)
```

## 4. Frontend Implementation

The frontend is located in the `client/` directory.

### 4.1 Application Routing

The application uses React Router and `BrowserRouter` to manage navigation.

The application entry point wraps the application with the router and required context providers.

The main application routes include:

- Home page.
- Individual book details.
- Login and registration.
- Personal reading list.
- Borrowing requests.
- Study-space bookings.
- Administrative pages.

### 4.2 Home Page and Shared State

The HomePage manages shared search and genre-filter state.

The selected genre and search query are passed to the relevant child components.

This separates the responsibility of collecting user input from the responsibility of retrieving and displaying books.

### 4.3 Book Discovery

The BookGrid component retrieves books from the backend API.

It supports:

- Loading indicators while retrieving data.
- Error handling when API requests fail.
- Empty-state messages when no books match the criteria.
- Displaying book results.
- Search and genre filtering.

Search input uses debouncing to reduce unnecessary API requests while the user types.

### 4.4 Book Details

The BookDetail page retrieves an individual book using its route parameter.

The selected book's information is displayed independently of the main book listing.

### 4.5 Reading List

The ReadingListContext manages reading-list state using React's Context API and reducer pattern.

Supported actions include:

- `ADD_BOOK`
- `REMOVE_BOOK`
- `CLEAR_LIST`

The reading list is persisted in browser local storage so that saved books remain available across page reloads.

### 4.6 Authentication and Protected Routes

The authentication context manages the current user and authentication state.

The application supports:

- User registration.
- Login and logout.
- JWT access-token storage.
- Current-user persistence.
- Protected routes.
- Role-based access for librarian functionality.

Authentication state is managed centrally rather than independently in individual pages.

### 4.7 Study-Space Booking Interface

The study-space booking interface allows authenticated users to select a study space and provide reservation details.

The frontend collects:

- Study-space identifier.
- Reservation date.
- Start time.
- End time.

The backend validates the request and checks for conflicting reservations.

## 5. Backend Implementation

The backend is located in the `api/` directory and follows NestJS's modular architecture.

Major modules include:

- Authentication.
- Books.
- Genres.
- Borrow requests.
- Bookings.
- Study spaces.
- Administration.
- Prisma database integration.

Controllers expose HTTP endpoints, while services contain the business logic and database operations.

## 6. Database Design

PostgreSQL is used as the persistent data store, with Prisma providing database access and migration management.

The database includes entities for:

- Users.
- Genres.
- Books.
- Reviews.
- Borrow requests.
- Study spaces.
- Bookings.

The schema uses relationships, constraints, and indexes to support consistent data access.

### 6.1 Borrowing Data Model

The borrowing workflow uses the following statuses:

| Status | Description |
|---|---|
| `PENDING` | A patron has submitted a borrowing request. |
| `APPROVED` | An authorized librarian has approved the request. |
| `REJECTED` | The request has been rejected. |
| `RETURNED` | The borrowed book has been returned. |

The borrowing records maintain the information required to track the patron, book, request status, due date, return date, and applicable fine.

### 6.2 Booking Data Model

Study-space reservations are represented through the `spaces` and `bookings` database models.

The booking workflow supports pending and confirmed reservations, with validation to prevent overlapping reservations for the same study space.

## 7. Borrowing Workflow and Fine Calculation

The borrowing module manages the lifecycle of book borrowing requests.

The workflow is:

1. A patron selects a book and submits a borrowing request.
2. The backend validates the requested book.
3. A borrowing record is created with a pending status.
4. An authorized librarian reviews the request.
5. The librarian approves or rejects the request.
6. When approved, book availability is updated and the due date is assigned.
7. When the book is returned, the borrowing record is updated and any overdue fine is calculated.
8. Book availability is restored.

### 7.1 Fine Calculation

The fine calculator is implemented as a separate function so that it can be tested independently.

The calculation uses:

- The borrowing due date.
- The actual return date.
- The configured daily fine rate.

The calculation is based on overdue days:

```text
Overdue Days = Maximum of 0 and the ceiling of:

(Return Date - Due Date) / 24 hours

Fine Amount = Overdue Days × Daily Fine Rate
```

The daily rate is configurable through the backend environment variable:

```env
FINE_RATE_PER_DAY=5
```

The default borrowing period is configurable through:

```env
LOAN_PERIOD_DAYS=14
```

Unit tests verify that timely returns do not incur a fine and that overdue returns are charged according to the configured rate.

## 8. Study-Space Booking Workflow

The booking module enables patrons to request study-space reservations.

The backend validates reservation information and checks existing bookings before creating a new reservation.

The conflict check considers:

- Study-space identifier.
- Reservation date.
- Existing booking status.
- Start and end times.

Two reservations conflict when their time intervals overlap for the same space and date.

This prevents multiple users from reserving the same study space during overlapping periods.

## 9. Authentication and Security

The application implements authentication and role-based access control.

Security mechanisms include:

- Password hashing using `scrypt`.
- Signed JWT-based authentication.
- Authentication guards.
- Librarian authorization guards.
- Protected frontend routes.
- Server-side validation of restricted operations.
- Environment-based configuration for database credentials and application settings.

The backend remains responsible for enforcing access permissions. Frontend route protection is not treated as a replacement for API authorization.

## 10. API Organization

The REST API is organized around the following resources:

| Resource | Purpose |
|---|---|
| `/auth` | Registration and login |
| `/books` | Book listing and individual book details |
| `/genres` | Genre information |
| `/borrow-requests` | Borrowing request operations |
| `/spaces` | Study-space information |
| `/bookings` | Study-space reservation operations |
| `/admin` | Administrative operations |

The API uses HTTP methods appropriate to the operation, including GET, POST, PATCH, and DELETE where supported.

Authentication and authorization requirements are enforced at the backend endpoint level.

## 11. Installation and Configuration

### 11.1 Prerequisites

- Node.js.
- npm.
- PostgreSQL or Neon PostgreSQL.
- Git.
- A compatible development environment.

The project supports development using Windows Subsystem for Linux 2 (WSL2) with Ubuntu.

### 11.2 Clone the Project

```bash
git clone <repository-url>
cd library-management-system
```

### 11.3 Configure the Backend

```bash
cd api
npm install
cp .env.example .env
```

Configure the environment variables:

```env
DATABASE_URL="your-postgresql-connection-string"
CLIENT_ORIGIN="http://localhost:5173"
FINE_RATE_PER_DAY=5
LOAN_PERIOD_DAYS=14
```

Use the actual connection string for the configured database. Keep credentials out of source control.

### 11.4 Apply Database Migrations

```bash
npx prisma migrate deploy
```

Run the project's configured seed procedure if initial reference data is required.

### 11.5 Start the Backend

```bash
npm run start:dev
```

The backend is available at:

```text
http://localhost:3000
```

### 11.6 Configure the Frontend

Open a second terminal:

```bash
cd library-management-system/client
npm install
cp .env.example .env
```

Configure the API URL:

```env
VITE_API_URL=http://localhost:3000
```

### 11.7 Start the Frontend

```bash
npm run dev
```

The frontend is available at:

```text
http://localhost:5173
```

## 12. Testing and Verification

Testing is performed at multiple levels to validate application behavior and business rules.

### 12.1 Unit Tests

Run backend unit tests:

```bash
cd api
npm run test
```

These tests cover individual services, authentication, authorization, configuration, and business logic.

### 12.2 End-to-End API Tests

Run:

```bash
npm run test:e2e
```

The E2E tests exercise backend endpoints and application workflows through HTTP requests.

The test environment uses a separate database configuration. Ensure `.env.test` points to the dedicated test database before executing the suite.

### 12.3 Backend Production Build

```bash
npm run build
```

### 12.4 Frontend Production Build

From the `client/` directory:

```bash
npm run build
```

A successful production build verifies that the frontend source can be compiled for deployment.

### 12.5 Quality Assurance Scope

The verification strategy covers:

- User registration and login.
- Authentication token validation.
- Role-based authorization.
- Book and genre operations.
- Borrowing request creation and status transitions.
- Book availability updates.
- Fine calculation.
- Study-space booking validation.
- Booking conflict detection.
- Application health.

## 13. Project Structure

```text
library-management-system/
│
├── api/
│   ├── prisma/
│   │   ├── migrations/
│   │   └── schema.prisma
│   │
│   ├── src/
│   │   ├── auth/
│   │   ├── books/
│   │   ├── genres/
│   │   ├── borrow-requests/
│   │   ├── bookings/
│   │   ├── spaces/
│   │   ├── admin/
│   │   ├── common/
│   │   ├── prisma/
│   │   └── app.module.ts
│   │
│   ├── test/
│   ├── .env.example
│   └── package.json
│
├── client/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── styles.css
│   │
│   ├── .env.example
│   ├── vite.config.js
│   └── package.json
│
└── README.md
```

## 14. Future Improvements

Potential improvements beyond the current implementation include:

- Frontend unit and integration testing.
- API documentation using Swagger/OpenAPI.
- Centralized logging and monitoring.
- Automated CI/CD pipelines.
- Production deployment configuration.
- Audit logging for administrative operations.
- Additional reporting and analytics.

## 15. Conclusion

The Library Management System integrates frontend development, backend API engineering, relational database design, authentication, and business workflow implementation.

The completed functionality covers the core requirements of book discovery, reading-list management, user authentication, borrowing requests, overdue fine calculation, and study-space reservations.

The project demonstrates the integration of React, NestJS, Prisma, and PostgreSQL into a full-stack application, with unit and end-to-end tests supporting backend quality assurance.