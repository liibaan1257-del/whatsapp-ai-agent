import { BarChart3, BookOpen, HandCoins, Megaphone, UsersRound, Calculator, CalendarCheck, LayoutDashboard, MessagesSquare, NotebookPen, Package, Settings, ShieldCheck, ShoppingBag, Store } from "lucide-react";

export const NAV = [
  { href: "/dashboard", key: "overview", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/knowledge", key: "knowledge", icon: BookOpen, exact: false },
  { href: "/dashboard/chat-test", key: "chatTester", icon: MessagesSquare, exact: false },
  { href: "/dashboard/bookings", key: "bookings", icon: CalendarCheck, exact: false },
  { href: "/dashboard/orders", key: "orders", icon: ShoppingBag, exact: false },
  { href: "/dashboard/cashier", key: "cashier", icon: Calculator, exact: false },
  { href: "/dashboard/stock", key: "stock", icon: Package, exact: false },
  { href: "/dashboard/reports", key: "reports", icon: BarChart3, exact: false },
  { href: "/dashboard/broadcast", key: "broadcast", icon: Megaphone, exact: false },
  { href: "/dashboard/team", key: "team", icon: UsersRound, exact: false },
  { href: "/dashboard/debts", key: "debts", icon: NotebookPen, exact: false },
  { href: "/dashboard/ayuuto", key: "ayuuto", icon: HandCoins, exact: false },
  { href: "/dashboard/shop", key: "shop", icon: Store, exact: false },
  { href: "/dashboard/settings", key: "settings", icon: Settings, exact: false },
  // Shown only to the operator (the page itself checks again on the server).
  { href: "/dashboard/admin", key: "admin", icon: ShieldCheck, exact: false, adminOnly: true },
] as const;
