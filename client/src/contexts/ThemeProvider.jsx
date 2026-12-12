import { useEffect, useState } from "react";
import { themeContext } from "./initialContext";

// Tema awal: pilihan terakhir user, kalau belum ada ikut pengaturan HP/laptop
function getInitialTheme() {
    const savedTheme = localStorage.getItem("theme");

    if (savedTheme) {
        return savedTheme;
    }

    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export default function ThemeProvider({ children }) {
    const [currentTheme, setCurrentTheme] = useState(getInitialTheme);

    useEffect(() => {
        document.documentElement.classList.toggle("dark", currentTheme === "dark");
        document.querySelector('meta[name="theme-color"]')?.setAttribute("content", currentTheme === "dark" ? "#0c0a09" : "#1f8a4c");
        localStorage.setItem("theme", currentTheme);
    }, [currentTheme]);

    return (
        <>
            <themeContext.Provider value={{ currentTheme, setCurrentTheme }}>
                {children}
            </themeContext.Provider>
        </>
    );
}
