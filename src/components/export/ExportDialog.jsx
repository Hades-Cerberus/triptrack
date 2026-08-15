import React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { FileText, FileSpreadsheet } from "lucide-react";
import { exportCSV, exportPDF } from "@/lib/exportUtils";

export default function ExportDialog({ open, onClose, trip, expenses, members, subgroups }) {
  const handleCSV = () => {
    exportCSV(trip, expenses, members, subgroups);
    onClose();
  };

  const handlePDF = () => {
    exportPDF(trip, expenses, members, subgroups);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Export Report</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <button
            onClick={handleCSV}
            className="w-full flex items-center gap-3 p-4 rounded-xl border border-border hover:border-primary hover:bg-primary/5 transition-colors"
          >
            <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5 text-green-600" />
            </div>
            <div className="text-left">
              <p className="font-semibold text-foreground">CSV Spreadsheet</p>
              <p className="text-xs text-muted-foreground">All expenses + split summary</p>
            </div>
          </button>
          <button
            onClick={handlePDF}
            className="w-full flex items-center gap-3 p-4 rounded-xl border border-border hover:border-primary hover:bg-primary/5 transition-colors"
          >
            <div className="w-10 h-10 rounded-lg bg-red-100 flex items-center justify-center">
              <FileText className="w-5 h-5 text-red-600" />
            </div>
            <div className="text-left">
              <p className="font-semibold text-foreground">PDF Report</p>
              <p className="text-xs text-muted-foreground">Formatted printable summary</p>
            </div>
          </button>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}