import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router";
import BaseLayout from "./views/BaseLayout";
import Login from "./views/Login";
import Dashboard from "./views/Dashboard";
import Transactions from "./views/Transactions";
import AddTransaction from "./views/AddTransaction";
import EditTransaction from "./views/EditTransaction";
import Reports from "./views/Reports";
import MessageLogs from "./views/MessageLogs";
import AddUser from "./views/AddUser";

// Halaman khusus Admin, role lain dikembalikan ke dashboard
function AdminRoute() {
    const user = JSON.parse(localStorage.getItem("user") || "null");

    if (user?.role !== "Admin") {
        return <Navigate to="/dashboard" replace />;
    }

    return <Outlet />;
}

export default function App() {
    return (
        <>
            <BrowserRouter>
                <Routes>
                    <Route path="/" element={<Navigate to="/login" replace />} />
                    <Route path="/login" element={<Login />} />

                    <Route element={<BaseLayout />}>
                        <Route path="/dashboard" element={<Dashboard />} />
                        <Route path="/transactions" element={<Transactions />} />
                        <Route path="/transactions/add" element={<AddTransaction />} />
                        <Route path="/transactions/:id/edit" element={<EditTransaction />} />
                        <Route path="/reports" element={<Reports />} />

                        <Route element={<AdminRoute />}>
                            <Route path="/message-logs" element={<MessageLogs />} />
                            <Route path="/add-user" element={<AddUser />} />
                        </Route>
                    </Route>

                    <Route path="*" element={<Navigate to="/login" replace />} />
                </Routes>
            </BrowserRouter>
        </>
    );
}
