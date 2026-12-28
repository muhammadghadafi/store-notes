import Toastify from "toastify-js";

export function showNotification(text, type = "error") {
    Toastify({
        text,
        duration: 3500,
        close: true,
        gravity: "bottom",
        position: "center",
        stopOnFocus: false,
        style: {
            background: type === "success" ? "#1f8a4c" : "#b42318",
            borderRadius: "14px",
            boxShadow: "0 10px 30px -10px rgba(0, 0, 0, 0.35)",
            fontFamily: "inherit",
            fontWeight: "600",
            fontSize: "15px",
            padding: "14px 18px",
            marginBottom: "76px"
        }
    }).showToast();
}
