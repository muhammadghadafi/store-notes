import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ChevronLeft, ChevronRight, Plus, RotateCcw } from "lucide-react";
import api from "../helpers/api";
import { showNotification } from "../helpers/notification";
import TransactionCard from "../components/TransactionCard";
import Loading from "../components/Loading";
import Button from "../components/Button";

const emptyFilter = { type: "", startDate: "", endDate: "", page: 1 };

export default function Transactions() {
    const [transactions, setTransactions] = useState([]);
    const [filter, setFilter] = useState(emptyFilter);
    const [totalPages, setTotalPages] = useState(1);
    const [totalTransactions, setTotalTransactions] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const lastRequest = useRef(0);

    async function fetchTransactions() {
        // Nomor urut permintaan: filter diganti sebelum data datang -> jawaban yang lama diabaikan
        const requestNumber = ++lastRequest.current;

        try {
            setLoading(true);
            setError("");

            // Hanya kirim filter yang diisi
            const params = { page: filter.page };
            if (filter.type) params.type = filter.type;
            if (filter.startDate) params.startDate = filter.startDate;
            if (filter.endDate) params.endDate = filter.endDate;

            const { data } = await api.get("/transactions", { params });

            if (requestNumber !== lastRequest.current) {
                return;
            }

            setTransactions(data.transactions);
            setTotalPages(data.totalPages || 1);
            setTotalTransactions(data.totalTransactions);
        } catch {
            if (requestNumber === lastRequest.current) {
                setError("Gagal memuat transaksi");
            }
        } finally {
            if (requestNumber === lastRequest.current) {
                setLoading(false);
            }
        }
    }

    useEffect(() => {
        fetchTransactions();
    }, [filter]);

    // Ganti filter selalu kembali ke halaman 1
    function handleFilter(value, fieldName) {
        setFilter((oldValue) => {
            return {
                ...oldValue,
                [fieldName]: value,
                page: 1
            };
        });
    }

    function handlePage(page) {
        setFilter((oldValue) => {
            return { ...oldValue, page };
        });
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    async function handleDelete(transaction) {
        const isConfirmed = window.confirm(`Hapus transaksi "${transaction.note || transaction.type}"? Data yang dihapus tidak bisa dikembalikan.`);

        if (!isConfirmed) {
            return;
        }

        try {
            await api.delete(`/transactions/${transaction.id}`);
            showNotification("Transaksi dihapus", "success");

            // Halaman terakhir jadi kosong -> mundur satu halaman
            if (transactions.length === 1 && filter.page > 1) {
                handlePage(filter.page - 1);
            } else {
                fetchTransactions();
            }
        } catch (err) {
            showNotification(err.response?.data?.message || "Gagal menghapus transaksi");
        }
    }

    const isFiltered = filter.type || filter.startDate || filter.endDate;

    return (
        <>
            <section className="mb-5 flex items-end justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-stone-900 md:text-3xl dark:text-stone-50">Transaksi</h1>
                    <p className="text-sm text-stone-500 dark:text-stone-400">{error ? "Data belum termuat" : `${totalTransactions} transaksi tercatat`}</p>
                </div>
                <Link
                    to="/transactions/add"
                    className="hidden min-h-12 items-center gap-2 rounded-xl bg-daun-600 px-5 py-3 font-semibold text-white shadow-sm hover:bg-daun-700 md:inline-flex dark:bg-daun-500 dark:hover:bg-daun-600"
                >
                    <Plus className="size-5" aria-hidden="true" /> Catat transaksi
                </Link>
            </section>

            {/* Filter */}
            <section className="card mb-5 grid gap-3 p-4 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
                <div>
                    <label htmlFor="type" className="label">Jenis</label>
                    <select id="type" className="input" value={filter.type} onChange={(e) => handleFilter(e.target.value, "type")}>
                        <option value="">Semua</option>
                        <option value="penjualan">Penjualan</option>
                        <option value="modal">Modal belanja</option>
                        <option value="operasional">Operasional</option>
                    </select>
                </div>
                <div>
                    <label htmlFor="startDate" className="label">Dari tanggal</label>
                    <input id="startDate" type="date" className="input" value={filter.startDate} max={filter.endDate || undefined} onChange={(e) => handleFilter(e.target.value, "startDate")} />
                </div>
                <div>
                    <label htmlFor="endDate" className="label">Sampai tanggal</label>
                    <input id="endDate" type="date" className="input" value={filter.endDate} min={filter.startDate || undefined} onChange={(e) => handleFilter(e.target.value, "endDate")} />
                </div>
                <Button
                    type="button"
                    variant="ghost"
                    buttonName="Reset"
                    icon={RotateCcw}
                    disabled={!isFiltered}
                    onClick={() => setFilter(emptyFilter)}
                />
            </section>

            {loading ? (
                <Loading />
            ) : error ? (
                <div className="card p-10 text-center">
                    <p className="font-semibold text-stone-900 dark:text-stone-50">{error}</p>
                    <p className="mb-5 mt-1 text-sm text-stone-500 dark:text-stone-400">Cek koneksi internet, lalu coba lagi.</p>
                    <Button type="button" variant="secondary" buttonName="Coba lagi" icon={RotateCcw} onClick={fetchTransactions} />
                </div>
            ) : transactions.length === 0 ? (
                <div className="card p-10 text-center text-stone-500 dark:text-stone-400">
                    {isFiltered ? "Tidak ada transaksi yang cocok dengan filter." : "Belum ada transaksi."}
                </div>
            ) : (
                <div className="space-y-3">
                    {transactions.map((transaction) => (
                        <TransactionCard key={transaction.id} transaction={transaction} handleDelete={handleDelete} />
                    ))}
                </div>
            )}

            {/* Pagination (di HP nomor halaman ada di atas tombol) */}
            {totalPages > 1 && (
                <nav className="mt-6 flex flex-wrap items-center justify-between gap-3" aria-label="Halaman">
                    <Button
                        type="button"
                        variant="secondary"
                        buttonName="Sebelumnya"
                        icon={ChevronLeft}
                        disabled={filter.page <= 1 || loading}
                        onClick={() => handlePage(filter.page - 1)}
                        className="max-sm:flex-1 max-sm:px-3 max-sm:text-sm"
                    />
                    <span className="text-center text-sm font-medium text-stone-600 max-sm:order-first max-sm:w-full dark:text-stone-300">
                        {filter.page} / {totalPages}
                    </span>
                    <Button
                        type="button"
                        variant="secondary"
                        buttonName="Berikutnya"
                        icon={ChevronRight}
                        disabled={filter.page >= totalPages || loading}
                        onClick={() => handlePage(filter.page + 1)}
                        className="max-sm:flex-1 max-sm:px-3 max-sm:text-sm"
                    />
                </nav>
            )}
        </>
    );
}
