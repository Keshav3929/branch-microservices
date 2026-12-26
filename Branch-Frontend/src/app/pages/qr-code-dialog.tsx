import { useRef } from "react";
import { Alert, Box, Typography, Button, IconButton, Tooltip } from "@mui/material";
import { Close as CloseIcon, ContentCopy as CopyIcon, Download as DownloadIcon } from "@mui/icons-material";
import { Dialog, DialogTitle, DialogContent, DialogActions } from "@mui/material";
import { QRCodeSVG as QRCode } from "qrcode.react";
import type { FeedbackQuestionnaire } from "../../types/BranchSchema";
import { showSuccess, showError } from "../../components/SweetAlert";

interface QRCodeDialogProps {
  questionnaire: FeedbackQuestionnaire | null;
  onClose: () => void;
}

// App.tsx opens the public form when the address has qrCode, so the home page link works on any hosting
function computeQrUrl(questionnaire: FeedbackQuestionnaire | null): string {
  if (!questionnaire?.qrCode?.qrCode) return "";
  return `${window.location.origin}/?qrCode=${questionnaire.qrCode.qrCode}`;
}

export default function QRCodeDialog({ questionnaire, onClose }: QRCodeDialogProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const qrUrl = computeQrUrl(questionnaire);

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(qrUrl);
      await showSuccess("Copied!", "Public questionnaire URL copied to clipboard.");
    } catch {
      await showError("Error!", "Could not copy the URL. Please select the URL and copy it manually.");
    }
  };

  const downloadQr = () => {
    if (svgRef.current) {
      const serializer = new XMLSerializer();
      const svgString = serializer.serializeToString(svgRef.current);
      const blob = new Blob([svgString], { type: "image/svg+xml" });
      const link = document.createElement("a");
      link.download = `questionnaire-${questionnaire?.questionnaireCode}-qr.svg`;
      link.href = URL.createObjectURL(blob);
      link.click();
      URL.revokeObjectURL(link.href);
    }
  };

  if (!questionnaire) return null;

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ bgcolor: "#0f172a", color: "#fff", p: 2 }}>
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
          <Typography variant="h6" component="span" fontWeight={700}>
            QR Code: {questionnaire.questionnaireName}
          </Typography>
          <Tooltip title="Close">
            <IconButton onClick={onClose} sx={{ color: "#fff" }}>
              <CloseIcon />
            </IconButton>
          </Tooltip>
        </Box>
      </DialogTitle>
      <DialogContent sx={{ p: 3, textAlign: "center" }}>
        {!qrUrl && (
          <Alert severity="warning" sx={{ mt: 2 }}>No QR code is available for this questionnaire.</Alert>
        )}

        {qrUrl && (
          <>
            <Box sx={{ mb: 2 }}>
              <QRCode
                value={qrUrl}
                size={200}
                level="M"
                ref={svgRef}
                includeMargin={true}
              />
            </Box>
            <Box sx={{ mb: 2, p: 2, bgcolor: "action.hover", borderRadius: 2 }}>
              <Typography variant="body2" color="text.secondary" display="block" gutterBottom>
                Public Questionnaire URL
              </Typography>
              <Typography variant="body1" fontFamily="monospace" sx={{ wordBreak: "break-all" }}>
                {qrUrl}
              </Typography>
            </Box>
            <Box sx={{ mb: 2, color: "text.secondary" }}>
              <Typography variant="caption">
                Token: {questionnaire.qrCode?.qrCode}
              </Typography>
            </Box>
          </>
        )}
      </DialogContent>
      <DialogActions sx={{ justifyContent: "center", gap: 2 }}>
        <Button variant="outlined" startIcon={<CopyIcon />} onClick={copyUrl} disabled={!qrUrl}>
          Copy URL
        </Button>
        <Button variant="outlined" startIcon={<DownloadIcon />} onClick={downloadQr} disabled={!qrUrl}>
          Download QR
        </Button>
        <Button variant="contained" color="primary" onClick={onClose}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}
