import { Navigate, Outlet } from "react-router";
import Navbar from "../components/Navbar";

export default function BaseLayout() {
    // Belum login -> ke halaman login
    if (!localStorage.getItem("token")) {
        return <Navigate to="/login" replace />;
    }

    return (
        <>
            <Navbar />
            <main className="mx-auto w-full max-w-5xl px-4 pb-28 pt-5 md:px-6 md:pb-12 md:pt-8">
                <Outlet />
            </main>
        </>
    );
}
