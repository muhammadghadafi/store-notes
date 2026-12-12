import axios from "axios";
import baseUrl from "../constants/baseUrl";

const api = axios.create({
    baseURL: baseUrl
});

// Memasang token otomatis di setiap request
api.interceptors.request.use((config) => {
    const token = localStorage.getItem("token");

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
});

// Logout otomatis kalau token salah / kedaluwarsa
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401 && localStorage.getItem("token")) {
            const theme = localStorage.getItem("theme");
            localStorage.clear();
            if (theme) localStorage.setItem("theme", theme);
            sessionStorage.setItem("sessionExpired", "true");
            window.location.href = "/login";
        }

        return Promise.reject(error);
    }
);

export default api;
