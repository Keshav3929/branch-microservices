import { TextField as MuiTextField } from "@mui/material";
import type { ChangeEvent, FocusEvent } from "react";

interface TextFieldProps {
    label: string;
    name: string;
    value: string;
    type?: string;
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
    onBlur?: (event: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
    error?: boolean;
    helperText?: string;
    size?: "small" | "medium";
    multiline?: boolean;
    rows?: number;
    fullWidth?: boolean;
}

export default function TextField({ label, name, value, type, onChange, onBlur, error = false, helperText, size = "small", multiline = false, rows = 3, fullWidth = true }: TextFieldProps) {
    return (
        <MuiTextField margin="dense"
            label={label}
            name={name}
            type={type}
            value={value}
            onChange={onChange}
            onBlur={onBlur}
            error={error}
            helperText={helperText}
            size={size}
            multiline={multiline}
            minRows={rows}
            fullWidth={fullWidth} />
    );
}