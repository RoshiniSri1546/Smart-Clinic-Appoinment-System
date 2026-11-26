import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Scanner;

public class Main {
    private static final Scanner scanner = new Scanner(System.in);
    private static final String DEFAULT_URL = "jdbc:mysql://localhost:3306/smart_clinic";
    private static final ZoneId CLINIC_TIME_ZONE = ZoneId.of("Asia/Kolkata");

    public static void main(String[] args) throws SQLException {
        try (Connection connection = getConnection()) {
            run(connection);
        }
    }

    private static Connection getConnection() throws SQLException {
        String url = System.getenv().getOrDefault("MYSQL_URL", DEFAULT_URL);
        String user = requiredEnvironmentVariable("MYSQL_USER");
        String password = requiredEnvironmentVariable("MYSQL_PASSWORD");
        return DriverManager.getConnection(url, user, password);
    }

    private static String requiredEnvironmentVariable(String name) {
        String value = System.getenv(name);
        if (value == null || (name.equals("MYSQL_USER") && value.isBlank())) {
            throw new IllegalStateException(
                "Set the " + name + " environment variable before starting the application."
            );
        }
        return value;
    }

    private static void run(Connection connection) throws SQLException {
        System.out.println("=== Smart Clinic Appointment System ===");

        boolean running = true;
        while (running) {
            showMenu();
            int choice = readInt("Choose an option: ");

            switch (choice) {
                case 1 -> showDoctors(connection);
                case 2 -> bookAppointment(connection);
                case 3 -> listAppointments(connection);
                case 4 -> cancelAppointment(connection);
                case 5 -> {
                    running = false;
                    System.out.println("Thank you for using the clinic system.");
               }
               default -> System.out.println("Please choose an option from 1 to 5.");
           }
       }
   }

   private static void showMenu() {
       System.out.println("\n1. View doctors");
       System.out.println("2. Book an appointment");
       System.out.println("3. View appointments");
       System.out.println("4. Cancel an appointment");
       System.out.println("5. Exit");
   }

   private static void showDoctors(Connection connection) throws SQLException {
       showDoctors(getDoctors(connection));
   }

   private static void showDoctors(List<Doctor> doctors) {
       System.out.println("\nAvailable doctors:");
       if (doctors.isEmpty()) {
           System.out.println("No active doctors are available.");
           return;
       }
       for (int i = 0; i < doctors.size(); i++) {
           System.out.printf("%d. %s%n", i + 1, doctors.get(i).displayName());
       }
   }

   private static List<Doctor> getDoctors(Connection connection) throws SQLException {
       List<Doctor> doctors = new ArrayList<>();
       String sql = """
           SELECT doctor_id, name, specialty
           FROM doctors
           WHERE is_active = TRUE
           ORDER BY doctor_id
           """;
       try (Statement statement = connection.createStatement();
            ResultSet results = statement.executeQuery(sql)) {
           while (results.next()) {
               doctors.add(new Doctor(
                   results.getInt("doctor_id"),
                   results.getString("name"),
                   results.getString("specialty")
               ));
           }
       }
       return doctors;
   }

   private static void bookAppointment(Connection connection) throws SQLException {
       System.out.print("Patient name: ");
       String patientName = scanner.nextLine().trim();
       if (patientName.isEmpty()) {
           System.out.println("Patient name cannot be empty.");
           return;
       }
       if (patientName.length() > 80) {
           System.out.println("Patient name cannot be longer than 80 characters.");
           return;
       }
       System.out.print("Patient phone or email: ");
       String contact = normalizeContact(scanner.nextLine());
       if (contact == null) {
           System.out.println("Enter a valid email address or Indian mobile number.");
           return;
       }

       List<Doctor> doctors = getDoctors(connection);
       if (doctors.isEmpty()) {
           System.out.println("No active doctors are available.");
           return;
       }
       showDoctors(doctors);
       int doctorChoice = readInt("Choose a doctor: ");
       if (doctorChoice < 1 || doctorChoice > doctors.size()) {
           System.out.println("Invalid doctor selection.");
           return;
       }

       LocalDate date;
       try {
           System.out.print("Appointment date (YYYY-MM-DD): ");
           date = LocalDate.parse(scanner.nextLine().trim());
           if (date.isBefore(LocalDate.now(CLINIC_TIME_ZONE))) {
               System.out.println("Appointment date cannot be in the past.");
               return;
           }
       } catch (DateTimeParseException e) {
           System.out.println("Invalid date. Use YYYY-MM-DD.");
           return;
       }

       LocalTime time;
       try {
           System.out.print("Appointment time (HH:MM, 24-hour): ");
           time = LocalTime.parse(scanner.nextLine().trim());
       } catch (DateTimeParseException e) {
           System.out.println("Invalid time. Use HH:MM, for example 14:30.");
           return;
       }
       if (date.equals(LocalDate.now(CLINIC_TIME_ZONE))
           && !time.isAfter(LocalTime.now(CLINIC_TIME_ZONE))) {
           System.out.println("Appointment time must be in the future.");
           return;
       }

       Doctor doctor = doctors.get(doctorChoice - 1);
       String scheduleQuery = """
           SELECT 1
           FROM doctor_working_hours
           WHERE doctor_id = ? AND day_of_week = ?
             AND ? >= opens_at
             AND MOD(TIME_TO_SEC(TIMEDIFF(?, opens_at)), 1800) = 0
             AND ADDTIME(?, '00:30:00') <= closes_at
           """;
       try (PreparedStatement statement = connection.prepareStatement(scheduleQuery)) {
           statement.setInt(1, doctor.id);
           statement.setInt(2, date.getDayOfWeek().getValue());
           statement.setTime(3, java.sql.Time.valueOf(time));
           statement.setTime(4, java.sql.Time.valueOf(time));
           statement.setTime(5, java.sql.Time.valueOf(time));
           try (ResultSet results = statement.executeQuery()) {
               if (!results.next()) {
                   System.out.println("That time is outside the doctor's working hours.");
                   return;
               }
           }
       }

       String slotQuery = """
           SELECT 1
           FROM appointments
           WHERE doctor_id = ? AND appointment_date = ? AND appointment_time = ?
             AND status = 'booked'
           """;
       try (PreparedStatement statement = connection.prepareStatement(slotQuery)) {
           statement.setInt(1, doctor.id);
           statement.setDate(2, java.sql.Date.valueOf(date));
           statement.setTime(3, java.sql.Time.valueOf(time));
           try (ResultSet results = statement.executeQuery()) {
               if (results.next()) {
                   System.out.println("That doctor already has an appointment at this time.");
                   return;
               }
           }
       }

       long patientId = findOrCreatePatient(connection, patientName, contact);
       String insertSql = """
           INSERT INTO appointments
               (patient_name, patient_id, contact, doctor_id, appointment_date, appointment_time)
           VALUES (?, ?, ?, ?, ?, ?)
           """;
       try (PreparedStatement statement = connection.prepareStatement(
               insertSql, Statement.RETURN_GENERATED_KEYS)) {
           statement.setString(1, patientName);
           statement.setLong(2, patientId);
           statement.setString(3, contact);
           statement.setInt(4, doctor.id);
           statement.setDate(5, java.sql.Date.valueOf(date));
           statement.setTime(6, java.sql.Time.valueOf(time));
           statement.executeUpdate();
           try (ResultSet keys = statement.getGeneratedKeys()) {
               if (!keys.next()) {
                   throw new SQLException("The database did not return an appointment ID.");
               }
               System.out.println(
                   "Appointment booked. Your appointment ID is " + keys.getLong(1) + "."
               );
           }
       } catch (SQLException e) {
           if (e.getErrorCode() == 1062) {
               System.out.println("That doctor already has an appointment at this time.");
               return;
           }
           throw e;
       }
   }

   private static void listAppointments(Connection connection) throws SQLException {
       List<Appointment> appointments = new ArrayList<>();
       String sql = """
           SELECT a.appointment_id, a.patient_name, d.name, d.specialty,
                  a.appointment_date, a.appointment_time, a.status
           FROM appointments AS a
           JOIN doctors AS d ON d.doctor_id = a.doctor_id
           ORDER BY a.appointment_date, a.appointment_time, a.appointment_id
           """;
       try (Statement statement = connection.createStatement();
            ResultSet results = statement.executeQuery(sql)) {
           while (results.next()) {
               appointments.add(new Appointment(
                   results.getLong("appointment_id"),
                   results.getString("patient_name"),
                   results.getString("name"),
                   results.getString("specialty"),
                   results.getDate("appointment_date").toLocalDate(),
                   results.getTime("appointment_time").toLocalTime(),
                   results.getString("status")
               ));
           }
       }

       if (appointments.isEmpty()) {
           System.out.println("No appointments are currently booked.");
           return;
       }

       System.out.println("\nAppointments:");
       for (Appointment appointment : appointments) {
           System.out.println(appointment);
       }
   }

   private static void cancelAppointment(Connection connection) throws SQLException {
       long id = readLong("Enter the appointment ID to cancel: ");
       String sql = """
           UPDATE appointments
           SET status = 'cancelled'
           WHERE appointment_id = ? AND status = 'booked'
           """;
       try (PreparedStatement statement = connection.prepareStatement(sql)) {
           statement.setLong(1, id);
           if (statement.executeUpdate() == 1) {
               System.out.println("Appointment cancelled.");
               return;
           }
       }
       String statusSql = "SELECT status FROM appointments WHERE appointment_id = ?";
       try (PreparedStatement statement = connection.prepareStatement(statusSql)) {
           statement.setLong(1, id);
           try (ResultSet results = statement.executeQuery()) {
               System.out.println(results.next()
                   ? "Appointment is already " + results.getString("status") + "."
                   : "No appointment found with that ID.");
           }
       }
   }

   private static String normalizeContact(String value) {
       String contact = value.trim();
       if (contact.length() > 254) {
           return null;
       }
       String normalized = contact.replaceAll("[\\s()-]", "");
       if (normalized.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
           return normalized.toLowerCase(Locale.ROOT);
       }
       if (!normalized.matches("^(?:\\+?91)?[6-9]\\d{9}$")) {
           return null;
       }
       if (normalized.startsWith("+91")) {
           return normalized.substring(3);
       }
       return normalized.startsWith("91") && normalized.length() == 12
           ? normalized.substring(2)
           : normalized;
   }

   private static long findOrCreatePatient(
       Connection connection, String patientName, String contact
   ) throws SQLException {
       boolean isEmail = contact.contains("@");
       String insertSql = isEmail
           ? """
               INSERT INTO patients (name, email) VALUES (?, ?)
               ON DUPLICATE KEY UPDATE name = VALUES(name)
               """
           : """
               INSERT INTO patients (name, phone) VALUES (?, ?)
               ON DUPLICATE KEY UPDATE name = VALUES(name)
               """;
       try (PreparedStatement statement = connection.prepareStatement(insertSql)) {
           statement.setString(1, patientName);
           statement.setString(2, contact);
           statement.executeUpdate();
       }
       String lookupSql = isEmail
           ? "SELECT patient_id FROM patients WHERE email = ?"
           : "SELECT patient_id FROM patients WHERE phone = ?";
       try (PreparedStatement statement = connection.prepareStatement(lookupSql)) {
           statement.setString(1, contact);
           try (ResultSet results = statement.executeQuery()) {
               if (!results.next()) {
                   throw new SQLException("The database did not return a patient ID.");
               }
               return results.getLong("patient_id");
           }
       }
   }

   private static int readInt(String prompt) {
       System.out.print(prompt);
       try {
           return Integer.parseInt(scanner.nextLine().trim());
       } catch (NumberFormatException e) {
           return -1;
       }
   }

   private static long readLong(String prompt) {
       System.out.print(prompt);
       try {
           return Long.parseLong(scanner.nextLine().trim());
       } catch (NumberFormatException e) {
           return -1;
       }
   }

   private static class Doctor {
       private final int id;
       private final String name;
       private final String specialty;

       private Doctor(int id, String name, String specialty) {
           this.id = id;
           this.name = name;
           this.specialty = specialty;
       }

       private String displayName() {
           return "Dr. " + name + " - " + specialty;
       }
   }

   private static class Appointment {
       private final long id;
       private final String patientName;
       private final String doctorName;
       private final String specialty;
       private final LocalDate date;
       private final LocalTime time;
       private final String status;

       private Appointment(long id, String patientName, String doctorName,
                           String specialty, LocalDate date, LocalTime time, String status) {
           this.id = id;
           this.patientName = patientName;
           this.doctorName = doctorName;
           this.specialty = specialty;
           this.date = date;
           this.time = time;
           this.status = status;
       }

       @Override
       public String toString() {
           return "ID: " + id + " | Patient: " + patientName
               + " | Doctor: Dr. " + doctorName + " - " + specialty
               + " | Date: " + date
               + " | Time: " + time
               + " | Status: " + status;
       }
   }
}
