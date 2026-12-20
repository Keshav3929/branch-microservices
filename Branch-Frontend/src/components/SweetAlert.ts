import Swal from "sweetalert2";

export const showSuccess = (title: string, text: string) =>
    Swal.fire({ icon: "success", title, text, position: "center", confirmButtonColor: "#0f172a" });

export const showError = (title: string, text: string) =>
    Swal.fire({ icon: "error", title, text, position: "center", confirmButtonColor: "#0f172a" });

export const showConfirm = (title: string, text: string) =>
    Swal.fire({
      title, text, icon: "question", showCancelButton: true,
      confirmButtonColor: "#0f172a", cancelButtonColor: "#6b7280",
      confirmButtonText: "Yes", cancelButtonText: "No"
    }).then(result => result.isConfirmed);