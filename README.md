# Smart Clinic Appointment System

A clinic appointment booking portal backed by MySQL. The Spring Boot
application serves the web portal and its REST API from the same origin. A
Java console application remains available as a front-desk tool; both booking
channels use the same database.

## Project components

| Component | Responsibility |
| --- | --- |
| `index.html`, `styles.css`, `app.js` | Patient-facing portal: doctor list, schedules, available slots, booking, appointment history, and cancellation |
| `src/main/java/clinic/api/ClinicApiApplication.java` | Spring Boot application entry point |
| `src/main/java/clinic/api/ClinicController.java` | REST endpoints, slot selection, validation, patient matching, and appointment status changes |
| `src/main/resources/application.properties` | MySQL connection settings, supplied through environment variables |
| `Main.java` | Java console for front-desk booking, appointment lookup, and cancellation |
| `database.sql` | MySQL database, tables, doctor seed data, and starter working hours |
| `pom.xml` | Java 17, Spring Boot, JDBC, validation, and MySQL dependencies/build configuration |

## Open the standalone demo

For a quick preview, open `index.html` directly in a browser. The portal uses
sample specialists and saves demo appointments in that browser only; they are
not sent to the clinic or shared with the database. For live appointments,
follow the setup below and open the portal through Spring Boot instead.

## Booking and cancellation flow

1. The browser loads the portal from Spring Boot at `http://localhost:8080`.
2. The portal requests active doctors, their consultation fees and working
   hours, and appointment history.
3. When a patient selects a doctor and date, the portal requests that doctor's
   available slots. The API builds 30-minute slots from the doctor's working
   hours, excludes past slots and currently booked appointments, and returns
   the remaining choices.
4. On booking, the API validates the patient details, doctor, future date/time,
   and working schedule. It finds or creates a patient by phone or email, then
   inserts an appointment with status `booked`. MySQL enforces one active
   booking per doctor/date/time.
5. Cancellation updates the appointment status to `cancelled`; it does not
   delete the row. The booking remains in history and the slot becomes
   available again. The console uses the same status behavior.

## Data model

- **doctors** — name, specialty, optional `consultation_fee`, and active flag.
- **doctor_working_hours** — one row per doctor and working period. Days use
  ISO numbering: Monday `1` through Sunday `7`. Multiple periods on one day
  are supported, for example a morning and afternoon session.
- **patients** — name, phone, and email. Phone and email are unique when
  supplied; at least one must be present. The portal and console currently
  collect one contact method per booking.
- **appointments** — patient link, patient-name/contact snapshot, doctor,
  date/time, optional reason, status, and creation time. Older appointments
  may have no patient link; their history is retained.

Appointment statuses are `booked`, `completed`, `cancelled`, and `no-show`.
Only `booked` appointments occupy a slot. The database uses a generated
booking key and unique index to allow cancelled/completed history to coexist
with a new active booking at the same time.

## Requirements

- Java 17
- Maven 3.6.3 or later
- MySQL 8.0.16 or later

## Set up MySQL (Windows)

1. For a new database, import `database.sql` from this project directory:

   ```powershell
   cmd /c "mysql -u root -p < database.sql"
   ```

   If `mysql` is not on PATH, use the installed MySQL Server executable:

   ```powershell
   cmd /c """C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe"" -u root -p < database.sql"
   ```

   The starter doctors have no fee configured. Their starter schedule is
   Monday-Saturday, 09:00-12:00 and 13:00-16:00. Configure the clinic's actual
   fees and schedules before accepting real bookings.

2. If upgrading an existing database, back it up first. `database.sql`
   initializes a new schema; it does not migrate existing tables. Apply the
   schema changes using your MySQL migration tool or Workbench: add doctor
   fees and working hours, create the patients table, add appointment patient
   links and statuses, and replace the old slot uniqueness rule so cancelled
   bookings do not block rebooking. Preserve existing appointment rows.

## Configure clinic fees and working hours

The starter database intentionally leaves fees unset rather than inventing
clinic prices. Set fees and adjust working-hour rows using MySQL Workbench or
your usual database administration tool. Each working-hours row represents a
same-day time range; use multiple rows for split shifts. The portal displays
the configured schedule and the API only offers slots that fit a full
30-minute appointment inside a working period.

## Configure and run

Set credentials in PowerShell before starting either application:

```powershell
$env:MYSQL_USER = "root"
$env:MYSQL_PASSWORD = Read-Host "MySQL password"
# Optional when using a non-default URL:
$env:MYSQL_URL = "jdbc:mysql://localhost:3306/smart_clinic"
```

`MYSQL_URL` defaults to `jdbc:mysql://localhost:3306/smart_clinic`.
`MYSQL_USER` and `MYSQL_PASSWORD` must be set. These are read from the
environment and are not stored in source files.

Start the web portal and API:

```powershell
mvn spring-boot:run
```

Open `http://localhost:8080`. To package a runnable jar:

```powershell
mvn package
java -jar target/smart-clinic-1.0.0.jar
```

To run the front-desk console in a separate PowerShell window:

```powershell
mvn compile exec:java
```

Both apps use the same credentials and MySQL database. The console requests a
patient name and phone/email, supports booking during configured working
hours, lists appointment statuses, and marks booked appointments cancelled.

## REST API

All endpoints are served from the same origin as the portal:

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/doctors` | List active doctors with fee and working-hours data |
| `GET` | `/doctors/{id}/slots?date=YYYY-MM-DD` | List future, unbooked slots within that doctor's schedule |
| `GET` | `/appointments` | Return appointment history, including status |
| `POST` | `/appointments` | Create or match a patient and book an appointment |
| `DELETE` | `/appointments/{id}` | Mark a booked appointment as cancelled (idempotent for already-cancelled appointments) |

Example booking request:

```json
{
  "patientName": "Asha Raman",
  "contact": "asha@example.com",
  "doctorId": 1,
  "date": "2026-12-01",
  "time": "09:30",
  "reason": "Routine consultation"
}
```

The contact must be a valid email address or Indian mobile number. Date and
time must be in the future, and the requested slot must be in the doctor's
working hours.

## Application configuration and limitations

- `src/main/resources/application.properties` maps `MYSQL_URL`,
  `MYSQL_USER`, and `MYSQL_PASSWORD` to Spring's datasource settings.
- The API and portal use the same host and port, so no separate frontend
  server or CORS configuration is needed.
- Appointment dates and availability checks use the `Asia/Kolkata` timezone.
- This project currently has no login, roles, or authorization. The API
  returns clinic appointment history and should remain on a trusted local or
  private network until authentication and access controls are added.
