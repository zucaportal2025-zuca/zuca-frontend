// frontend/src/components/ConditionalLayout.jsx
import { Outlet } from "react-router-dom";
import Layout from "./Layout";

export default function ConditionalLayout() {
  const token = localStorage.getItem("token");
  return token ? <Layout /> : <Outlet />;
}