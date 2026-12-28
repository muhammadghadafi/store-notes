import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ArrowRight, RotateCcw, ShoppingBasket, TrendingUp, Wallet, Zap } from "lucide-react";
import api from "../helpers/api";
import { formatRupiah } from "../helpers/rupiah";
import { formatDate, getThisMonth, getToday } from "../helpers/date";
import SummaryCard from "../components/SummaryCard";
import DailyChart from "../components/DailyChart";
import TransactionCard from "../components/TransactionCard";
import Loading from "../components/Loading";
import Button from "../components/Button";

export default function Dashboard() {
    const [summary, setSummary] = useState(null);
    const [days, setDays] = useState([]);
    const [transactions, setTransactions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const user = JSON.parse(localStorage.getItem("user") || "null");
    const today = getToday();

    async function fetchDashboard() {
        try {
            setLoading(true);
            setError("");
            const [summaryResponse, dailyResponse, transactionResponse] = await Promise.all([
                api.get("/reports/summary"),
                api.get("/reports/daily", { params: { month: getThisMonth() } }),
                api.get("/transactions")
            ]);

            setSummary(summaryResponse.data.summary);
            // Hari yang belum lewat tidak ditampilkan di grafik
            setDays(dailyResponse.data.days.filter((day) => day.date <= today));
            setTransactions(transactionResponse.data.transactions.slice(0, 5));
        } catch {
            setError("Gagal memuat data");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        fetchDashboard();
    }, []);

    if (loading) {
        return <Loading />;
    }

    // Gagal memuat (misalnya HP sedang tidak ada internet)
    if (error) {
        return (
            <div className="card p-10 text-center">
                <p className="font-semibold text-stone-900 dark:text-stone-50">{error}</p>
                <p className="mb-5 mt-1 text-sm text-stone-500 dark:text-stone-400">Cek koneksi internet, lalu coba lagi.</p>
                <Button type="button" variant="secondary" buttonName="Coba lagi" icon={RotateCcw} onClick={fetchDashboard} />
            </div>
        );
    }

    const isProfit = summary.untung >= 0;

    return (
        <>
            <section className="mb-6">
                <p className="text-sm font-medium text-stone-500 dark:text-stone-400">{formatDate(today, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
                <h1 className="text-2xl font-bold tracking-tight text-stone-900 md:text-3xl dark:text-stone-50">Halo, {user?.name} 👋</h1>
            </section>

            {/* Untung bulan ini */}
            <section className={`mb-4 rounded-2xl p-5 text-white shadow-lg md:p-6 ${isProfit ? "bg-daun-600 shadow-daun-900/20 dark:bg-daun-700" : "bg-red-700 shadow-red-900/20"}`}>
                <div className="flex items-center gap-2 text-sm font-medium text-white/80">
                    <Wallet className="size-4" aria-hidden="true" />
                    {isProfit ? "Untung" : "Rugi"} bulan {formatDate(`${getThisMonth()}-01`, { month: "long", year: "numeric" })}
                </div>
                <p className="mt-1 text-3xl font-bold tracking-tight md:text-4xl">{formatRupiah(summary.untung)}</p>
                <p className="mt-2 text-sm text-white/80">Penjualan dikurangi modal dan operasional</p>
            </section>

            <section className="mb-6 grid gap-3 lg:grid-cols-3">
                <SummaryCard title="Penjualan" value={summary.totalPenjualan} icon={TrendingUp} tone="daun" />
                <SummaryCard title="Modal belanja" value={summary.totalModal} icon={ShoppingBasket} tone="kunyit" />
                <SummaryCard title="Operasional" value={summary.totalOperasional} icon={Zap} tone="tanah" />
            </section>

            <section className="card mb-6 p-4 md:p-6">
                <h2 className="text-lg font-bold text-stone-900 dark:text-stone-50">Penjualan dan pengeluaran per hari</h2>
                <p className="mb-4 text-sm text-stone-500 dark:text-stone-400">Bulan ini, sampai hari ini</p>
                <DailyChart days={days} />
            </section>

            <section>
                <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-lg font-bold text-stone-900 dark:text-stone-50">Transaksi terbaru</h2>
                    <Link to="/transactions" className="inline-flex items-center gap-1 text-sm font-semibold text-daun-700 hover:underline dark:text-daun-400">
                        Lihat semua <ArrowRight className="size-4" aria-hidden="true" />
                    </Link>
                </div>

                {transactions.length === 0 ? (
                    <div className="card p-8 text-center text-stone-500 dark:text-stone-400">
                        Belum ada transaksi. Kirim chat ke bot atau tekan tombol + untuk mencatat.
                    </div>
                ) : (
                    <div className="space-y-3">
                        {transactions.map((transaction) => (
                            <TransactionCard key={transaction.id} transaction={transaction} showActions={false} />
                        ))}
                    </div>
                )}
            </section>
        </>
    );
}
