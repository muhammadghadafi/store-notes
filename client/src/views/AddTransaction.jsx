import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { ArrowLeft } from "lucide-react";
import api from "../helpers/api";
import { showNotification } from "../helpers/notification";
import TransactionForm from "../components/TransactionForm";

export default function AddTransaction() {
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    async function handleSubmit(e, body) {
        e.preventDefault();

        try {
            setLoading(true);
            await api.post("/transactions", body);

            showNotification("Transaksi berhasil dicatat", "success");
            navigate("/transactions");
        } catch (err) {
            const errors = err.response?.data?.errors?.map((error) => error.message).join(", ");
            showNotification(errors || err.response?.data?.message || "Gagal mencatat transaksi");
        } finally {
            setLoading(false);
        }
    }

    return (
        <>
            <Link to="/transactions" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100">
                <ArrowLeft className="size-4" aria-hidden="true" /> Kembali
            </Link>
            <h1 className="mb-5 text-2xl font-bold tracking-tight text-stone-900 md:text-3xl dark:text-stone-50">Catat transaksi</h1>

            <TransactionForm formName="Simpan transaksi" handleSubmit={handleSubmit} loading={loading} />
        </>
    );
}
