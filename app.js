let doctors = [];
let appointments = [];
let doctorsLoaded = false;
let appointmentLoadError = "";
const standaloneDemo = window.location.protocol === "file:";
const demoAppointmentsKey = "morrow-clinic-demo-appointments";
const starterWorkingHours = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"]
  .flatMap(day => [
    { day, opensAt: "09:00:00", closesAt: "12:00:00" },
    { day, opensAt: "13:00:00", closesAt: "16:00:00" }
  ]);
const starterDoctors = [
  { key: "kavitha-raman", name: "Kavitha Raman", specialty: "General Physician", consultationFee: null, workingHours: starterWorkingHours },
  { key: "arjun-kumar", name: "Arjun Kumar", specialty: "Cardiologist", consultationFee: null, workingHours: starterWorkingHours },
  { key: "nila-srinivasan", name: "Nila Srinivasan", specialty: "Dermatologist", consultationFee: null, workingHours: starterWorkingHours }
];
const doctorImages = {
  "General Physician": "https://png.pngtree.com/png-vector/20240528/ourmid/pngtree-indian-doctor-woman-smiling-at-camera-png-image_12531120.png",
  Cardiologist: "https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=180&h=220&q=80",
  Dermatologist: "https://static.vecteezy.com/system/resources/thumbnails/047/883/550/small/young-indian-female-doctor-isolated-photo.jpg"
};

const translations = {
  en: {
    mainNavigation: "Main navigation", clinicHome: "Morrow Clinic Chennai home", chooseLanguage: "Choose language",
    workspace: "Workspace", overview: "Overview", appointments: "Appointments", careTeam: "Care team",
    needHelp: "Need a hand?", helpCopy: "Our team is here to help.", myClinic: "My clinic", patientPortal: "Patient portal",
    clinicLocation: "Chennai, Tamil Nadu · IST", clinicOpen: "Clinic open", welcomeEyebrow: "YOUR HEALTH, IN GOOD COMPANY",
    welcomeTitle: "Good care starts here", welcomeCopy: "Find your specialist and make time for what matters.",
    meetCareTeam: "Meet your care team", heroLabel: "Clinic appointment booking", heroKicker: "A LITTLE TIME FOR YOU",
    heroTitle: "Feeling better<br>is a good plan.", heroCopy: "Appointments with thoughtful people, at a time that works for you.",
    bookVisit: "Book a visit", heroImage: "A doctor ready to welcome a patient", heroNote: "Here for all<br>of your tomorrows.",
    clinicOverview: "Clinic overview", upcomingVisits: "UPCOMING VISITS", onCalendar: "On your calendar",
    specialists: "SPECIALISTS", readyToSeeYou: "Ready to see you", nextStep: "YOUR NEXT STEP",
    healthierDay: "A healthier day starts here", bookAppointment: "Book an appointment", yourSchedule: "YOUR SCHEDULE",
    filterAppointments: "Filter appointments", refreshAppointments: "Refresh", all: "All", upcoming: "Upcoming", past: "Past", bookingEyebrow: "LET'S GET YOU SORTED",
    bookingCopy: "Choose a specialist and a time that suits you.", yourName: "Your name", namePlaceholder: "e.g. Kavitha Raman",
    contactLabel: "Email or mobile number", contactPlaceholder: "Email or 10-digit Indian mobile",
    chooseSpecialist: "Choose a specialist", selectDoctor: "Select a doctor", date: "Date", time: "Time",
    selectTime: "Select time", visitReason: "What would you like help with?", optional: "Optional",
    reasonPlaceholder: "A short note for your doctor", confirmAppointment: "Confirm appointment",
    confirmationNote: "You're almost done! Please review your appointment details before confirming.",
    privacyNote: "Appointment details are stored in the clinic database.", peopleWhoListen: "PEOPLE WHO LISTEN",
    teamCaption: "Good humans. Good medicine.", footerNote: "Appointments are managed by the clinic",
    feeNotSet: "Fee to be confirmed", hoursNotSet: "Hours not set",
    starterRosterNotice: "Sample doctor details and times are selectable for preview only. Connect to the clinic service to check live availability and book.",
    sampleTimesNotice: "These are sample times only. Appointments cannot be confirmed until the clinic service is connected.",
    bookingServiceRequired: "Connect to the clinic service to confirm an appointment. Your sample selection has not been booked.",
    appointmentsUnavailable: "Couldn't load appointments. Open the portal through the clinic service and try again.",
    emptyUpcomingTitle: "Nothing on the calendar yet", emptyUpcomingCopy: "Your next visit can be the first step toward feeling better.",
    emptyPastTitle: "No past appointments", emptyPastCopy: "Completed visits will show up here.", findTime: "Find a time that works →",
    clinicSpecialist: "Clinic specialist", clinicVisit: "Clinic visit", cancel: "Cancel",
    statusBooked: "Booked", statusCompleted: "Completed", statusCancelled: "Cancelled", statusNoShow: "No-show",
    confirmCancel: name => `Cancel the appointment for ${name}?`, cancelSuccess: "Appointment cancelled.",
    apiError: "Couldn't connect to the clinic service. Please try again.",
    appointmentConfirmed: "Appointment confirmed.",
    completeFields: "Please complete each required field.", chooseFuture: "Choose a future date and time.",
    invalidContact: "Enter a valid email address or Indian mobile number.", slotTaken: "That time is already booked with this specialist. Choose another slot.",
    bookedMessage: (name, date, time) => `You're booked with ${name} on ${date} at ${time}.`
  }
};

const form = document.querySelector("#booking-form");
const doctorSelect = document.querySelector("#doctor-select");
const dateInput = document.querySelector("#visit-date");
const timeSelect = document.querySelector("#visit-time");
const list = document.querySelector("#appointment-list");
const message = document.querySelector("#form-message");
const toast = document.querySelector("#toast");
let activeFilter = "all";
let toastTimer;

function t(key, ...values) {
  const value = translations.en[key] ?? key;
  return typeof value === "function" ? value(...values) : value;
}

function applyLanguage() {
  document.documentElement.lang = "en-IN";
  document.querySelectorAll("[data-i18n]").forEach(element => {
    const value = t(element.dataset.i18n);
    if (element.dataset.i18n === "heroTitle" || element.dataset.i18n === "heroNote") {
      element.innerHTML = value;
    } else {
      element.textContent = value;
    }
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach(element => {
    element.placeholder = t(element.dataset.i18nPlaceholder);
  });
  document.querySelectorAll("[data-i18n-aria]").forEach(element => {
    element.setAttribute("aria-label", t(element.dataset.i18nAria));
  });
  document.querySelector("#today-label").textContent = new Date().toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata", weekday: "short", month: "short", day: "numeric"
  });
}

function locale() {
  return "en-IN";
}

function localDateString(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function indiaDate(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day, 6, 30));
}

function indiaTimeString(date = new Date()) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  }).format(date);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

async function apiRequest(path, options = {}) {
  if (standaloneDemo) return demoApiRequest(path, options);

  const response = await fetch(path, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers }
  });
  if (!response.ok) {
    let detail = "";
    try {
      const body = await response.json();
      detail = body.message || body.detail || "";
    } catch {
      // The response may not contain JSON.
    }
    const error = new Error(detail || t("apiError"));
    error.status = response.status;
    throw error;
  }
  return response.status === 204 ? null : response.json();
}

function getDemoAppointments() {
  const saved = window.localStorage.getItem(demoAppointmentsKey);
  return saved ? JSON.parse(saved) : [];
}

function saveDemoAppointments(value) {
  window.localStorage.setItem(demoAppointmentsKey, JSON.stringify(value));
}

async function demoApiRequest(path, options = {}) {
  const method = options.method || "GET";
  if (path === "/doctors" && method === "GET") {
    return starterDoctors.map((doctor, index) => ({ ...doctor, id: index + 1 }));
  }
  if (path === "/appointments" && method === "GET") {
    return getDemoAppointments();
  }
  const slotsMatch = path.match(/^\/doctors\/(\d+)\/slots\?date=(\d{4}-\d{2}-\d{2})$/);
  if (slotsMatch && method === "GET") {
    const doctor = doctors.find(item => item.id === Number(slotsMatch[1]));
    if (!doctor) throw new Error("That specialist isn't available in the demo.");
    const date = slotsMatch[2];
    const booked = getDemoAppointments()
      .filter(item => item.doctorId === doctor.id && item.date === date && item.status === "booked")
      .map(item => item.time);
    return sampleSlotsFor(doctor, date).filter(slot => !booked.includes(slot));
  }
  if (path === "/appointments" && method === "POST") {
    const details = JSON.parse(options.body);
    const doctor = doctors.find(item => item.id === Number(details.doctorId));
    if (!doctor) throw new Error("Choose a specialist from the demo list.");
    const existing = getDemoAppointments();
    const availableSlots = sampleSlotsFor(doctor, details.date);
    if (!availableSlots.includes(`${details.time}:00`) || existing.some(item =>
      item.status === "booked" && item.doctorId === doctor.id
        && item.date === details.date && item.time === `${details.time}:00`
    )) {
      throw new Error(t("slotTaken"));
    }
    const appointment = {
      id: existing.reduce((maximum, item) => Math.max(maximum, Number(item.id) || 0), 0) + 1,
      patientName: details.patientName,
      doctorId: doctor.id,
      doctorName: doctor.name,
      specialty: doctor.specialty,
      date: details.date,
      time: `${details.time}:00`,
      reason: details.reason,
      status: "booked"
    };
    existing.push(appointment);
    saveDemoAppointments(existing);
    return appointment;
  }
  const cancelMatch = path.match(/^\/appointments\/(\d+)$/);
  if (cancelMatch && method === "DELETE") {
    const existing = getDemoAppointments();
    const appointment = existing.find(item => item.id === Number(cancelMatch[1]));
    if (!appointment) throw new Error("That demo appointment could not be found.");
    appointment.status = "cancelled";
    saveDemoAppointments(existing);
    return null;
  }
  throw new Error("This action isn't available in standalone demo mode.");
}

function isUpcoming(appointment) {
  return appointment.status === "booked"
    && `${appointment.date}T${appointment.time.slice(0, 5)}` >= `${localDateString()}T${indiaTimeString()}`;
}

function matchesActiveFilter(appointment) {
  if (activeFilter === "all") return true;
  return isUpcoming(appointment) === (activeFilter === "upcoming");
}

function formatLongDate(dateString) {
  return indiaDate(dateString).toLocaleDateString(locale(), {
    timeZone: "Asia/Kolkata", weekday: "long", month: "long", day: "numeric", year: "numeric"
  });
}

function formatTime(timeString) {
  const [hours, minutes] = timeString.split(":").map(Number);
  return new Date(Date.UTC(2000, 0, 1, hours, minutes)).toLocaleTimeString(locale(), {
    timeZone: "UTC", hour: "numeric", minute: "2-digit"
  });
}

function doctorById(id) {
  return doctors.find(doctor => String(doctor.id) === String(id));
}

function starterDoctorByValue(value) {
  return starterDoctors.find(doctor => `sample:${doctor.key}` === value);
}

function sampleSlotsFor(doctor, date) {
  const weekdays = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
  const weekday = weekdays[indiaDate(date).getUTCDay()];
  const today = localDateString();
  const now = indiaTimeString();
  const slots = [];

  doctor.workingHours.filter(period => period.day === weekday).forEach(period => {
    const [openHour, openMinute] = period.opensAt.split(":").map(Number);
    const [closeHour, closeMinute] = period.closesAt.split(":").map(Number);
    const opensAt = openHour * 60 + openMinute;
    const closesAt = closeHour * 60 + closeMinute;

    for (let minutes = opensAt; minutes + 30 <= closesAt; minutes += 30) {
      const time = `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
      if (date > today || (date === today && time > now)) slots.push(`${time}:00`);
    }
  });

  return slots;
}

function doctorDisplayName(doctor) {
  return /^Dr\.\s/i.test(doctor.name) ? doctor.name : `Dr. ${doctor.name}`;
}

function doctorInitials(name) {
  return name.replace(/^Dr\.\s*/i, "").split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase();
}

function doctorScheduleText(doctor) {
  if (!doctor.workingHours.length) return t("hoursNotSet");
  const dayNames = { MONDAY: "Mon", TUESDAY: "Tue", WEDNESDAY: "Wed", THURSDAY: "Thu", FRIDAY: "Fri", SATURDAY: "Sat", SUNDAY: "Sun" };
  const days = [...new Set(doctor.workingHours.map(hours => dayNames[hours.day]))].join(", ");
  const times = [...new Set(doctor.workingHours.map(hours =>
    `${formatTime(hours.opensAt)}–${formatTime(hours.closesAt)}`
  ))].join(", ");
  return `${days} · ${times}`;
}

function doctorFeeText(doctor) {
  return doctor.consultationFee == null
    ? t("feeNotSet")
    : new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(doctor.consultationFee);
}

function appointmentStatusText(status) {
  const labels = {
    booked: "statusBooked",
    completed: "statusCompleted",
    cancelled: "statusCancelled",
    "no-show": "statusNoShow"
  };
  return t(labels[status] || status);
}

function renderDoctors() {
  const visibleDoctors = doctorsLoaded ? doctors : starterDoctors;
  doctorSelect.innerHTML = `<option value="">${escapeHtml(t("selectDoctor"))}</option>` + visibleDoctors.map(doctor =>
    doctor.id === null || doctor.id === undefined
      ? `<option value="sample:${escapeHtml(doctor.key)}">${escapeHtml(doctorDisplayName(doctor))} · ${escapeHtml(doctor.specialty)}</option>`
      : `<option value="${escapeHtml(doctor.id)}">${escapeHtml(doctorDisplayName(doctor))} · ${escapeHtml(doctor.specialty)}</option>`
  ).join("");

  const notice = doctorsLoaded ? "" : `<p class="doctor-directory-notice">${escapeHtml(t("starterRosterNotice"))}</p>`;
  document.querySelector("#doctor-list").innerHTML = notice + visibleDoctors.map(doctor => `
    <article class="doctor-card">
      <div class="doctor-photo" aria-label="${escapeHtml(doctorDisplayName(doctor))}">
        <span>${escapeHtml(doctorInitials(doctor.name))}</span>
        ${doctorImages[doctor.specialty] ? `<img src="${doctorImages[doctor.specialty]}" alt="" loading="lazy" onerror="this.remove()">` : ""}
      </div>
      <div class="doctor-copy">
        <h3>${escapeHtml(doctorDisplayName(doctor))}</h3>
        <p>${escapeHtml(doctor.specialty)}</p>
        <p class="doctor-details">${escapeHtml(doctorFeeText(doctor))}<br>${escapeHtml(doctorScheduleText(doctor))}</p>
        ${doctor.id === null || doctor.id === undefined ? "" : `<button class="doctor-book" type="button" data-doctor="${doctor.id}"><span data-i18n="bookVisit">${escapeHtml(t("bookVisit"))}</span><span aria-hidden="true">→</span></button>`}
      </div>
    </article>
  `).join("");
}

function renderAppointments() {
  const filtered = appointments
    .filter(matchesActiveFilter)
    .sort((first, second) => `${first.date}T${first.time}`.localeCompare(`${second.date}T${second.time}`));

  if (!filtered.length) {
    const isPast = activeFilter === "past";
    list.innerHTML = `
      <div class="empty-state">
        <div class="empty-illustration" aria-hidden="true">${isPast ? "✓" : "+"}</div>
        <h3>${escapeHtml(appointmentLoadError ? t("appointmentsUnavailable") : t(isPast ? "emptyPastTitle" : "emptyUpcomingTitle"))}</h3>
        <p>${escapeHtml(appointmentLoadError ? appointmentLoadError : t(isPast ? "emptyPastCopy" : "emptyUpcomingCopy"))}</p>
        ${isPast || appointmentLoadError ? "" : `<a class="empty-cta" href="#book-visit">${escapeHtml(t("findTime"))}</a>`}
      </div>`;
  } else {
    list.innerHTML = filtered.map(appointment => {
      const doctor = doctorById(appointment.doctorId);
      const date = indiaDate(appointment.date);
      const doctorName = doctor ? doctorDisplayName(doctor) : appointment.doctorName || t("clinicSpecialist");
      const specialty = doctor?.specialty || appointment.specialty || t("clinicVisit");
      return `
        <article class="appointment-row">
          <div class="date-tile"><span>${date.toLocaleDateString(locale(), { timeZone: "Asia/Kolkata", month: "short" })}</span><span>${date.toLocaleDateString(locale(), { timeZone: "Asia/Kolkata", day: "numeric" })}</span></div>
          <div class="appointment-info">
            <strong>${escapeHtml(appointment.patientName)} <span aria-hidden="true">·</span> ${escapeHtml(doctorName)}</strong>
            <span>${escapeHtml(appointment.reason || specialty)} · ${formatLongDate(appointment.date)}</span>
            <span class="appointment-status status-${escapeHtml(appointment.status)}">${escapeHtml(appointmentStatusText(appointment.status))}</span>
          </div>
          <div class="appointment-meta">
            <time>${formatTime(appointment.time)}</time>
            ${appointment.status === "booked" && activeFilter !== "past" ? `<button class="cancel-button" type="button" data-cancel="${escapeHtml(appointment.id)}">${escapeHtml(t("cancel"))}</button>` : ""}
          </div>
        </article>`;
    }).join("");
  }

  updateStats();
}

function updateStats() {
  const upcoming = appointments.filter(isUpcoming).length;
  const next = appointments.filter(isUpcoming)
    .sort((first, second) => `${first.date}T${first.time}`.localeCompare(`${second.date}T${second.time}`))[0];
  document.querySelector("#upcoming-count").textContent = upcoming;
  document.querySelector("#doctor-count").textContent = doctors.length;
  document.querySelector("#next-visit-stat").textContent = next
    ? indiaDate(next.date).toLocaleDateString(locale(), { timeZone: "Asia/Kolkata", month: "short", day: "numeric" })
    : t("bookVisit");
}

function showToast(text) {
  toast.textContent = text;
  toast.classList.add("visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("visible"), 3200);
}

function setMessage(text, type = "") {
  message.textContent = text;
  message.className = `form-message${type ? ` ${type}` : ""}`;
}

dateInput.min = localDateString();
applyLanguage();
if (standaloneDemo) {
  document.querySelector("#standalone-notice").hidden = false;
  document.querySelector("#privacy-note").textContent =
    "Demo bookings are saved only in this browser and are not sent to the clinic.";
  document.querySelector("#footer-note").textContent = "Standalone demo · not connected to the clinic";
}
renderDoctors();
renderAppointments();

document.querySelectorAll(".segment").forEach(button => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    document.querySelectorAll(".segment").forEach(segment => {
      const selected = segment === button;
      segment.classList.toggle("active", selected);
      segment.setAttribute("aria-pressed", String(selected));
    });
    renderAppointments();
  });
});

document.querySelector("#refresh-appointments").addEventListener("click", loadAppointments);

document.querySelector("#doctor-list").addEventListener("click", event => {
  const button = event.target.closest("[data-doctor]");
  if (!button) return;
  doctorSelect.value = button.dataset.doctor;
  doctorSelect.dispatchEvent(new Event("change"));
  document.querySelector("#book-visit").scrollIntoView({ behavior: "smooth", block: "start" });
  doctorSelect.focus({ preventScroll: true });
});

list.addEventListener("click", async event => {
  const button = event.target.closest("[data-cancel]");
  if (!button) return;
  const appointment = appointments.find(item => String(item.id) === button.dataset.cancel);
  if (!appointment || !window.confirm(t("confirmCancel", appointment.patientName))) return;
  try {
    await apiRequest(`/appointments/${encodeURIComponent(button.dataset.cancel)}`, { method: "DELETE" });
    appointment.status = "cancelled";
    renderAppointments();
    showToast(t("cancelSuccess"));
  } catch (error) {
    showToast(error.message || t("apiError"));
  }
});

async function loadAvailableSlots() {
  const doctorValue = doctorSelect.value;
  const date = dateInput.value;
  setMessage("");
  timeSelect.innerHTML = `<option value="">${escapeHtml(t("selectTime"))}</option>`;
  timeSelect.disabled = !doctorValue || !date;
  if (!doctorValue || !date) return;

  if (!doctorsLoaded) {
    const doctor = starterDoctorByValue(doctorValue);
    if (!doctor) return;
    const slots = sampleSlotsFor(doctor, date);
    timeSelect.innerHTML += slots.map(slot =>
      `<option value="${escapeHtml(slot.slice(0, 5))}">${escapeHtml(formatTime(slot))}</option>`
    ).join("");
    timeSelect.disabled = slots.length === 0;
    setMessage(slots.length ? t("sampleTimesNotice") : "No sample times are available for this date.");
    return;
  }

  try {
    const slots = await apiRequest(`/doctors/${encodeURIComponent(doctorValue)}/slots?date=${encodeURIComponent(date)}`);
    if (doctorSelect.value !== doctorValue || dateInput.value !== date) return;
    timeSelect.innerHTML = `<option value="">${escapeHtml(t("selectTime"))}</option>` + slots.map(slot =>
      `<option value="${escapeHtml(slot.slice(0, 5))}">${escapeHtml(formatTime(slot))}</option>`
    ).join("");
  } catch (error) {
    if (doctorSelect.value === doctorValue && dateInput.value === date) {
      timeSelect.disabled = true;
      setMessage(error.message || t("apiError"));
    }
  }
}

doctorSelect.addEventListener("change", loadAvailableSlots);
dateInput.addEventListener("change", loadAvailableSlots);
timeSelect.disabled = true;

form.addEventListener("submit", async event => {
  event.preventDefault();
  setMessage("");
  if (!doctorsLoaded) {
    setMessage(t("bookingServiceRequired"));
    return;
  }

  const formData = new FormData(form);
  const doctorId = String(formData.get("doctor"));
  const doctor = doctorById(doctorId);
  const date = String(formData.get("date"));
  const time = String(formData.get("time"));
  const patientName = String(formData.get("patientName")).trim();
  const contact = String(formData.get("contact")).trim();
  const reason = String(formData.get("reason")).trim();

  if (!doctor || !patientName || !contact || !date || !time) {
    setMessage(t("completeFields"));
    return;
  }
  if (date < localDateString() || (date === localDateString() && time <= indiaTimeString())) {
    setMessage(t("chooseFuture"));
    return;
  }
  const normalizedContact = contact.replace(/[\s()-]/g, "");
  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact);
  const isIndianMobile = /^(?:\+?91)?[6-9]\d{9}$/.test(normalizedContact);
  if (!isEmail && !isIndianMobile) {
    setMessage(t("invalidContact"));
    return;
  }
  try {
    const appointment = await apiRequest("/appointments", {
      method: "POST",
      body: JSON.stringify({ patientName, contact, doctorId: Number(doctorId), date, time, reason })
    });
    appointments.push(appointment);
    activeFilter = "all";
    document.querySelectorAll(".segment").forEach(segment => {
      const selected = segment.dataset.filter === activeFilter;
      segment.classList.toggle("active", selected);
      segment.setAttribute("aria-pressed", String(selected));
    });
    renderAppointments();
    form.reset();
    dateInput.min = localDateString();
    timeSelect.innerHTML = `<option value="">${escapeHtml(t("selectTime"))}</option>`;
    timeSelect.disabled = true;
    setMessage(t("bookedMessage", doctorDisplayName(doctor), formatLongDate(date), formatTime(time)), "success");
    showToast(t("appointmentConfirmed"));
  } catch (error) {
    setMessage(error.message || t("apiError"));
  }
});

async function loadAppointments() {
  const button = document.querySelector("#refresh-appointments");
  button.disabled = true;
  try {
    appointments = await apiRequest("/appointments");
    appointmentLoadError = "";
    renderAppointments();
  } catch (error) {
    appointmentLoadError = error.message || t("apiError");
    renderAppointments();
  } finally {
    button.disabled = false;
  }
}

async function loadPortalData() {
  try {
    doctors = await apiRequest("/doctors");
    doctorsLoaded = true;
    renderDoctors();
  } catch (error) {
    setMessage(error.message || t("apiError"));
    showToast(t("apiError"));
  }
  await loadAppointments();
}

loadPortalData();