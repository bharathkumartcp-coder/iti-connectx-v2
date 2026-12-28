import re
from datetime import datetime

EMAIL_RE = re.compile(r"^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$")
PHONE_RE = re.compile(r"^[0-9+\-\s]{7,20}$")
ACADEMIC_YEAR_RE = re.compile(r"^\d{4}-\d{2}$")
CODE_RE = re.compile(r"^[A-Z0-9\-]{3,20}$")
USERNAME_RE = re.compile(r"^[a-zA-Z0-9_.\-]{3,50}$")

ALLOWED_ROLES = ("iti_admin", "district_officer", "super_admin")
ALLOWED_GENDERS = ("Male", "Female", "Other")
ALLOWED_CATEGORIES = ("SC", "ST")
ALLOWED_STATUSES = (
    "Active",
    "Pending Verification",
    "Approved",
    "Disbursed",
    "Completed",
    "Inactive",
)
STANDARD_COURSES = [
    "Electrician",
    "Fitter",
    "Welder",
    "COPA",
    "Mechanic Motor Vehicle",
    "Electronics Mechanic",
    "Draughtsman Civil",
    "Plumber",
]


def _clean(value):
    if value is None:
        return None
    if isinstance(value, str):
        stripped = value.strip()
        return stripped if stripped != "" else None
    return value


def validate_beneficiary(data: dict, is_update: bool = False):
    """Validate beneficiary payload and return (cleaned_data, errors_dict)."""
    errors = {}
    cleaned = {}

    if not isinstance(data, dict):
        return {}, {"body": "Request payload must be a JSON object."}

    student_id = _clean(data.get("student_id"))
    if not is_update or "student_id" in data:
        if not student_id:
            errors["student_id"] = "Student ID is required."
        elif len(student_id) > 30:
            errors["student_id"] = "Student ID must be 30 characters or fewer."
        else:
            cleaned["student_id"] = student_id.upper()

    name = _clean(data.get("name"))
    if not is_update or "name" in data:
        if not name:
            errors["name"] = "Student full name is required."
        elif len(name) < 2 or len(name) > 120:
            errors["name"] = "Name must be between 2 and 120 characters."
        else:
            cleaned["name"] = name

    if not is_update or "iti_id" in data:
        raw_iti = data.get("iti_id")
        try:
            iti_id = int(raw_iti)
            if iti_id <= 0:
                raise ValueError()
            cleaned["iti_id"] = iti_id
        except (TypeError, ValueError):
            errors["iti_id"] = "Please select a valid ITI."

    admission_number = _clean(data.get("admission_number"))
    if not is_update or "admission_number" in data:
        if not admission_number:
            errors["admission_number"] = "Admission number is required."
        elif len(admission_number) > 40:
            errors["admission_number"] = "Admission number must be 40 characters or fewer."
        else:
            cleaned["admission_number"] = admission_number.upper()

    gender = _clean(data.get("gender"))
    if not is_update or "gender" in data:
        if gender not in ALLOWED_GENDERS:
            errors["gender"] = f"Gender must be one of: {', '.join(ALLOWED_GENDERS)}."
        else:
            cleaned["gender"] = gender

    category = _clean(data.get("category"))
    if not is_update or "category" in data:
        if category not in ALLOWED_CATEGORIES:
            errors["category"] = "Category must be either SC or ST."
        else:
            cleaned["category"] = category

    course = _clean(data.get("course"))
    if not is_update or "course" in data:
        if not course:
            errors["course"] = "Course / Trade is required."
        elif len(course) > 100:
            errors["course"] = "Course name must be 100 characters or fewer."
        else:
            cleaned["course"] = course

    academic_year = _clean(data.get("academic_year"))
    if not is_update or "academic_year" in data:
        if not academic_year or not ACADEMIC_YEAR_RE.match(academic_year):
            errors["academic_year"] = "Academic year must follow YYYY-YY format (e.g., 2025-26)."
        else:
            cleaned["academic_year"] = academic_year

    status = _clean(data.get("beneficiary_status"))
    if not is_update or "beneficiary_status" in data:
        if not status:
            status = "Pending Verification"
        if status not in ALLOWED_STATUSES:
            errors["beneficiary_status"] = f"Status must be one of: {', '.join(ALLOWED_STATUSES)}."
        else:
            cleaned["beneficiary_status"] = status

    if "date_of_birth" in data:
        dob = _clean(data.get("date_of_birth"))
        if dob is None:
            cleaned["date_of_birth"] = None
        else:
            try:
                parsed = datetime.strptime(dob, "%Y-%m-%d").date()
                if parsed.year < 1970 or parsed > datetime.today().date():
                    errors["date_of_birth"] = "Please enter a valid date of birth."
                else:
                    cleaned["date_of_birth"] = parsed.isoformat()
            except ValueError:
                errors["date_of_birth"] = "Date of birth must be in YYYY-MM-DD format."

    if "phone" in data:
        phone = _clean(data.get("phone"))
        if phone and not PHONE_RE.match(phone):
            errors["phone"] = "Enter a valid phone number."
        else:
            cleaned["phone"] = phone

    if "email" in data:
        email = _clean(data.get("email"))
        if email and not EMAIL_RE.match(email):
            errors["email"] = "Enter a valid email address."
        else:
            cleaned["email"] = email

    if "guardian_name" in data:
        guardian = _clean(data.get("guardian_name"))
        if guardian and len(guardian) > 120:
            errors["guardian_name"] = "Guardian name must be 120 characters or fewer."
        else:
            cleaned["guardian_name"] = guardian

    if "scheme_name" in data:
        scheme = _clean(data.get("scheme_name")) or "Post-Matric SC/ST Scholarship & Stipend"
        if len(scheme) > 120:
            errors["scheme_name"] = "Scheme name must be 120 characters or fewer."
        else:
            cleaned["scheme_name"] = scheme
    elif not is_update:
        cleaned["scheme_name"] = "Post-Matric SC/ST Scholarship & Stipend"

    if "scholarship_amount" in data:
        raw_amt = data.get("scholarship_amount")
        if raw_amt in (None, ""):
            cleaned["scholarship_amount"] = 12000.0
        else:
            try:
                amt = float(raw_amt)
                if amt < 0 or amt > 1000000:
                    raise ValueError()
                cleaned["scholarship_amount"] = round(amt, 2)
            except (TypeError, ValueError):
                errors["scholarship_amount"] = "Scholarship amount must be a valid non-negative number."
    elif not is_update:
        cleaned["scholarship_amount"] = 12000.0

    if "remarks" in data:
        remarks = _clean(data.get("remarks"))
        if remarks and len(remarks) > 1000:
            errors["remarks"] = "Remarks must be 1000 characters or fewer."
        else:
            cleaned["remarks"] = remarks

    return cleaned, errors


def validate_iti(data: dict, is_update: bool = False):
    """Validate ITI creation/update payload."""
    errors = {}
    cleaned = {}

    if not isinstance(data, dict):
        return {}, {"body": "Request payload must be a JSON object."}

    if not is_update or "code" in data:
        code = (_clean(data.get("code")) or "").upper()
        if not code or not CODE_RE.match(code):
            errors["code"] = "Code must be 3-20 uppercase letters, digits, or hyphens (e.g., ITI-NGL)."
        else:
            cleaned["code"] = code

    if not is_update or "name" in data:
        name = _clean(data.get("name"))
        if not name or len(name) < 3 or len(name) > 120:
            errors["name"] = "ITI full name must be between 3 and 120 characters."
        else:
            cleaned["name"] = name

    if not is_update or "short_name" in data:
        short_name = _clean(data.get("short_name"))
        if not short_name or len(short_name) < 2 or len(short_name) > 50:
            errors["short_name"] = "Short name / location must be between 2 and 50 characters."
        else:
            cleaned["short_name"] = short_name

    if "district" in data or not is_update:
        cleaned["district"] = _clean(data.get("district")) or "Kanyakumari"

    if "address" in data:
        cleaned["address"] = _clean(data.get("address"))

    if "contact_email" in data:
        email = _clean(data.get("contact_email"))
        if email and not EMAIL_RE.match(email):
            errors["contact_email"] = "Enter a valid contact email."
        else:
            cleaned["contact_email"] = email

    if "contact_phone" in data:
        phone = _clean(data.get("contact_phone"))
        if phone and not PHONE_RE.match(phone):
            errors["contact_phone"] = "Enter a valid contact phone number."
        else:
            cleaned["contact_phone"] = phone

    if "principal_name" in data:
        cleaned["principal_name"] = _clean(data.get("principal_name"))

    if "capacity" in data or not is_update:
        raw_cap = data.get("capacity", 150)
        try:
            cap = int(raw_cap)
            if cap < 1 or cap > 10000:
                raise ValueError()
            cleaned["capacity"] = cap
        except (TypeError, ValueError):
            errors["capacity"] = "Capacity must be a positive integer."

    if "is_active" in data:
        cleaned["is_active"] = 1 if bool(data.get("is_active")) else 0

    return cleaned, errors


def validate_user(data: dict, is_update: bool = False):
    """Validate user account creation/update payload."""
    errors = {}
    cleaned = {}

    if not isinstance(data, dict):
        return {}, {"body": "Request payload must be a JSON object."}

    if not is_update or "full_name" in data:
        full_name = _clean(data.get("full_name"))
        if not full_name or len(full_name) < 2 or len(full_name) > 120:
            errors["full_name"] = "Full name must be between 2 and 120 characters."
        else:
            cleaned["full_name"] = full_name

    if not is_update or "username" in data:
        username = _clean(data.get("username"))
        if not username or not USERNAME_RE.match(username):
            errors["username"] = "Username must be 3-50 characters (letters, digits, _, ., -)."
        else:
            cleaned["username"] = username.lower()

    if not is_update or "email" in data:
        email = _clean(data.get("email"))
        if not email or not EMAIL_RE.match(email):
            errors["email"] = "Enter a valid email address."
        else:
            cleaned["email"] = email.lower()

    if not is_update or "role" in data:
        role = _clean(data.get("role"))
        if role not in ALLOWED_ROLES:
            errors["role"] = f"Role must be one of: {', '.join(ALLOWED_ROLES)}."
        else:
            cleaned["role"] = role

    if not is_update:
        password = data.get("password") or ""
        if len(password) < 6:
            errors["password"] = "Password must be at least 6 characters long."
        else:
            cleaned["password"] = password
    elif data.get("password"):
        password = data.get("password")
        if len(password) < 6:
            errors["password"] = "Password must be at least 6 characters long."
        else:
            cleaned["password"] = password

    role_val = cleaned.get("role", data.get("role"))
    if role_val == "iti_admin":
        raw_iti = data.get("iti_id")
        if not is_update or "iti_id" in data or "role" in data:
            try:
                iti_id = int(raw_iti)
                if iti_id <= 0:
                    raise ValueError()
                cleaned["iti_id"] = iti_id
            except (TypeError, ValueError):
                errors["iti_id"] = "ITI Administrator must be assigned to a valid ITI."
    elif "role" in data or not is_update:
        cleaned["iti_id"] = None

    if "designation" in data:
        cleaned["designation"] = _clean(data.get("designation"))

    if "is_active" in data:
        cleaned["is_active"] = 1 if bool(data.get("is_active")) else 0

    return cleaned, errors
