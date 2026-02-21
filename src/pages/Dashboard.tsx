import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Skeleton } from "../components/ui/Skeleton";
// Servicios
import { getTickets, type Ticket } from "../services/ticketService";
// Roles
import { isSupportUser } from "../config/roles";

export const Dashboard = () => {
  const navigate = useNavigate();
  
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // --- ROL USUARIO ---
  const userString = localStorage.getItem('user');
  const currentUser = userString ? JSON.parse(userString) : {};
  const currentRoleId = Number(currentUser.iIdRol || currentUser.ildRol || currentUser.idRole || 0);
  const currentUserId = Number(currentUser.iIdUser || currentUser.ildUser || currentUser.idUser || 0);
  const userName = currentUser.sUser || "Usuario";
  
  const isSupport = isSupportUser(currentRoleId);

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      try {
        const ticketsData = await getTickets();
        let allTickets = Array.isArray(ticketsData) ? ticketsData : [];

        // --- FILTRADO DE SEGURIDAD ---
        if (!isSupport) {
            allTickets = allTickets.filter(t => t.iIdUserRaisedTask === currentUserId);
        }

        // Ordenar: Más recientes primero
        allTickets.sort((a, b) => new Date(b.dDateUserCreate).getTime() - new Date(a.dDateUserCreate).getTime());

        setTickets(allTickets);
      } catch (error) { console.error(error); } finally { setIsLoading(false); }
    };
    loadData();
  }, [currentUserId, isSupport]);

  // KPIs Dinámicos
  const kpis = useMemo(() => ({
      total: tickets.length,
      pending: tickets.filter(t => t.iIdStatus === 1).length,
      inProcess: tickets.filter(t => t.iIdStatus === 3).length,
      solved: tickets.filter(t => t.iIdStatus === 5 || t.iIdStatus === 4).length,
  }), [tickets]);

  // --- LIMITAR A PREVIEW (Solo los últimos 5) ---
  const recentTickets = tickets.slice(0, 5);

  const getStatusConfig = (id: number) => {
    const statusObj = { label: "Desconocido", className: "bg-slate-100 text-slate-500" };
    switch (id) {
        case 1: return { label: "PENDIENTE", className: "bg-amber-500/10 text-amber-600 border border-amber-500/20" };
        case 2: return { label: "ABIERTO", className: "bg-blue-500/10 text-blue-600 border border-blue-500/20" };
        case 3: return { label: "EN PROCESO", className: "bg-indigo-500/10 text-indigo-500 border border-indigo-500/20" };
        case 4: return { label: "COMPLETADO", className: "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20" };
        case 5: return { label: "SOLUCIONADO", className: "bg-teal-500/10 text-teal-500 border border-teal-500/20" };
        case 6: return { label: "CANCELADO", className: "bg-rose-500/10 text-rose-600 border border-rose-500/20" };
        default: return statusObj;
    }
  };

  const formatDate = (date: string) => new Date(date).toLocaleDateString("es-MX", { month: 'short', day: 'numeric', hour: '2-digit', minute:'2-digit' });

  // Saludo según la hora
  const getGreeting = () => {
      const hour = new Date().getHours();
      if (hour < 12) return "Buenos días";
      if (hour < 18) return "Buenas tardes";
      return "Buenas noches";
  };

  return (
    <>
    <style>{`
        @keyframes slideUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
        .animate-slide-up { animation: slideUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
    `}</style>

    <div className="flex flex-col gap-10 w-full max-w-[1400px] mx-auto pb-12 font-display text-txt-main animate-slide-up">
      
      {/* HEADER HERO */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
            <h1 className="text-4xl font-bold tracking-tight text-txt-main">
                {getGreeting()}, <span className="text-primary">{userName.split(' ')[0]}</span>.
            </h1>
            <p className="text-txt-muted mt-2 text-lg">
                {isSupport ? "Aquí está el resumen global del sistema." : "Aquí tienes el estado de tus solicitudes recientes."}
            </p>
        </div>
        
      </div>

      {/* KPIS WIDGETS*/}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
         <WidgetKPI title="Total Tickets" value={kpis.total} icon="inbox" color="text-slate-600 dark:text-slate-200" bg="bg-white dark:bg-slate-800" delay="0.1s" />
         <WidgetKPI title="Pendientes" value={kpis.pending} icon="pending" color="text-amber-500" bg="bg-white dark:bg-slate-800" delay="0.2s" />
         <WidgetKPI title="En Proceso" value={kpis.inProcess} icon="sync" color="text-indigo-500" bg="bg-white dark:bg-slate-800" delay="0.3s" />
         <WidgetKPI title="Resueltos" value={kpis.solved} icon="check_circle" color="text-emerald-500" bg="bg-white dark:bg-slate-800" delay="0.4s" />
      </div>

      {/* SECCIÓN RECIENTES (Preview) */}
      <div className="flex flex-col gap-4">
          <div className="flex justify-between items-end px-2">
              <h2 className="text-xl font-bold text-txt-main flex items-center gap-2">
                  <span className="material-symbols-rounded text-blue-500">history</span> Actividad Reciente
              </h2>
              <button 
                onClick={() => navigate('/tickets')}
                className="text-sm font-semibold text-primary hover:text-blue-400 transition-colors flex items-center gap-1 group"
              >
                  Ver todos los tickets 
                  <span className="material-symbols-rounded text-lg group-hover:translate-x-1 transition-transform">arrow_forward</span>
              </button>
          </div>

          <Card className="bg-white/50 dark:bg-[#1e293b]/50 backdrop-blur-xl border border-white/20 dark:border-slate-700/50 shadow-sm overflow-hidden rounded-3xl">
              <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                      <thead>
                          <tr className="border-b border-slate-200/60 dark:border-slate-700/60 text-[11px] uppercase tracking-widest text-txt-muted font-bold">
                              <th className="px-8 py-5">Ticket</th>
                              <th className="px-6 py-5 w-1/3">Asunto</th>
                              <th className="px-6 py-5">Estado</th>
                              <th className="px-6 py-5">Ubicación</th>
                              <th className="px-6 py-5 text-right">Fecha</th>
                          </tr>
                      </thead>
                      <tbody className="text-sm">
                          {isLoading ? (
                              [...Array(5)].map((_, i) => (
                                  <tr key={i}><td colSpan={5} className="px-6 py-6"><Skeleton className="h-8 w-full rounded-lg bg-slate-200 dark:bg-slate-700" /></td></tr>
                              ))
                          ) : recentTickets.length === 0 ? (
                              <tr>
                                  <td colSpan={5} className="px-6 py-24 text-center">
                                      <div className="flex flex-col items-center gap-4 opacity-50">
                                          <div className="p-4 bg-slate-100 dark:bg-slate-800 rounded-full">
                                              <span className="material-symbols-rounded text-4xl">inventory_2</span>
                                          </div>
                                          <p className="font-medium">Todo está tranquilo por aquí.</p>
                                      </div>
                                  </td>
                              </tr>
                          ) : (
                              recentTickets.map((t, index) => {
                                  const status = getStatusConfig(t.iIdStatus);
                                  return (
                                      <tr 
                                        key={t.iIdTask} 
                                        onClick={() => navigate(`/tickets/${t.iIdTask}`)} 
                                        className="group cursor-pointer hover:bg-white/60 dark:hover:bg-white/5 transition-all duration-200 border-b border-slate-100/50 dark:border-slate-800/50 last:border-0"
                                        style={{ animationDelay: `${0.1 * index}s` }}
                                      >
                                          <td className="px-8 py-5">
                                              <span className="font-mono font-bold text-xs text-slate-400 group-hover:text-primary transition-colors">#{t.iIdTask}</span>
                                          </td>
                                          <td className="px-6 py-5">
                                              <p className="font-semibold text-txt-main truncate max-w-[280px]">{t.sDescription}</p>
                                              <p className="text-xs text-txt-muted mt-0.5">{t.taskTypeName || "Incidencia General"}</p>
                                          </td>
                                          <td className="px-6 py-5">
                                              <Badge variant="neutral" className={`${status.className} rounded-lg px-2.5 py-1 text-[10px] font-bold tracking-wider shadow-sm`}>
                                                  {status.label}
                                              </Badge>
                                          </td>
                                          <td className="px-6 py-5 text-txt-muted text-xs">
                                              <div className="flex flex-col">
                                                  <span className="font-medium text-txt-main">{t.branchName || "General"}</span>
                                                  <span className="opacity-70">{t.departmentName || "-"}</span>
                                              </div>
                                          </td>
                                          <td className="px-6 py-5 text-right">
                                              <div className="flex items-center justify-end gap-3 text-txt-muted">
                                                  <span className="text-xs font-medium">{formatDate(t.dDateUserCreate)}</span>
                                                  <span className="material-symbols-rounded text-lg opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-primary">chevron_right</span>
                                              </div>
                                          </td>
                                      </tr>
                                  );
                              })
                          )}
                      </tbody>
                  </table>
              </div>
          </Card>
      </div>
    </div>
    </>
  );
};

// COMPONENTE WIDGET KPI (Estilo iOS)
const WidgetKPI = ({ title, value, icon, color, bg, delay }: any) => (
    <div 
        className={`relative overflow-hidden p-6 rounded-3xl border border-slate-200/50 dark:border-slate-700/50 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-500 group ${bg}`}
        style={{ animation: `slideUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards`, animationDelay: delay, opacity: 0 }}
    >
        <div className="flex justify-between items-start mb-4">
            <div className={`p-3 rounded-2xl ${color.includes('amber') ? 'bg-amber-100 dark:bg-amber-900/30' : color.includes('indigo') ? 'bg-indigo-100 dark:bg-indigo-900/30' : color.includes('emerald') ? 'bg-emerald-100 dark:bg-emerald-900/30' : 'bg-slate-100 dark:bg-slate-700/50'} transition-transform group-hover:scale-110 duration-300`}>
                <span className={`material-symbols-rounded text-2xl ${color}`}>{icon}</span>
            </div>
            {/* Gráfica decorativa sutil */}
            <span className="material-symbols-rounded text-6xl absolute -bottom-4 -right-4 opacity-[0.03] rotate-12">{icon}</span>
        </div>
        <div>
            <h3 className="text-4xl font-bold text-txt-main tracking-tight group-hover:text-primary transition-colors">{value}</h3>
            <p className="text-xs font-bold text-txt-muted uppercase tracking-wider mt-1">{title}</p>
        </div>
    </div>
);