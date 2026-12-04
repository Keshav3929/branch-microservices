import Swal from "sweetalert2";

export const showSuccess = (title: string, text: string) =>
    Swal.fire({ icon: "success", title, text, position: "center", confirmButtonColor: "#0f172a" });

export const showError = (title: string, text: string) =>
    Swal.fire({ icon: "error", title, text, position: "center", confirmButtonColor: "#0f172a" });