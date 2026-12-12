import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router";
import { LogIn, Send, Store, UserRound } from "lucide-react";
import api from "../helpers/api";
import { showNotification } from "../helpers/notification";
import Button from "../components/Button";

// Versi demo untuk portofolio (diatur lewat env, akun demo memang dibagikan ke pengunjung)
const isDemoMode = import.meta.env.VITE_DEMO_MODE === "true";
const demoBotUrl = import.meta.env.VITE_DEMO_BOT_URL;
const demoAccounts = [
    { role: "Admin", description: "Semua halaman", email: "admin@demo.com", password: "admin12345" },
    { role: "Owner", description: "Pemilik warung", email: "ibu@demo.com", password: "ibu123456" }
];

export default function Login() {
    const [form, setForm] = useState({ email: "", password: "" });
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    // Pesan kalau sebelumnya dikeluarkan karena sesi habis
    useEffect(() => {
        if (sessionStorage.getItem("sessionExpired")) {
            sessionStorage.removeItem("sessionExpired");
            showNotification("Sesi habis, silakan masuk lagi");
        }
    }, []);

    function handleForm(value, fieldName) {
        setForm((oldValue) => {
            return {
                ...oldValue,
                [fieldName]: value
            };
        });
    }

    // Mengisi form dengan akun demo yang dipilih
    function handleDemoAccount(account) {
        setForm({ email: account.email, password: account.password });
    }

    async function handleSubmit(e) {
        e.preventDefault();

        try {
            setLoading(true);
            const { data } = await api.post("/users/login", form);

            localStorage.setItem("token", data.access_token);
            localStorage.setItem("user", JSON.stringify(data.user));

            showNotification(`Selamat datang, ${data.user.name}!`, "success");
            navigate("/dashboard");
        } catch (err) {
            if (err.response?.status === 401) {
                showNotification("Email atau password salah");
            } else if (err.response?.status === 429) {
                showNotification("Terlalu banyak percobaan, coba lagi 15 menit lagi");
            } else {
                showNotification("Tidak bisa terhubung ke server");
            }
        } finally {
            setLoading(false);
        }
    }

    // Sudah login -> langsung ke dashboard
    if (localStorage.getItem("token")) {
        return <Navigate to="/dashboard" replace />;
    }

    return (
        <>
            <main className="grid min-h-dvh place-items-center px-4 py-10">
                <div className="w-full max-w-sm">
                    <div className="mb-8 text-center">
                        <div className="mx-auto mb-4 grid size-16 place-items-center rounded-2xl bg-daun-600 text-white shadow-lg shadow-daun-900/20 dark:bg-daun-500">
                            <Store className="size-8" aria-hidden="true" />
                        </div>
                        <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-50">Catatan Kedai</h1>
                        <p className="mt-1 text-stone-500 dark:text-stone-400">Catat modal dan untung warung dengan mudah</p>
                    </div>

                    <form onSubmit={handleSubmit} className="card space-y-4 p-6">
                        <div>
                            <label htmlFor="email" className="label">Email</label>
                            <input
                                id="email"
                                type="email"
                                className="input"
                                placeholder="nama@email.com"
                                autoComplete="email"
                                value={form.email}
                                onChange={(e) => handleForm(e.target.value, "email")}
                                required
                            />
                        </div>
                        <div>
                            <label htmlFor="password" className="label">Password</label>
                            <input
                                id="password"
                                type="password"
                                className="input"
                                placeholder="••••••••"
                                autoComplete="current-password"
                                value={form.password}
                                onChange={(e) => handleForm(e.target.value, "password")}
                                required
                            />
                        </div>
                        <Button buttonName="Masuk" icon={LogIn} loading={loading} className="w-full" />
                    </form>

                    {/* Akun demo (hanya di versi demo) */}
                    {isDemoMode && (
                        <section className="mt-4 rounded-2xl border border-kunyit-200 bg-kunyit-50 p-4 dark:border-kunyit-600/40 dark:bg-kunyit-600/10">
                            <h2 className="font-semibold text-stone-900 dark:text-stone-50">Coba versi demo</h2>
                            <p className="mt-0.5 text-sm text-stone-600 dark:text-stone-300">Pilih akun, lalu tekan Masuk. Data contoh direset setiap malam.</p>

                            <div className="mt-3 grid grid-cols-2 gap-2">
                                {demoAccounts.map((account) => (
                                    <button
                                        key={account.role}
                                        type="button"
                                        onClick={() => handleDemoAccount(account)}
                                        className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left transition ${form.email === account.email ? "border-daun-600 bg-white ring-2 ring-daun-600/20 dark:bg-stone-900" : "border-stone-200 bg-white hover:border-daun-500 dark:border-stone-700 dark:bg-stone-900"}`}
                                    >
                                        <UserRound className="size-5 shrink-0 text-daun-600 dark:text-daun-400" aria-hidden="true" />
                                        <span className="min-w-0">
                                            <span className="block text-sm font-semibold text-stone-900 dark:text-stone-50">{account.role}</span>
                                            <span className="block truncate text-xs text-stone-500 dark:text-stone-400">{account.description}</span>
                                        </span>
                                    </button>
                                ))}
                            </div>

                            {demoBotUrl && (
                                <a
                                    href={demoBotUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-[#229ED9] px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1c8cc2]"
                                >
                                    <Send className="size-4" aria-hidden="true" />
                                    Coba bot Telegram demo
                                </a>
                            )}
                        </section>
                    )}
                </div>
            </main>
        </>
    );
}
