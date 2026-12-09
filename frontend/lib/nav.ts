import type { Role } from "@/lib/types/auth";

export type NavigationItem = {
  label: string;
  href: string;
};

export const NAV_ITEMS: Record<Role, NavigationItem[]> = {
  CUSTOMER: [
    { label: "Find a doctor", href: "/doctors" },
    { label: "My appointments", href: "/patient/appointments" },
    { label: "Profile", href: "/patient/profile" },
  ],
  DOCTOR: [{ label: "My sessions", href: "/doctor/sessions" }],
  MANAGER: [
    { label: "Dashboard", href: "/manager" },
    { label: "Reception", href: "/manager/reception" },
    { label: "Walk-in", href: "/manager/walk-in" },
    { label: "Sessions", href: "/manager/sessions" },
    { label: "Doctors", href: "/manager/doctors" },
    { label: "Specialisations", href: "/manager/specialisations" },
    { label: "Rooms", href: "/manager/rooms" },
    { label: "Notices", href: "/manager/notices" },
    { label: "Feedback", href: "/manager/feedback" },
    { label: "Reports", href: "/manager/reports" },
  ],
  ADMIN: [
    { label: "Dashboard", href: "/admin" },
    { label: "Users", href: "/admin/users" },
    { label: "Audit log", href: "/admin/audit-logs" },
  ],
};

/** Returns the navigation items for the signed-in role. */
export function getNavigationItems(role: Role): readonly NavigationItem[] {
  return NAV_ITEMS[role];
}
