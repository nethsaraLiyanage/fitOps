import { Activity, BarChart3, CalendarCheck, Dumbbell, LayoutDashboard, Package, Settings, Users } from "lucide-react";

/** The app's pages, shared by the sidebar and the header search. */
export const navItems = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "Members", url: "/members", icon: Users },
  { title: "Equipment", url: "/equipment", icon: Dumbbell },
  { title: "Inventory", url: "/inventory", icon: Package },
  { title: "Attendance", url: "/attendance", icon: CalendarCheck },
  { title: "Classes", url: "/classes", icon: Activity },
  { title: "Reports", url: "/reports", icon: BarChart3 },
  { title: "Settings", url: "/settings", icon: Settings },
];
