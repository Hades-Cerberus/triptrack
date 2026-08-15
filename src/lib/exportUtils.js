import { jsPDF } from "jspdf";
import { calculateSplits } from "./splitCalculator";

export function exportCSV(trip, expenses, members, subgroups) {
  const rows = [
    ["Date", "Description", "Subgroup", "Paid By", "Amount", "Currency"],
  ];
  expenses.forEach((e) => {
    rows.push([
      e.date || "",
      e.description || "",
      e.subgroup_name || "",
      e.paid_by_name || "",
      (e.amount || 0).toFixed(2),
      trip.currency || "USD",
    ]);
  });

  const splits = calculateSplits(expenses, members, trip.split_method || "equal", subgroups);
  rows.push([]);
  rows.push(["SPLIT SUMMARY"]);
  rows.push(["Method", splits.methodLabel]);
  rows.push(["Total", splits.total.toFixed(2)]);
  if (splits.share) rows.push(["Per Person", splits.share.toFixed(2)]);
  rows.push([]);
  rows.push(["Member", "Paid", "Owes", "Balance"]);
  splits.perMember.forEach((pm) => {
    rows.push([
      pm.member.user_name,
      pm.paid.toFixed(2),
      pm.owes.toFixed(2),
      pm.balance.toFixed(2),
    ]);
  });

  if (splits.transactions && splits.transactions.length) {
    rows.push([]);
    rows.push(["SETTLEMENT TRANSACTIONS"]);
    rows.push(["From", "To", "Amount"]);
    splits.transactions.forEach((t) => {
      rows.push([t.from.user_name, t.to.user_name, t.amount.toFixed(2)]);
    });
  }

  const csv = rows
    .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
    .join("\n");

  downloadFile(csv, `${trip.name}_expenses.csv`, "text/csv");
}

export function exportPDF(trip, expenses, members, subgroups) {
  const doc = new jsPDF();
  const sym = trip.currency_symbol || "$";
  let y = 20;

  doc.setFontSize(22);
  doc.setFont(undefined, "bold");
  doc.text(trip.name || "Trip", 20, y);
  y += 8;

  doc.setFontSize(12);
  doc.setFont(undefined, "normal");
  if (trip.destination) {
    doc.text(`Destination: ${trip.destination}`, 20, y);
    y += 6;
  }
  const total = expenses.reduce((s, e) => s + (e.amount || 0), 0);
  doc.setFontSize(14);
  doc.setFont(undefined, "bold");
  doc.text(`Total: ${sym}${total.toFixed(2)}`, 20, y);
  y += 10;

  doc.setFontSize(13);
  doc.text("Expenses", 20, y);
  y += 7;
  doc.setFontSize(10);
  doc.setFont(undefined, "normal");
  expenses.forEach((e) => {
    if (y > 270) {
      doc.addPage();
      y = 20;
    }
    const line = `${e.date || ""}  ${e.description || ""}  -  ${e.paid_by_name || ""}  ${sym}${(e.amount || 0).toFixed(2)}`;
    doc.text(line, 20, y);
    y += 5;
  });

  const splits = calculateSplits(expenses, members, trip.split_method || "equal", subgroups);
  y += 6;
  if (y > 250) {
    doc.addPage();
    y = 20;
  }
  doc.setFontSize(13);
  doc.setFont(undefined, "bold");
  doc.text("Split Summary", 20, y);
  y += 7;
  doc.setFontSize(10);
  doc.setFont(undefined, "normal");
  doc.text(`Method: ${splits.methodLabel}`, 20, y);
  y += 5;
  if (splits.share) {
    doc.text(`Per person: ${sym}${splits.share.toFixed(2)}`, 20, y);
    y += 5;
  }

  splits.perMember.forEach((pm) => {
    if (y > 280) {
      doc.addPage();
      y = 20;
    }
    doc.text(
      `${pm.member.user_name}: paid ${sym}${pm.paid.toFixed(2)}, owes ${sym}${pm.owes.toFixed(2)}, balance ${sym}${pm.balance.toFixed(2)}`,
      20,
      y
    );
    y += 5;
  });

  if (splits.transactions && splits.transactions.length) {
    y += 5;
    if (y > 250) {
      doc.addPage();
      y = 20;
    }
    doc.setFontSize(12);
    doc.setFont(undefined, "bold");
    doc.text("Settlement", 20, y);
    y += 6;
    doc.setFontSize(10);
    doc.setFont(undefined, "normal");
    splits.transactions.forEach((t) => {
      if (y > 280) {
        doc.addPage();
        y = 20;
      }
      doc.text(`${t.from.user_name} pays ${t.to.user_name} ${sym}${t.amount.toFixed(2)}`, 20, y);
      y += 5;
    });
  }

  doc.save(`${trip.name}_expenses.pdf`);
}

function downloadFile(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}