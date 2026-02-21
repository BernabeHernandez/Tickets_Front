import React, { useState, useMemo } from "react";
import { createPortal } from "react-dom"; // IMPORTANTE: Para arreglar el posicionamiento
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
// Importamos como 'type' para evitar el error de sintaxis
import type { Ticket } from "../../services/ticketService";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  data: Ticket[];
}

export const ExportTicketModal = ({ isOpen, onClose, data }: Props) => {
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [selectedStatus, setSelectedStatus] = useState<string>("Todos"); // <-- NUEVO ESTADO PARA ESTATUS
  const [format, setFormat] = useState<"excel" | "pdf">("excel");
  const [isExporting, setIsExporting] = useState(false);

  // --- OBTENER ESTATUS ÚNICOS DE LOS DATOS ---
  const uniqueStatuses = useMemo(() => {
    const statuses = data.map(t => t.statusName).filter(Boolean); // Filtramos nulos o indefinidos
    return ["Todos", ...new Set(statuses)] as string[];
  }, [data]);

  // Si no está abierto, no renderizamos nada
  if (!isOpen) return null;

  const years = [new Date().getFullYear(), new Date().getFullYear() - 1];
  const months = [
    "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
    "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
  ];

  // --- FILTRADO ACTUALIZADO (Fecha + Estatus) ---
  const getFilteredData = () => {
    return data.filter((t) => {
      const dateStr = t.dDateUserCreate || t.dTaskStartDate;
      if (!dateStr) return false;
      const date = new Date(dateStr);
      
      const matchesDate = date.getMonth() === selectedMonth && date.getFullYear() === selectedYear;
      const matchesStatus = selectedStatus === "Todos" || t.statusName === selectedStatus;
      
      return matchesDate && matchesStatus;
    });
  };

  const exportToExcel = (tickets: Ticket[]) => {
    const formattedData = tickets.map(t => ({
      "ID": t.iIdTask,
      "Descripción": t.sDescription,
      "Solicitante": t.userRaisedName || "N/A",
      "Sucursal": t.branchName || "N/A",
      "Departamento": t.departmentName || "N/A",
      "Estatus": t.statusName || "N/A",
      "Fecha Creación": t.dDateUserCreate ? new Date(t.dDateUserCreate).toLocaleDateString("es-MX") : "-",
      "Fecha Cierre": t.dTaskCompletionDate ? new Date(t.dTaskCompletionDate).toLocaleDateString("es-MX") : "Pendiente"
    }));

    const worksheet = XLSX.utils.json_to_sheet(formattedData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Reporte");
    XLSX.writeFile(workbook, `Reporte_Tickets_${months[selectedMonth]}_${selectedYear}.xlsx`);
  };

  const exportToPDF = (tickets: Ticket[]) => {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text(`Reporte de Tickets - ${months[selectedMonth]} ${selectedYear}`, 14, 20);
    doc.setFontSize(10);
    doc.text(`Generado: ${new Date().toLocaleDateString()}`, 14, 28);

    const tableColumn = ["ID", "Solicitante", "Sucursal", "Estatus", "Fecha"];
    const tableRows: any[] = [];

    tickets.forEach(t => {
      const ticketData = [
        t.iIdTask,
        t.userRaisedName || "-",
        t.branchName || "-",
        t.statusName || "-",
        t.dDateUserCreate ? new Date(t.dDateUserCreate).toLocaleDateString("es-MX") : "-"
      ];
      tableRows.push(ticketData);
    });

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 35,
      theme: 'grid',
      headStyles: { fillColor: [41, 128, 185] },
      styles: { fontSize: 8 }
    });

    doc.save(`Reporte_Tickets_${months[selectedMonth]}_${selectedYear}.pdf`);
  };

  const handleExport = async () => {
    setIsExporting(true);
    await new Promise(resolve => setTimeout(resolve, 800));
    const filteredTickets = getFilteredData();

    if (filteredTickets.length === 0) {
      alert("No se encontraron tickets con los filtros seleccionados.");
      setIsExporting(false);
      return;
    }

    if (format === "excel") exportToExcel(filteredTickets);
    else exportToPDF(filteredTickets);

    setIsExporting(false);
    onClose();
  };

  // --- ESTILOS DE ANIMACIÓN ---
  const overlayClass = "fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm animate-in fade-in duration-300";
  // Aumentamos max-w-2xl para que quepan bien las 3 columnas
  const modalClass = "w-full max-w-2xl bg-[#1e293b] border border-slate-700 rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300 transform transition-all";

  // USAMOS PORTAL PARA SACARLO DEL FLUJO Y QUE SE CENTRE BIEN
  return createPortal(
    <div className={overlayClass}>
      <div className={modalClass}>
        
        {/* Header */}
        <div className="p-6 border-b border-slate-700 flex justify-between items-center bg-[#0f172a]">
          <h2 className="text-xl font-bold text-white flex items-center gap-3">
            <div className="p-2 bg-blue-500/20 rounded-lg text-blue-400">
               <span className="material-symbols-rounded text-2xl">ios_share</span> 
            </div>
            Exportar Reporte
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors hover:rotate-90 duration-300 p-1">
            <span className="material-symbols-rounded text-2xl">close</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-8 flex flex-col gap-8">
          
          {/* Fila de Filtros (Cambiado a 3 columnas: Mes, Año, Estatus) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="flex flex-col gap-2 group">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider group-hover:text-blue-400 transition-colors">Mes</label>
              <div className="relative">
                <select 
                  value={selectedMonth} 
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  className="w-full bg-[#334155] border border-slate-600 text-white rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all appearance-none cursor-pointer hover:bg-[#3d4d63]"
                >
                  {months.map((m, i) => <option key={i} value={i}>{m}</option>)}
                </select>
                <span className="absolute right-4 top-3 text-slate-400 pointer-events-none material-symbols-rounded text-sm">expand_more</span>
              </div>
            </div>
            
            <div className="flex flex-col gap-2 group">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider group-hover:text-blue-400 transition-colors">Año</label>
              <div className="relative">
                <select 
                  value={selectedYear} 
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="w-full bg-[#334155] border border-slate-600 text-white rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all appearance-none cursor-pointer hover:bg-[#3d4d63]"
                >
                  {years.map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
                <span className="absolute right-4 top-3 text-slate-400 pointer-events-none material-symbols-rounded text-sm">expand_more</span>
              </div>
            </div>

            {/* --- NUEVO SELECTOR DE ESTATUS --- */}
            <div className="flex flex-col gap-2 group">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider group-hover:text-blue-400 transition-colors">Estatus</label>
              <div className="relative">
                <select 
                  value={selectedStatus} 
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="w-full bg-[#334155] border border-slate-600 text-white rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all appearance-none cursor-pointer hover:bg-[#3d4d63]"
                >
                  {uniqueStatuses.map((status, i) => (
                    <option key={i} value={status}>{status}</option>
                  ))}
                </select>
                <span className="absolute right-4 top-3 text-slate-400 pointer-events-none material-symbols-rounded text-sm">expand_more</span>
              </div>
            </div>
          </div>

          {/* Selector de Formato (Tarjetas Grandes) */}
          <div className="flex flex-col gap-3">
            <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Formato de archivo</label>
            <div className="grid grid-cols-2 gap-4">
               <button 
                 onClick={() => setFormat("excel")} 
                 className={`relative overflow-hidden p-4 rounded-xl border-2 flex flex-col items-center justify-center gap-3 transition-all duration-300 group ${format === "excel" ? "border-emerald-500 bg-emerald-500/10" : "border-slate-700 bg-[#334155] hover:border-slate-500"}`}
               >
                 <span className={`material-symbols-rounded text-4xl transition-transform duration-300 group-hover:scale-110 ${format === "excel" ? "text-emerald-400" : "text-slate-400"}`}>table_view</span>
                 <span className={`text-sm font-bold ${format === "excel" ? "text-white" : "text-slate-400"}`}>Excel (.xlsx)</span>
                 {format === "excel" && <div className="absolute top-2 right-2 w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>}
               </button>

               <button 
                 onClick={() => setFormat("pdf")} 
                 className={`relative overflow-hidden p-4 rounded-xl border-2 flex flex-col items-center justify-center gap-3 transition-all duration-300 group ${format === "pdf" ? "border-rose-500 bg-rose-500/10" : "border-slate-700 bg-[#334155] hover:border-slate-500"}`}
               >
                 <span className={`material-symbols-rounded text-4xl transition-transform duration-300 group-hover:scale-110 ${format === "pdf" ? "text-rose-400" : "text-slate-400"}`}>picture_as_pdf</span>
                 <span className={`text-sm font-bold ${format === "pdf" ? "text-white" : "text-slate-400"}`}>PDF Document</span>
                 {format === "pdf" && <div className="absolute top-2 right-2 w-2 h-2 bg-rose-500 rounded-full animate-pulse"></div>}
               </button>
            </div>
          </div>
          
          {/* Info Resumen */}
          <div className="flex items-center gap-3 bg-blue-500/10 border border-blue-500/20 p-4 rounded-xl text-blue-300 text-sm">
            <span className="material-symbols-rounded text-xl">info</span>
            <p>Se encontraron <b className="text-white">{getFilteredData().length} tickets</b> listos para descargar.</p>
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-slate-700 flex justify-end gap-4 bg-[#0f172a]">
            <button onClick={onClose} className="px-6 py-2.5 text-sm font-bold text-slate-400 hover:text-white hover:bg-white/5 rounded-lg transition-all">
                Cancelar
            </button>
            <button 
              onClick={handleExport} 
              disabled={isExporting || getFilteredData().length === 0} 
              className="px-8 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold rounded-xl shadow-lg shadow-blue-900/20 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all transform active:scale-95"
            >
                {isExporting ? <span className="material-symbols-rounded animate-spin">progress_activity</span> : <span className="material-symbols-rounded">download</span>}
                {isExporting ? "Generando..." : "Descargar Archivo"}
            </button>
        </div>
      </div>
    </div>,
    document.body
  );
};