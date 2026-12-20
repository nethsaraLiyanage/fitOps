import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { GymTimeZoneGate } from "@/components/auth/GymTimeZoneGate";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import Login from "./pages/Login.tsx";
import Index from "./pages/Index.tsx";
import Members from "./pages/Members.tsx";
import Equipment from "./pages/Equipment.tsx";
import Inventory from "./pages/Inventory.tsx";
import Attendance from "./pages/Attendance.tsx";
import Reports from "./pages/Reports.tsx";
import Classes from "./pages/Classes.tsx";
import Settings from "./pages/Settings.tsx";
import NotFound from "./pages/NotFound.tsx";

const queryClient = new QueryClient();

/** Also read by the inline script in index.html, which applies the theme before the first paint. */
const THEME_STORAGE_KEY = "fitops.theme";

const App = () => (
  // Dark is the brand default; Light and System are a choice in the account menu, remembered per browser.
  <ThemeProvider attribute="class" defaultTheme="dark" enableSystem storageKey={THEME_STORAGE_KEY} disableTransitionOnChange>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route
                path="*"
                element={
                  <RequireAuth>
                    <GymTimeZoneGate>
                      <ErrorBoundary>
                        <Routes>
                          <Route element={<DashboardLayout />}>
                            <Route path="/" element={<Index />} />
                            <Route path="/members" element={<Members />} />
                            <Route path="/equipment" element={<Equipment />} />
                            <Route path="/inventory" element={<Inventory />} />
                            <Route path="/attendance" element={<Attendance />} />
                            <Route path="/classes" element={<Classes />} />
                            <Route path="/reports" element={<Reports />} />
                            <Route path="/settings" element={<Settings />} />
                            <Route path="*" element={<NotFound />} />
                          </Route>
                        </Routes>
                      </ErrorBoundary>
                    </GymTimeZoneGate>
                  </RequireAuth>
                }
              />
            </Routes>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </ThemeProvider>
);

export default App;
