import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ArrowLeft } from "lucide-react";
import api from "../helpers/api";
import { showNotification } from "../helpers/notification";
import TransactionForm from "../components/TransactionForm";
import Loading from "../components/Loading";

export default function EditTransaction() {
    const { id } = useParams();
    const [transaction, setTransaction] = useState(null);
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    async function fetchTransactionById() {
        try {
            const { data } = await api.get(`/transactions/${id}`);
            setTransaction(data.transaction);
        } catch (err) {
            showNotification(err.response?.status === 404 ? "Transaksi tidak ditemukan" : "Gagal memuat transaksi");
            navigate("/transactions");
        }
    }

    useEffect(() => {
        fetchTransactionById();
    }, [id]);

    async function handleSubmit(e, body) {
        e.preventDefault();

        try {
            setLoading(true);
            await api.put(`/transactions/${id}`, body);

            showNotification("Transaksi berhasil diubah", "success");
            navigate("/transactions");
        } catch (err) {
            const errors = err.response?.data?.errors?.map((error) => error.message).join(", ");
            showNotification(errors || err.response?.data?.message || "Gagal mengubah transaksi");
        } finally {
            setLoading(false);
        }
    }

    return (
        <>
            <Link to="/transactions" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100">
                <ArrowLeft className="size-4" aria-hidden="true" /> Kembali
            </Link>
            <h1 className="mb-5 text-2xl font-bold tracking-tight text-stone-900 md:text-3xl dark:text-stone-50">Ubah transaksi</h1>

            {transaction ? (
                <TransactionForm formName="Simpan perubahan" handleSubmit={handleSubmit} transaction={transaction} loading={loading} />
            ) : (
                <Loading />
            )}
        </>
    );
}
