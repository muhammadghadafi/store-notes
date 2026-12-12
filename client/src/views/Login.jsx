import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router";
import { LogIn, Store } from "lucide-react";
import api from "../helpers/api";
import { showNotification } from "../helpers/notification";
import Button from "../components/Button";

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
                </div>
            </main>
        </>
    );
}
