import {
  ChartNoAxesColumn,
  History,
  LayoutDashboard,
  Route as RouteIcon,
} from "lucide-react";
import { paths } from "./paths";

export const navigation = [
  {
    key: "podaci",
    titleKey: "overview",
    to: paths.overview,
    icon: LayoutDashboard,
  },
  { key: "planer", titleKey: "planner", to: paths.planner, icon: RouteIcon },
  { key: "povijest", titleKey: "history", to: paths.history, icon: History },
  {
    key: "analitika",
    titleKey: "analytics",
    to: paths.analytics,
    icon: ChartNoAxesColumn,
  },
];
