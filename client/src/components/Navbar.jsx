import { useContext } from "react";
import { Link, NavLink, useNavigate } from "react-router";
import { ChartColumn, House, LogOut, MessagesSquare, Moon, Plus, ReceiptText, Store, Sun, UserPlus } from "lucide-react";
import { themeContext } from "../contexts/initialContext";
import { showNotification } from "../helpers/notification";

const mainLinks = [
    { to: "/dashboard", label: "Beranda", icon: House },
    { to: "/transactions", label: "Transaksi", icon: ReceiptText },
    { to: "/reports", label: "Laporan", icon: ChartColumn }
];

const adminLinks = [
    { to: "/message-logs", label: "Log Chat", icon: MessagesSquare },
    { to: "/add-user", label: "Tambah User", icon: UserPlus }
];

export default function Navbar() {
    const navigate = useNavigate();
    const { currentTheme, setCurrentTheme } = useContext(themeContext);
    const user = JSON.parse(localStorage.getItem("user") || "null");
    const isAdmin = user?.role === "Admin";

    // Keluar dari akun
    function handleLogout() {
        localStorage.clear();
        localStorage.setItem("theme", currentTheme);
        showNotification("Sampai jumpa lagi! 👋", "success");
        navigate("/login");
    }

    // Ganti tema terang / gelap
    function handleTheme() {
        setCurrentTheme(currentTheme === "dark" ? "light" : "dark");
    }

    const topLinkClass = ({ isActive }) =>
        `flex items-center gap-2 whitespace-nowrap rounded-xl px-2 py-2 text-sm font-semibold transition lg:px-3.5 ${isActive
            ? "bg-daun-50 text-daun-700 dark:bg-daun-950 dark:text-daun-300"
            : "text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"}`;

    const bottomLinkClass = ({ isActive }) =>
        `flex flex-1 flex-col items-center gap-1 py-2 text-xs font-semibold transition ${isActive
            ? "text-daun-700 dark:text-daun-300"
            : "text-stone-500 dark:text-stone-400"}`;

    return (
        <>
            {/* Header atas (HP + desktop) */}
            <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-krem/90 backdrop-blur dark:border-stone-800 dark:bg-stone-950/90">
                <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
                    <Link to="/dashboard" className="flex shrink-0 items-center gap-2.5">
                        <span className="grid size-9 place-items-center rounded-xl bg-daun-600 text-white shadow-sm">
                            <Store className="size-5" aria-hidden="true" />
                        </span>
                        <span className="text-lg font-extrabold tracking-tight text-stone-900 dark:text-stone-50">
                            Catatan <span className="text-daun-600 dark:text-daun-400">Kedai</span>
                        </span>
                    </Link>

                    {/* Menu desktop (ikon hanya di layar lebar, supaya 5 menu Admin muat satu baris di tablet) */}
                    <nav className="ml-3 hidden items-center gap-1 md:flex lg:ml-6" aria-label="Menu utama">
                        {[...mainLinks, ...(isAdmin ? adminLinks : [])].map((link) => (
                            <NavLink key={link.to} to={link.to} className={topLinkClass}>
                                <link.icon className="hidden size-4 xl:block" aria-hidden="true" />
                                {link.label}
                            </NavLink>
                        ))}
                    </nav>

                    <div className="ml-auto flex items-center gap-1">
                        {/* Menu Admin di HP */}
                        {isAdmin && adminLinks.map((link) => (
                            <NavLink
                                key={link.to}
                                to={link.to}
                                aria-label={link.label}
                                className={({ isActive }) => `grid size-10 place-items-center rounded-xl transition md:hidden ${isActive ? "bg-daun-50 text-daun-700 dark:bg-daun-950 dark:text-daun-300" : "text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"}`}
                            >
                                <link.icon className="size-5" aria-hidden="true" />
                            </NavLink>
                        ))}

                        <span className="mr-2 hidden max-w-52 truncate text-sm font-medium text-stone-500 lg:block dark:text-stone-400">
                            Halo, <span className="font-semibold text-stone-800 dark:text-stone-100">{user?.name || "-"}</span>
                        </span>

                        <button
                            type="button"
                            onClick={handleTheme}
                            aria-label={currentTheme === "dark" ? "Pakai mode terang" : "Pakai mode gelap"}
                            className="hidden size-10 place-items-center rounded-xl md:grid text-stone-600 transition hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
                        >
                            {currentTheme === "dark" ? <Sun className="size-5" aria-hidden="true" /> : <Moon className="size-5" aria-hidden="true" />}
                        </button>

                        <button
                            type="button"
                            onClick={handleLogout}
                            aria-label="Keluar"
                            className="grid size-10 place-items-center rounded-xl text-stone-600 transition hover:bg-red-50 hover:text-red-600 dark:text-stone-300 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                        >
                            <LogOut className="size-5" aria-hidden="true" />
                        </button>
                    </div>
                </div>
            </header>

            {/* Navigasi bawah (khusus HP) */}
            <nav
                className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden dark:border-stone-800 dark:bg-stone-900/95"
                aria-label="Menu bawah"
            >
                <div className="mx-auto flex max-w-md items-end px-2">
                    <NavLink to={mainLinks[0].to} className={bottomLinkClass}>
                        <House className="size-6" aria-hidden="true" />
                        {mainLinks[0].label}
                    </NavLink>
                    <NavLink to={mainLinks[1].to} end className={bottomLinkClass}>
                        <ReceiptText className="size-6" aria-hidden="true" />
                        {mainLinks[1].label}
                    </NavLink>

                    {/* Tombol tambah di tengah */}
                    <div className="flex flex-1 justify-center">
                        <Link
                            to="/transactions/add"
                            aria-label="Tambah catatan"
                            className="-mt-6 grid size-14 place-items-center rounded-2xl bg-daun-600 text-white shadow-lg shadow-daun-900/30 ring-4 ring-krem transition active:scale-95 dark:bg-daun-500 dark:ring-stone-950"
                        >
                            <Plus className="size-7" aria-hidden="true" />
                        </Link>
                    </div>

                    <NavLink to={mainLinks[2].to} className={bottomLinkClass}>
                        <ChartColumn className="size-6" aria-hidden="true" />
                        {mainLinks[2].label}
                    </NavLink>
                    <button type="button" onClick={handleTheme} className={bottomLinkClass({ isActive: false })}>
                        {currentTheme === "dark" ? <Sun className="size-6" aria-hidden="true" /> : <Moon className="size-6" aria-hidden="true" />}
                        {currentTheme === "dark" ? "Terang" : "Gelap"}
                    </button>
                </div>
            </nav>
        </>
    );
}
