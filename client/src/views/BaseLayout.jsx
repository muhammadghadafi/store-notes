import { Navigate, Outlet } from "react-router";
import { Info } from "lucide-react";
import Navbar from "../components/Navbar";

const isDemoMode = import.meta.env.VITE_DEMO_MODE === "true";

export default function BaseLayout() {
    // Belum login -> ke halaman login
    if (!localStorage.getItem("token")) {
        return <Navigate to="/login" replace />;
    }

    return (
        <>
            {/* Penanda versi demo */}
            {isDemoMode && (
                <div className="flex items-center justify-center gap-2 bg-kunyit-100 px-4 py-1.5 text-center text-xs font-medium text-kunyit-600 dark:bg-kunyit-600/15 dark:text-kunyit-300">
                    <Info className="size-3.5 shrink-0" aria-hidden="true" />
                    Versi demo · data contoh direset setiap malam
                </div>
            )}
            <Navbar />
            <main className="mx-auto w-full max-w-5xl px-4 pb-28 pt-5 md:px-6 md:pb-12 md:pt-8">
                <Outlet />
            </main>
        </>
    );
}
