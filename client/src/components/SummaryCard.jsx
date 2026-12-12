import { formatRupiah } from "../helpers/rupiah";

const tones = {
    daun: "bg-daun-50 text-daun-700 dark:bg-daun-950 dark:text-daun-300",
    kunyit: "bg-kunyit-50 text-kunyit-700 dark:bg-kunyit-900/40 dark:text-kunyit-300",
    tanah: "bg-orange-50 text-orange-800 dark:bg-orange-950/50 dark:text-orange-300"
};

export default function SummaryCard({ title, value, icon: Icon, tone = "daun" }) {
    return (
        <>
            <div className="card flex items-center gap-4 p-4">
                <div className={`grid size-12 shrink-0 place-items-center rounded-xl ${tones[tone]}`}>
                    <Icon className="size-6" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                    <p className="text-sm font-medium text-stone-500 dark:text-stone-400">{title}</p>
                    <p className="truncate text-xl font-bold tracking-tight text-stone-900 dark:text-stone-50">{formatRupiah(value)}</p>
                </div>
            </div>
        </>
    );
}
