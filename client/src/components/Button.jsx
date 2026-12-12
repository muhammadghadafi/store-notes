import { LoaderCircle } from "lucide-react";

const variants = {
    primary: "bg-daun-600 text-white shadow-sm shadow-daun-900/20 hover:bg-daun-700 active:bg-daun-800 dark:bg-daun-500 dark:hover:bg-daun-600",
    secondary: "border border-stone-300 bg-white text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800",
    danger: "bg-red-600 text-white hover:bg-red-700 active:bg-red-800",
    ghost: "text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
};

export default function Button({ buttonName, type = "submit", variant = "primary", loading = false, disabled = false, onClick, icon: Icon, className = "" }) {
    return (
        <>
            <button
                type={type}
                onClick={onClick}
                disabled={disabled || loading}
                className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 py-3 text-base font-semibold transition duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-daun-200 disabled:cursor-not-allowed disabled:opacity-60 dark:focus-visible:ring-daun-800 ${variants[variant]} ${className}`}
            >
                {loading ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : Icon && <Icon className="size-5" aria-hidden="true" />}
                {buttonName}
            </button>
        </>
    );
}
