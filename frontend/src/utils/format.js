export function formatCurrency(amount) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function getInitials(name = "") {
  const parts = name
    .replace(/^(Dr\.|Mr\.|Mrs\.|Ms\.)\s+/i, "")
    .trim()
    .split(/\s+/);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function getStatusBadgeClass(status) {
  switch (status) {
    case "Active":
      return "badge badge-active";
    case "Approved":
      return "badge badge-approved";
    case "Disbursed":
      return "badge badge-disbursed";
    case "Completed":
      return "badge badge-completed";
    case "Pending Verification":
      return "badge badge-pending";
    case "Inactive":
      return "badge badge-inactive";
    default:
      return "badge badge-active";
  }
}

export function getRoleShortLabel(role) {
  switch (role) {
    case "super_admin":
      return "Super Admin";
    case "district_officer":
      return "District Officer";
    case "iti_admin":
      return "ITI Admin";
    default:
      return role;
  }
}
