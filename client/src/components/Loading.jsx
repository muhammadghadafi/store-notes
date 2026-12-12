import { LoaderCircle } from "lucide-react";

export default function Loading({ text = "Memuat data..." }) {
    return (
        <>
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-stone-500 dark:text-stone-400" role="status">
                <LoaderCircle className="size-8 animate-spin text-daun-600 dark:text-daun-400" aria-hidden="true" />
                <p className="text-sm font-medium">{text}</p>
            </div>
        </>
    );
}
