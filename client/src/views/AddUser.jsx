import { useState } from "react";
import { UserPlus } from "lucide-react";
import api from "../helpers/api";
import { showNotification } from "../helpers/notification";
import Button from "../components/Button";

const emptyForm = { name: "", email: "", password: "", phoneNumber: "" };

export default function AddUser() {
    const [form, setForm] = useState(emptyForm);
    const [loading, setLoading] = useState(false);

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
            const { data } = await api.post("/users/add-user", form);

            showNotification(`${data.user.name} berhasil ditambahkan`, "success");
            setForm(emptyForm);
        } catch (err) {
            const errors = err.response?.data?.errors?.map((error) => error.message).join(", ");
            const isDemoLocked = err.response?.data?.message === "This feature is disabled in demo mode";
            showNotification(isDemoLocked ? "Tambah user dikunci di versi demo" : errors || err.response?.data?.message || "Gagal menambah user");
        } finally {
            setLoading(false);
        }
    }

    return (
        <>
            <section className="mb-5">
                <h1 className="text-2xl font-bold tracking-tight text-stone-900 md:text-3xl dark:text-stone-50">Tambah user</h1>
                <p className="text-sm text-stone-500 dark:text-stone-400">User baru jadi Owner: bisa mencatat lewat web dan bot Telegram</p>
            </section>

            <form onSubmit={handleSubmit} className="card max-w-xl space-y-4 p-5 md:p-6">
                <div>
                    <label htmlFor="name" className="label">Nama</label>
                    <input id="name" className="input" placeholder="Contoh: Ibu Siti" value={form.name} onChange={(e) => handleForm(e.target.value, "name")} required />
                </div>
                <div>
                    <label htmlFor="email" className="label">Email</label>
                    <input id="email" type="email" className="input" placeholder="nama@email.com" autoComplete="off" value={form.email} onChange={(e) => handleForm(e.target.value, "email")} required />
                </div>
                <div>
                    <label htmlFor="password" className="label">Password</label>
                    <input id="password" type="password" className="input" placeholder="Minimal 8 karakter" autoComplete="new-password" minLength={8} value={form.password} onChange={(e) => handleForm(e.target.value, "password")} required />
                </div>
                <div>
                    <label htmlFor="phoneNumber" className="label">Nomor HP</label>
                    <input
                        id="phoneNumber"
                        type="tel"
                        inputMode="numeric"
                        className="input"
                        placeholder="6281234567890"
                        value={form.phoneNumber}
                        onChange={(e) => handleForm(e.target.value.replace(/\D/g, ""), "phoneNumber")}
                        required
                    />
                    <p className="mt-1.5 text-xs text-stone-500 dark:text-stone-400">Awali dengan 62, tanpa tanda + atau spasi. Nomor ini dipakai untuk menghubungkan akun Telegram ke bot.</p>
                </div>
                <Button buttonName="Tambah user" icon={UserPlus} loading={loading} className="w-full sm:w-auto" />
            </form>
        </>
    );
}
