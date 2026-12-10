import { createBrowserRouter } from "react-router";
import { HomePage } from "@/pages/home-page";

// Route table mirrors FRONTEND_ARCHITECTURE_PLAN.md section 9: nothing beyond a foundation
// placeholder exists until the FE-0.3 sprints add real pages into this same table.
export const router = createBrowserRouter([
  {
    path: "/",
    element: <HomePage />,
  },
]);
