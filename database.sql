CREATE DATABASE IF NOT EXISTS smart_clinic
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE smart_clinic;

CREATE TABLE IF NOT EXISTS doctors (
    doctor_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    specialty VARCHAR(100) NOT NULL,
    consultation_fee DECIMAL(10, 2) NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    PRIMARY KEY (doctor_id),
    UNIQUE KEY uq_doctors_name (name)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS doctor_working_hours (
    doctor_id INT UNSIGNED NOT NULL,
    day_of_week TINYINT UNSIGNED NOT NULL,
    opens_at TIME NOT NULL,
    closes_at TIME NOT NULL,
    PRIMARY KEY (doctor_id, day_of_week, opens_at),
    CONSTRAINT chk_doctor_working_hours
        CHECK (day_of_week BETWEEN 1 AND 7 AND opens_at < closes_at),
    CONSTRAINT fk_working_hours_doctor
        FOREIGN KEY (doctor_id) REFERENCES doctors (doctor_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS patients (
    patient_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    name VARCHAR(80) NOT NULL,
    phone VARCHAR(30) NULL,
    email VARCHAR(254) NULL,
    PRIMARY KEY (patient_id),
    UNIQUE KEY uq_patients_phone (phone),
    UNIQUE KEY uq_patients_email (email),
    CONSTRAINT chk_patient_contact
        CHECK (phone IS NOT NULL OR email IS NOT NULL)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS appointments (
    appointment_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    patient_name VARCHAR(80) NOT NULL,
    patient_id BIGINT UNSIGNED NULL,
    contact VARCHAR(254) NOT NULL DEFAULT '',
    doctor_id INT UNSIGNED NOT NULL,
    appointment_date DATE NOT NULL,
    appointment_time TIME NOT NULL,
    reason VARCHAR(240) NOT NULL DEFAULT '',
    status VARCHAR(20) NOT NULL DEFAULT 'booked',
    active_slot TINYINT GENERATED ALWAYS AS (
        CASE WHEN status = 'booked' THEN 1 ELSE NULL END
    ) STORED,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (appointment_id),
    UNIQUE KEY uq_appointments_doctor_slot
        (doctor_id, appointment_date, appointment_time, active_slot),
    KEY idx_appointments_date_time (appointment_date, appointment_time),
    CONSTRAINT chk_appointment_status
        CHECK (status IN ('booked', 'completed', 'cancelled', 'no-show')),
    CONSTRAINT fk_appointments_patient
        FOREIGN KEY (patient_id) REFERENCES patients (patient_id)
        ON UPDATE CASCADE
        ON DELETE SET NULL,
    CONSTRAINT fk_appointments_doctor
        FOREIGN KEY (doctor_id) REFERENCES doctors (doctor_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE=InnoDB;

UPDATE doctors
SET name = CASE name
    WHEN 'Kavitha1506' THEN 'Kavitha Raman'
    WHEN 'Arjun1306' THEN 'Arjun Kumar'
    WHEN 'Nila1106' THEN 'Nila Srinivasan'
    ELSE name
END
WHERE name IN ('Kavitha1506', 'Arjun1306', 'Nila1106');

INSERT INTO doctors (name, specialty)
VALUES
    ('Kavitha Raman', 'General Physician'),
    ('Arjun Kumar', 'Cardiologist'),
    ('Nila Srinivasan', 'Dermatologist')
ON DUPLICATE KEY UPDATE specialty = VALUES(specialty);

INSERT IGNORE INTO doctor_working_hours (doctor_id, day_of_week, opens_at, closes_at)
SELECT d.doctor_id, schedule.day_of_week, schedule.opens_at, schedule.closes_at
FROM doctors AS d
CROSS JOIN (
    SELECT 1 AS day_of_week, TIME('09:00:00') AS opens_at, TIME('12:00:00') AS closes_at
    UNION ALL SELECT 1, TIME('13:00:00'), TIME('16:00:00')
    UNION ALL SELECT 2, TIME('09:00:00'), TIME('12:00:00')
    UNION ALL SELECT 2, TIME('13:00:00'), TIME('16:00:00')
    UNION ALL SELECT 3, TIME('09:00:00'), TIME('12:00:00')
    UNION ALL SELECT 3, TIME('13:00:00'), TIME('16:00:00')
    UNION ALL SELECT 4, TIME('09:00:00'), TIME('12:00:00')
    UNION ALL SELECT 4, TIME('13:00:00'), TIME('16:00:00')
    UNION ALL SELECT 5, TIME('09:00:00'), TIME('12:00:00')
    UNION ALL SELECT 5, TIME('13:00:00'), TIME('16:00:00')
    UNION ALL SELECT 6, TIME('09:00:00'), TIME('12:00:00')
    UNION ALL SELECT 6, TIME('13:00:00'), TIME('16:00:00')
) AS schedule
WHERE d.name IN ('Kavitha Raman', 'Arjun Kumar', 'Nila Srinivasan');
