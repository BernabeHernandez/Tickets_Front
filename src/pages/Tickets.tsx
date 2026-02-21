import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Skeleton } from "../components/ui/Skeleton";
import { motion, AnimatePresence } from "framer-motion";

// Servicios
import { getTickets, type Ticket } from "../services/ticketService";
import {
  getBranches,
  getDepartments,
  getStatuses,
  type Branch,
  type Department,
  type Status,
} from "../services/catalogService";

// Modal Exportar
import { ExportTicketModal } from "../components/modals/ExportTicketModal";

export const Tickets = () => {
  const navigate = useNavigate();

  // Estados de Datos
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [statuses, setStatuses] = useState<Status[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Estados de Filtros
  const [filterBranch, setFilterBranch] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterDate, setFilterDate] = useState("desc");
  const [searchTerm, setSearchTerm] = useState("");

  // Paginación
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  // Modales
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);

  // --- USUARIO Y ROLES ---
  const userString = localStorage.getItem("user");
  const userObj = userString ? JSON.parse(userString) : {};
  // Dani es Rol 32 (Sistemas/Soporte)
  const isDani = Number(userObj.iIdRol || userObj.roleId || 0) === 32;
  const currentUserId = Number(userObj.iIdUser || userObj.idUser || 0);

  // Títulos Dinámicos
  const pageTitle = isDani ? "Gestión de Tickets" : "Mis Reportes";
  const pageSubtitle = isDani 
    ? "Administra, asigna y resuelve las incidencias de toda la organización." 
    : "Consulta el estado y seguimiento de las solicitudes que has creado.";

  // --- CARGA DE DATOS ---
  useEffect(() => {
    const loadAllData = async () => {
      setIsLoading(true);
      try {
        const [ticketsData, branchesData, deptsData, statusData] = await Promise.all([
            getTickets(),
            getBranches(),
            getDepartments(),
            getStatuses(),
        ]);

        let allTickets = Array.isArray(ticketsData) ? ticketsData : [];

        // Si NO es Dani, filtramos solo sus tickets
        if (!isDani) {
            allTickets = allTickets.filter(t => t.iIdUserRaisedTask === currentUserId);
        }

        setTickets(allTickets);
        setBranches(Array.isArray(branchesData) ? branchesData : []);
        setDepartments(Array.isArray(deptsData) ? deptsData : []);
        setStatuses(Array.isArray(statusData) ? statusData : []);
      } catch (error) { console.error(error); } finally { setIsLoading(false); }
    };
    if (userObj) loadAllData();
  }, [isDani, currentUserId]);

  // --- FILTRADO Y ORDENAMIENTO ---
  const filteredData = useMemo(() => {
    return tickets
      .filter((t) => {
        const matchBranch = filterBranch === "all" || t.branchId === Number(filterBranch);
        const matchStatus = filterStatus === "all" || t.iIdStatus === Number(filterStatus);
        const searchLower = searchTerm.toLowerCase();
        
        const matchSearch = 
            t.sDescription.toLowerCase().includes(searchLower) || 
            t.iIdTask.toString().includes(searchLower) ||
            (t.userRaisedName && t.userRaisedName.toLowerCase().includes(searchLower)) ||
            (t.branchName && t.branchName.toLowerCase().includes(searchLower));

        return matchBranch && matchStatus && matchSearch;
      })
      .sort((a, b) => {
        const dateA = new Date(a.dDateUserCreate).getTime();
        const dateB = new Date(b.dDateUserCreate).getTime();
        return filterDate === "desc" ? dateB - dateA : dateA - dateB;
      });
  }, [tickets, filterBranch, filterStatus, filterDate, searchTerm]);

  // --- PAGINACIÓN ---
  const totalPages = Math.ceil(filteredData.length / itemsPerPage);
  const paginatedTickets = filteredData.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  useEffect(() => { setCurrentPage(1); }, [filterBranch, filterStatus, searchTerm]);

  // --- HELPERS ---
  const getStatusConfig = (id: number) => {
    switch (id) {
        case 1: return { label: "Pendiente", className: "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800" };
        case 2: return { label: "Abierto", className: "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800" };
        case 3: return { label: "En Proceso", className: "bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-400 dark:border-indigo-800" };
        case 4: return { label: "Completado", className: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800" };
        case 5: return { label: "Solucionado", className: "bg-teal-100 text-teal-700 border-teal-200 dark:bg-teal-900/30 dark:text-teal-400 dark:border-teal-800" };
        case 6: return { label: "Cancelado", className: "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-400 dark:border-rose-800" };
        default: return { label: "Desconocido", className: "bg-slate-100 text-slate-600 border-slate-200" };
    }
  };

  const formatDate = (date: string) => {
      if (!date) return "-";
      return new Date(date).toLocaleDateString("es-MX", { day: "2-digit", month: "short", year: "numeric" });
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
      className="flex flex-col gap-8 w-full max-w-[1600px] mx-auto pb-12 font-display text-txt-main"
    >
      
      {/* HEADER */}
      <div className="flex flex-col md:flex-row justify-between items-end md:items-center gap-6">
        <div>
          <h1 className="text-4xl font-bold tracking-tight text-slate-900 dark:text-white">{pageTitle}</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-2 text-lg">{pageSubtitle}</p>
        </div>
        
        <div className="flex gap-3">
          {/* Botón Exportar (Solo Dani) */}
          {isDani && (
            <motion.button 
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setIsExportModalOpen(true)}
                className="px-5 py-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600 hover:text-slate-900 dark:hover:text-white rounded-xl text-sm font-bold transition-all shadow-sm flex items-center gap-2"
            >
              <span className="material-symbols-rounded text-xl">ios_share</span> Exportar
            </motion.button>
          )}

          {/* Botón Nuevo Ticket (Solo NO Dani) */}
          {!isDani && (
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => navigate("/tickets/new")}
                className="px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-bold shadow-lg shadow-blue-500/20 active:scale-95 flex items-center gap-2 transition-all"
              >
                <span className="material-symbols-rounded text-xl">add</span> Nuevo Ticket
              </motion.button>
          )}
        </div>
      </div>

      {/* BARRA DE HERRAMIENTAS */}
      <Card className="p-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm rounded-2xl flex flex-col lg:flex-row items-center gap-2">
          
          {/* Buscador */}
          <div className="relative w-full lg:w-96 group">
              <span className="material-symbols-rounded absolute left-3 top-2.5 text-slate-400 group-focus-within:text-primary transition-colors">search</span>
              <input 
                type="text" 
                placeholder="Buscar por ID, descripción o usuario..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-transparent text-sm text-slate-700 dark:text-white outline-none placeholder:text-slate-400"
              />
          </div>

          <div className="h-8 w-px bg-slate-200 dark:bg-slate-700 hidden lg:block mx-2"></div>

          {/* Filtros Dropdown */}
          <div className="flex gap-2 w-full lg:w-auto overflow-x-auto pb-2 lg:pb-0 no-scrollbar">
              
              {/* Filtro Estatus */}
              <div className="relative group">
                  <select 
                    value={filterStatus} 
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="appearance-none pl-3 pr-8 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 outline-none focus:border-primary/50 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors min-w-[140px]"
                  >
                      <option value="all">Estatus: Todos</option>
                      {statuses.map(s => <option key={s.iIdStatus} value={s.iIdStatus}>{s.sStatus}</option>)}
                  </select>
                  <span className="material-symbols-rounded absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none group-hover:rotate-180 transition-transform text-sm">expand_more</span>
              </div>

              {/* Filtro Sucursal (Siempre visible para Sistemas) */}
              <div className="relative group">
                  <select 
                    value={filterBranch} 
                    onChange={(e) => setFilterBranch(e.target.value)}
                    className="appearance-none pl-3 pr-8 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 outline-none focus:border-primary/50 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors min-w-[140px]"
                  >
                      <option value="all">Sucursal: Todas</option>
                      {branches.map(b => <option key={b.iIdBranch} value={b.iIdBranch}>{b.sBranch}</option>)}
                  </select>
                  <span className="material-symbols-rounded absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none group-hover:rotate-180 transition-transform text-sm">expand_more</span>
              </div>

              {/* Filtro Fecha */}
              <div className="relative group">
                  <select 
                    value={filterDate} 
                    onChange={(e) => setFilterDate(e.target.value)}
                    className="appearance-none pl-3 pr-8 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 outline-none focus:border-primary/50 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors min-w-[130px]"
                  >
                      <option value="desc">Más recientes</option>
                      <option value="asc">Más antiguos</option>
                  </select>
                  <span className="material-symbols-rounded absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none group-hover:rotate-180 transition-transform text-sm">sort</span>
              </div>
          </div>
      </Card>

      {/* TABLA PRINCIPAL */}
      <Card className="overflow-hidden border border-slate-200 dark:border-slate-800 shadow-2xl bg-white dark:bg-[#1e293b] rounded-[24px]">
        <div className="overflow-x-auto min-h-[400px]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 font-bold bg-slate-50/80 dark:bg-slate-900/40 backdrop-blur-md sticky top-0 z-10">
                <th className="px-6 py-5">Ticket ID</th>
                <th className="px-6 py-5 w-1/3">Descripción del Problema</th>
                <th className="px-6 py-5">Solicitado Por</th>
                <th className="px-6 py-5">Ubicación</th>
                <th className="px-6 py-5">Estado Actual</th>
                <th className="px-6 py-5 text-right">Fecha Creación</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {isLoading ? (
                [...Array(5)].map((_, i) => (
                  <tr key={i}><td colSpan={6} className="px-6 py-5"><Skeleton className="h-12 w-full rounded-xl bg-slate-100 dark:bg-slate-800" /></td></tr>
                ))
              ) : paginatedTickets.length === 0 ? (
                <tr>
                    <td colSpan={6} className="px-6 py-24 text-center">
                        <div className="flex flex-col items-center gap-4 opacity-60">
                            <span className="material-symbols-rounded text-5xl text-slate-300 dark:text-slate-600">content_paste_search</span>
                            <p className="text-slate-500 dark:text-slate-400 font-medium">No se encontraron tickets con los filtros actuales.</p>
                        </div>
                    </td>
                </tr>
              ) : (
                paginatedTickets.map((t) => {
                  const status = getStatusConfig(t.iIdStatus);
                  return (
                    <tr
                      key={t.iIdTask}
                      onClick={() => navigate(`/tickets/${t.iIdTask}`)}
                      className="group cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-all duration-200"
                    >
                      <td className="px-6 py-5">
                          <span className="font-bold text-xs text-slate-400 group-hover:text-blue-500 transition-colors bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded border border-slate-200 dark:border-slate-700">#{t.iIdTask}</span>
                      </td>
                      <td className="px-6 py-5">
                          <p className="font-semibold text-slate-700 dark:text-white truncate max-w-[350px]">{t.sDescription}</p>
                          <p className="text-[10px] text-slate-400 mt-1 font-medium uppercase tracking-wide">{t.taskTypeName || "Incidencia General"}</p>
                      </td>
                      <td className="px-6 py-5">
                          <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-[10px] font-bold text-white shadow-md ring-2 ring-white dark:ring-slate-800">
                                  {t.userRaisedName?.substring(0,2).toUpperCase() || "??"}
                              </div>
                              <div className="flex flex-col">
                                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{t.userRaisedName || "Desconocido"}</span>
                                  <span className="text-[10px] text-slate-400">Usuario</span>
                              </div>
                          </div>
                      </td>
                      <td className="px-6 py-5 text-xs text-slate-500">
                          <div className="flex flex-col gap-0.5">
                              <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                                  <span className="material-symbols-rounded text-sm">store</span> {t.branchName}
                              </span>
                              <span className="opacity-70 pl-4">{t.departmentName}</span>
                          </div>
                      </td>
                      <td className="px-6 py-5">
                          <Badge variant="neutral" className={`${status.className} border uppercase text-[10px] font-bold px-2.5 py-1 tracking-wide rounded-lg`}>
                              {status.label}
                          </Badge>
                      </td>
                      <td className="px-6 py-5 text-right">
                          <div className="flex items-center justify-end gap-3 text-slate-400">
                              <span className="text-xs font-mono font-medium">{formatDate(t.dDateUserCreate)}</span>
                              <span className="material-symbols-rounded text-lg opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-blue-500">chevron_right</span>
                          </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINACIÓN ELEGANTE */}
        {!isLoading && filteredData.length > 0 && (
            <div className="p-5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between bg-white dark:bg-[#1e293b]">
                <span className="text-xs text-slate-400 font-medium">
                    Mostrando <b>{paginatedTickets.length}</b> de <b>{filteredData.length}</b> registros
                </span>
                
                <div className="flex items-center gap-2">
                    <button 
                        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                        disabled={currentPage === 1}
                        className="w-9 h-9 flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition-all shadow-sm"
                    >
                        <span className="material-symbols-rounded text-xl">chevron_left</span>
                    </button>
                    
                    {/* Indicador de Páginas */}
                    <div className="flex items-center gap-1 px-3">
                        {[...Array(totalPages)].map((_, i) => {
                            if (totalPages > 7 && i > 1 && i < totalPages - 2 && i !== currentPage - 1) {
                                if (i === 2) return <span key={i} className="text-xs text-slate-300 mx-1">...</span>;
                                return null;
                            }
                            return (
                                <button
                                    key={i}
                                    onClick={() => setCurrentPage(i + 1)}
                                    className={`w-2.5 h-2.5 rounded-full transition-all duration-300 ${currentPage === i + 1 ? 'bg-blue-600 scale-125 ring-2 ring-blue-200 dark:ring-blue-900' : 'bg-slate-300 dark:bg-slate-600 hover:bg-blue-400'}`}
                                />
                            );
                        })}
                    </div>

                    <button 
                        onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                        disabled={currentPage === totalPages}
                        className="w-9 h-9 flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition-all shadow-sm"
                    >
                        <span className="material-symbols-rounded text-xl">chevron_right</span>
                    </button>
                </div>
            </div>
        )}
      </Card>

      {/* MODAL EXPORTAR */}
      <ExportTicketModal 
        isOpen={isExportModalOpen} 
        onClose={() => setIsExportModalOpen(false)} 
        data={tickets} 
      />

    </motion.div>
  );
};